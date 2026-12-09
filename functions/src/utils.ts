import { DecodedIdToken } from 'firebase-admin/auth';
import { DocumentReference, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/https';
import { db } from './firebase.js';
import { BasicUser, EventDoc, Team, UserDoc } from './types.js';

type CallableAuth = { uid: string; token: DecodedIdToken } | undefined;

export const userToName = (user: UserDoc): string =>
	user.preferredFirstName
		? `${user.preferredFirstName} (${user.firstName}) ${user.lastName}`
		: `${user.firstName} ${user.lastName}`;

/** "A", "A and B", "A, B and C" */
export const joinNames = (people: BasicUser[]): string => {
	const names = people.map((p) => p.name);
	if (names.length <= 1) return names.join('');
	return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

export const isMemberOf = (team: Team, email: string): boolean =>
	team.members.some((m) => m.email === email);

export const findTeamOf = (event: EventDoc, email: string): Team | undefined =>
	event.teams.find((team) => isMemberOf(team, email));

export const isAdmin = (auth: CallableAuth): boolean =>
	auth?.token.admin === true;

export const getUser = async (
	email: string,
): Promise<{ user: UserDoc; userRef: DocumentReference }> => {
	const userRef = db.collection('users').doc(email);
	const user = (await userRef.get()).data() as UserDoc | undefined;
	if (!user) {
		throw new HttpsError('not-found', 'User not found.');
	}

	return { user, userRef };
};

export const getAuthUser = async (
	auth: CallableAuth,
): Promise<{ user: UserDoc; userRef: DocumentReference }> => {
	if (!auth) {
		throw new HttpsError(
			'failed-precondition',
			'The function must be called while authenticated.',
		);
	}

	const { email } = auth.token;

	if (!email) {
		throw new HttpsError('failed-precondition', 'Invalid or missing email.');
	}

	return getUser(email);
};

/**
 * Reads an event, lets `mutate` change it, and writes `teams` back inside a
 * Firestore transaction. If two people change the same event at the same
 * time, Firestore retries the loser with fresh data instead of silently
 * overwriting the other person's change.
 *
 * `mutate` may run more than once, so it must only change the event it is
 * given (and assign closure variables), never do other side effects. Throw an
 * HttpsError to abort, or return `false` to skip the write.
 */
export const updateEvent = async (
	eventName: string,
	mutate: (event: EventDoc) => boolean | void,
): Promise<EventDoc> => {
	const eventRef = db.collection('events').doc(eventName);
	return db.runTransaction(async (tx) => {
		const event = (await tx.get(eventRef)).data() as EventDoc | undefined;
		if (!event) {
			throw new HttpsError('not-found', 'Event not found.');
		}

		if (mutate(event) !== false) {
			tx.update(eventRef, {
				teams: event.teams,
				...(event.lastUpdatedBy === undefined
					? {}
					: { lastUpdatedBy: event.lastUpdatedBy }),
			} satisfies Partial<EventDoc>);
		}

		return event;
	});
};

/** Marks a team as just changed by `email`. */
export const touchTeam = (team: Team, email: string) => {
	team.lastUpdatedBy = email;
	team.lastUpdatedTime = Timestamp.now();
};

/** Escapes text (like names people typed) before putting it in an email. */
export const escapeHtml = (s: string) =>
	s
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');

const EMAIL_FOOTER =
	'<br /><br />- JHS TSA Board<br />Please do not reply to this email; it comes from an unmonitored email address.';

export const sendMail = async (
	to: string | string[],
	subject: string,
	html: string,
) => {
	// Auto-generated ids, so two emails sent in the same millisecond can't
	// overwrite each other (the old Date.now() ids could).
	await db
		.collection('mail')
		.add({ to, message: { subject, html: html + EMAIL_FOOTER } });
};

export const logFunctionCall = async (
	functionName: string,
	user: UserDoc,
	data: object,
) => {
	await db.collection('event_logs').add({
		updatedAt: Timestamp.now(),
		updatedBy: user.email,
		function: functionName,
		data,
	});
};
