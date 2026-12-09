import { Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { assertNotOnProbation } from './probation.js';
import { EventDoc, Team } from './types.js';
import {
	escapeHtml,
	findTeamOf,
	getAuthUser,
	getUser,
	isMemberOf,
	joinNames,
	logFunctionCall,
	sendMail,
	touchTeam,
	updateEvent,
	userToName,
} from './utils.js';

type Success = Promise<{ success: boolean }>;

/**
 * Shared checks for "change my own team" functions: the event and the caller's
 * team must exist and be unlocked. Returns the caller's team.
 */
const requireOwnUnlockedTeam = (event: EventDoc, email: string): Team => {
	if (event.locked) {
		throw new HttpsError('failed-precondition', 'Event is locked');
	}
	const team = findTeamOf(event, email);
	if (!team) {
		throw new HttpsError(
			'failed-precondition',
			'Current user is not in a team',
		);
	} else if (team.locked) {
		throw new HttpsError('failed-precondition', 'Team is locked');
	}
	return team;
};

export const leaveTeam = onCall<{ event: string; teamId: string }, Success>(
	{ region: 'us-west1' },
	async ({ auth, data }) => {
		const { user } = await getAuthUser(auth);

		await updateEvent(data.event, (event) => {
			const team = requireOwnUnlockedTeam(event, user.email);
			if (team.members.length === 1) {
				event.teams = event.teams.filter((t) => t !== team);
			} else {
				team.members = team.members.filter((m) => m.email !== user.email);
			}
			event.lastUpdatedBy = user.email;
		});

		await logFunctionCall('leaveTeam', user, data);
		return { success: true };
	},
);

export const addTeamMember = onCall<
	{ event: string; teamId: string; userEmail: string },
	Success
>({ region: 'us-west1' }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);
	const { user: newUser } = await getUser(data.userEmail);
	await assertNotOnProbation(newUser, userToName(newUser));

	let teammates: string[] = [];
	await updateEvent(data.event, (event) => {
		const team = requireOwnUnlockedTeam(event, user.email);
		if (isMemberOf(team, data.userEmail)) {
			throw new HttpsError('failed-precondition', 'Member is already in team');
		} else if (findTeamOf(event, data.userEmail)) {
			throw new HttpsError(
				'failed-precondition',
				'Member is already in a different team',
			);
		} else if (team.members.length >= event.maxTeamSize) {
			throw new HttpsError('failed-precondition', 'Team is at capacity');
		}

		teammates = team.members.map((m) => m.name);
		team.members.push({ name: userToName(newUser), email: newUser.email });
		touchTeam(team, user.email);
	});

	const others = teammates.filter((name) => name !== userToName(user));
	await sendMail(
		newUser.email,
		`You were added to a ${data.event} team`,
		`${escapeHtml(userToName(user))} added you to their team for ${escapeHtml(
			data.event,
		)}${
			others.length
				? ` (also with ${escapeHtml(joinNames(others.map((name) => ({ name, email: '' }))))})`
				: ''
		}. See your team on the <a href="https://teaming.jhstsa.org">team creation wizard</a>.`,
	);
	await logFunctionCall('addTeamMember', user, data);
	return { success: true };
});

export const becomeTeamCaptain = onCall<
	{ event: string; teamId: string },
	Success
>({ region: 'us-west1' }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);

	await updateEvent(data.event, (event) => {
		const team = requireOwnUnlockedTeam(event, user.email);
		if (team.teamCaptain === user.email) {
			throw new HttpsError(
				'failed-precondition',
				'Current user is already team captain',
			);
		} else if (event.maxTeamSize === 1) {
			throw new HttpsError(
				'failed-precondition',
				'Individual events cannot have team captains',
			);
		}

		team.teamCaptain = user.email;
		touchTeam(team, user.email);
	});

	await logFunctionCall('becomeTeamCaptain', user, data);
	return { success: true };
});

export const createTeam = onCall<{ event: string }, Success>(
	{ region: 'us-west1' },
	async ({ auth, data }) => {
		const { user } = await getAuthUser(auth);
		await assertNotOnProbation(user);

		await updateEvent(data.event, (event) => {
			if (event.locked) {
				throw new HttpsError('failed-precondition', 'Event is locked');
			} else if (event.teamCreationActuallyLocked) {
				throw new HttpsError('failed-precondition', 'Team creation is locked');
			} else if (
				event.teamCreationLocked &&
				event.teams.length >= event.perChapter
			) {
				throw new HttpsError(
					'failed-precondition',
					'Team creation has been locked at capacity',
				);
			} else if (findTeamOf(event, user.email)) {
				throw new HttpsError(
					'failed-precondition',
					'Current user is already in a team',
				);
			}

			const taken = new Set(event.teams.map((t) => t.teamNumber));
			let teamNumber = 1;
			while (taken.has(teamNumber)) teamNumber++;

			event.teams.push({
				id: crypto.randomUUID(),
				lastUpdatedBy: user.email,
				lastUpdatedTime: Timestamp.now(),
				members: [{ name: userToName(user), email: user.email }],
				teamNumber,
			} satisfies Team);
		});

		await logFunctionCall('createTeam', user, data);
		return { success: true };
	},
);

export const editCardboardBoatTeamName = onCall<
	{ teamId: string; name: string },
	Success
>({ region: 'us-west1' }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);

	let changed = false;
	await updateEvent('*Cardboard Boat', (event) => {
		const team = findTeamOf(event, user.email);
		if (!team) {
			throw new HttpsError('failed-precondition', 'Member is not in a team');
		} else if (event.locked) {
			throw new HttpsError('failed-precondition', 'Event is locked');
		} else if (team.locked) {
			throw new HttpsError('failed-precondition', 'Team is locked');
		}

		changed = team.teamName !== data.name;
		if (!changed) return false;

		team.teamName = data.name;
		touchTeam(team, user.email);
		return true;
	});

	if (changed) {
		await logFunctionCall('editCardboardBoatTeamName', user, data);
	}
	return { success: true };
});

const MAX_NOTES_LENGTH = 1000;

export const editTeamNotes = onCall<
	{ event: string; teamId: string; notes: string },
	Success
>({ region: 'us-west1' }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);
	const notes = (data.notes ?? '').trim();
	if (notes.length > MAX_NOTES_LENGTH) {
		throw new HttpsError(
			'invalid-argument',
			`Notes can be at most ${MAX_NOTES_LENGTH} characters.`,
		);
	}

	let changed = false;
	await updateEvent(data.event, (event) => {
		const team = event.teams.find((t) => t.id === data.teamId);
		if (!team || !isMemberOf(team, user.email)) {
			throw new HttpsError(
				'permission-denied',
				'Only members of this team can edit its notes.',
			);
		}
		changed = (team.notes ?? '') !== notes;
		if (!changed) return false;
		team.notes = notes;
		touchTeam(team, user.email);
		return true;
	});

	if (changed) await logFunctionCall('editTeamNotes', user, data);
	return { success: true };
});
