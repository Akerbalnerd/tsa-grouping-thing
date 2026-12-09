import { HttpsError, onCall } from 'firebase-functions/https';
import { db } from './firebase.js';
import { MIN_POINTS } from './probation.js';
import { EventDoc, SettingsDoc, UserDoc } from './types.js';
import { getAuthUser, isAdmin, logFunctionCall, sendMail } from './utils.js';

export type ReminderOptions = {
	/** Remind members under the minimum event points. */
	underPoints?: boolean;
	/** Remind members signed up for an event without being on a team. */
	noTeam?: boolean;
	/** Remind members whose dues aren't marked paid (only if dues are tracked). */
	unpaidDues?: boolean;
	/** Optional extra note from the admin, added to every email. */
	note?: string;
	/** Just count who would get an email; send nothing. */
	dryRun?: boolean;
};

const escapeHtml = (s: string) =>
	s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Emails each selected member one personal reminder listing what they still
 * need to do. Admin only. Use dryRun first to see how many would be sent.
 */
export const sendReminderEmails = onCall<
	ReminderOptions,
	Promise<{ recipients: number; sent: boolean }>
>({ region: 'us-west1' }, async ({ auth, data }) => {
	if (!isAdmin(auth)) {
		throw new HttpsError('permission-denied', 'Administrator access required.');
	}
	const { user: admin } = await getAuthUser(auth);

	const [usersSnap, eventsSnap, settingsSnap] = await Promise.all([
		db.collection('users').get(),
		db.collection('events').get(),
		db.doc('settings/settings').get(),
	]);
	const settings = settingsSnap.data() as SettingsDoc | undefined;
	const events = eventsSnap.docs.map((d) => d.data() as EventDoc);
	const pointsByEvent = new Map(events.map((e) => [e.event, e.points ?? 0]));

	const emails: { to: string; items: string[] }[] = [];
	for (const doc of usersSnap.docs) {
		const user = doc.data() as UserDoc;
		// Skip accounts that never finished signing up.
		if (!user.completedIntakeForm || !user.email) continue;
		const items: string[] = [];

		if (data.underPoints) {
			const points = (user.events ?? []).reduce(
				(total, e) => total + (pointsByEvent.get(e) ?? 0),
				0,
			);
			if (points < MIN_POINTS) {
				items.push(
					`Sign up for more events: you have ${points} of the ${MIN_POINTS} required event points.`,
				);
			}
		}
		if (data.noTeam) {
			for (const event of events) {
				if (
					event.locked ||
					!user.events?.includes(event.event) ||
					event.teams.some((t) => t.members.some((m) => m.email === user.email))
				) {
					continue;
				}
				items.push(`Join or create a team for ${escapeHtml(event.event)}.`);
			}
		}
		if (data.unpaidDues && settings?.trackDues && !user.duesPaid) {
			items.push('Pay your TSA membership dues.');
		}

		if (items.length) emails.push({ to: user.email, items });
	}

	if (data.dryRun) return { recipients: emails.length, sent: false };

	const note = data.note?.trim()
		? `<p>${escapeHtml(data.note.trim()).replaceAll('\n', '<br />')}</p>`
		: '';
	for (const { to, items } of emails) {
		const user = usersSnap.docs.find((d) => d.id === to)?.data() as UserDoc;
		await sendMail(
			to,
			'JHS TSA: things you still need to do',
			`Hi ${escapeHtml(user?.preferredFirstName || user?.firstName || 'there')},<br /><br />` +
				`Here's what you still need to do on the <a href="https://teaming.jhstsa.org">team creation wizard</a>:` +
				`<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>${note}`,
		);
	}

	await logFunctionCall('sendReminderEmails', admin, {
		underPoints: !!data.underPoints,
		noTeam: !!data.noTeam,
		unpaidDues: !!data.unpaidDues,
		recipients: emails.length,
	});
	return { recipients: emails.length, sent: true };
});
