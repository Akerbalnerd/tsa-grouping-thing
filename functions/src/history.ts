import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { db } from './firebase.js';
import { EventDoc, Team } from './types.js';
import { getAuthUser, isAdmin, logFunctionCall } from './utils.js';

/**
 * Every change to an event's teams (from members or admins) saves the
 * previous teams to events/{event}/history, so admins can undo mistakes.
 * Only the newest KEEP entries per event are kept.
 */
const KEEP = 50;

export interface HistoryEntry {
	changedAt: Timestamp;
	changedBy: string;
	/** The teams as they were before this change. */
	teamsBefore: Team[];
	/** Human-readable list of what changed. */
	summary: string[];
}

const label = (team: Team) =>
	team.teamName ? `"${team.teamName}"` : `team ${team.teamNumber}`;

/** Describes the difference between two versions of an event's teams. */
export const describeChange = (before: Team[], after: Team[]): string[] => {
	const summary: string[] = [];
	const beforeById = new Map(before.map((t) => [t.id, t]));
	const afterById = new Map(after.map((t) => [t.id, t]));

	for (const team of after) {
		const old = beforeById.get(team.id);
		if (!old) {
			summary.push(
				`Created ${label(team)} (${team.members.map((m) => m.name).join(', ')})`,
			);
			continue;
		}
		const oldEmails = new Set(old.members.map((m) => m.email));
		const newEmails = new Set(team.members.map((m) => m.email));
		for (const m of team.members) {
			if (!oldEmails.has(m.email))
				summary.push(`${m.name} joined ${label(team)}`);
		}
		for (const m of old.members) {
			if (!newEmails.has(m.email))
				summary.push(`${m.name} left ${label(team)}`);
		}
		if (!!old.locked !== !!team.locked) {
			summary.push(`${team.locked ? 'Locked' : 'Unlocked'} ${label(team)}`);
		}
		if ((old.notes ?? '') !== (team.notes ?? '')) {
			summary.push(`Edited notes for ${label(team)}`);
		}
		if (
			JSON.stringify([old.stateSlots, old.stateCovered]) !==
			JSON.stringify([team.stateSlots, team.stateCovered])
		) {
			summary.push(`Updated state schedule times for ${label(team)}`);
		}
		if (old.teamCaptain !== team.teamCaptain && team.teamCaptain) {
			summary.push(`New captain for ${label(team)}: ${team.teamCaptain}`);
		}
	}
	for (const team of before) {
		if (!afterById.has(team.id)) summary.push(`Deleted ${label(team)}`);
	}
	return summary.length ? summary : ['Other team details changed'];
};

// Keep this in the same region as the Firestore database.
export const recordTeamHistory = onDocumentWritten(
	{ document: 'events/{event}', region: 'us-west1' },
	async (change) => {
		const before = change.data?.before.data() as EventDoc | undefined;
		const after = change.data?.after.data() as EventDoc | undefined;
		if (!before || !after) return;
		if (JSON.stringify(before.teams) === JSON.stringify(after.teams)) return;

		// Best guess at who made the change: a team touched in the last minute
		// (member functions set this), else the event's lastUpdatedBy (admin
		// pages set that).
		const recent = after.teams
			.filter(
				(t) =>
					t.lastUpdatedBy &&
					Date.now() - (t.lastUpdatedTime?.toMillis() ?? 0) < 60_000,
			)
			.sort(
				(a, b) =>
					(b.lastUpdatedTime?.toMillis() ?? 0) -
					(a.lastUpdatedTime?.toMillis() ?? 0),
			)[0];
		const history = change.data!.after.ref.collection('history');
		await history.add({
			changedAt: Timestamp.now(),
			changedBy: recent?.lastUpdatedBy ?? after.lastUpdatedBy ?? 'unknown',
			teamsBefore: before.teams,
			summary: describeChange(before.teams, after.teams),
		} satisfies HistoryEntry);

		const old = await history.orderBy('changedAt', 'desc').offset(KEEP).get();
		await Promise.all(old.docs.map((doc) => doc.ref.delete()));
	},
);

/** Admin only: put an event's teams back to how they were before a change. */
export const restoreTeams = onCall<
	{ event: string; historyId: string },
	Promise<{ success: boolean }>
>({ region: 'us-west1' }, async ({ auth, data }) => {
	if (!isAdmin(auth)) {
		throw new HttpsError('permission-denied', 'Administrator access required.');
	}
	const { user } = await getAuthUser(auth);
	const eventRef = db.collection('events').doc(data.event);
	const entry = (
		await eventRef.collection('history').doc(data.historyId).get()
	).data() as HistoryEntry | undefined;
	if (!entry) throw new HttpsError('not-found', 'That change was not found.');

	// The restore itself is recorded too, so it can be undone.
	await eventRef.update({
		teams: entry.teamsBefore,
		lastUpdatedBy: user.email,
		lastRestoredAt: FieldValue.serverTimestamp(),
	});
	await logFunctionCall('restoreTeams', user, data);
	return { success: true };
});
