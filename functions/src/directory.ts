import { createHash } from 'node:crypto';
import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { db } from './firebase.js';
import { UserDoc } from './types.js';
import { isAdmin } from './utils.js';

/**
 * The member-facing pages only need a few fields about other members (name,
 * events, gender for rooming). Instead of every student downloading every
 * full user profile, one doc holds just those fields for everyone:
 *
 *   directory/members = { members: { [email]: DirectoryEntry } }
 *
 * That is one document read per page load instead of one per member, and it
 * leaves out private fields like student IDs.
 */
export interface DirectoryEntry {
	name: string;
	events: string[];
	gender?: string;
	lockRooming?: boolean;
	/** Events this member wants a team for. */
	lookingForTeam?: string[];
}

const directoryRef = () => db.doc('directory/members');
const statsRef = () => db.doc('stats/members');

/**
 * The Stats page only needs anonymous facts about each member. Members
 * can't read each other's profiles, so this doc holds just those facts,
 * keyed by a hash of the email instead of the email itself:
 *
 *   stats/members = { members: { [hash]: StatsEntry } }
 */
export interface StatsEntry {
	events: string[];
	completedIntakeForm: boolean;
	grade?: number;
	gender?: string;
	demographic?: string;
	tShirtSize?: string;
	foundBy?: string;
	/** First letter only. */
	firstName?: string;
	/** First letter only. */
	lastName?: string;
}

const statsKey = (email: string) =>
	createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 20);

const definedOnly = <T extends object>(obj: T): T =>
	Object.fromEntries(
		Object.entries(obj).filter(([, v]) => v !== undefined && v !== ''),
	) as T;

export const toStatsEntry = (user: UserDoc): StatsEntry =>
	definedOnly({
		events: user.events ?? [],
		completedIntakeForm: !!user.completedIntakeForm,
		grade: user.grade,
		gender: user.gender,
		demographic: user.demographic,
		tShirtSize: user.tShirtSize,
		foundBy: user.foundBy,
		firstName: user.firstName?.trim().charAt(0).toUpperCase() || undefined,
		lastName: user.lastName?.trim().charAt(0).toUpperCase() || undefined,
	});

/** Replaces one member's entry in a map doc, creating the doc if needed. */
const setEntry = async (
	ref: FirebaseFirestore.DocumentReference,
	key: string,
	value: object | null,
) => {
	try {
		await ref.update(
			new FieldPath('members', key),
			value ?? FieldValue.delete(),
		);
	} catch (error) {
		if ((error as { code?: number }).code !== 5 /* NOT_FOUND */) throw error;
		if (value) await ref.set({ members: { [key]: value } }, { merge: true });
	}
};

/** Same display name rule as the client used to compute from full profiles. */
export const toDirectoryEntry = (user: UserDoc): DirectoryEntry => {
	const first = user.firstName?.trim();
	const last = user.lastName?.trim();
	const preferred = user.preferredFirstName?.trim();
	const name =
		first && last
			? `${preferred ? `${preferred} (${first})` : first} ${last}`
			: (user.name ?? '').trim();

	return {
		name,
		events: user.events ?? [],
		...(user.gender ? { gender: user.gender } : {}),
		...(user.lockRooming ? { lockRooming: true } : {}),
		...(user.lookingForTeam?.length
			? { lookingForTeam: user.lookingForTeam }
			: {}),
	};
};

// Keep this in the same region as the Firestore database.
export const syncMemberDirectory = onDocumentWritten(
	{ document: 'users/{email}', region: 'us-west1' },
	async (change) => {
		const email = change.params.email;
		const before = change.data?.before.data() as UserDoc | undefined;
		const after = change.data?.after.data() as UserDoc | undefined;

		const same = (a: unknown, b: unknown) =>
			JSON.stringify(a) === JSON.stringify(b);
		const entry = after ? toDirectoryEntry(after) : null;
		const stats = after ? toStatsEntry(after) : null;

		// Most profile edits (uid, IDs...) change neither doc, so skip those.
		if (!before || !after || !same(toDirectoryEntry(before), entry)) {
			await setEntry(directoryRef(), email, entry);
		}
		if (!before || !after || !same(toStatsEntry(before), stats)) {
			await setEntry(statsRef(), statsKey(email), stats);
		}
	},
);

/** Rebuilds the directory from scratch (run once after deploying). */
export const rebuildMemberDirectory = onCall(
	{ region: 'us-west1' },
	async ({ auth }) => {
		if (!isAdmin(auth)) {
			throw new HttpsError(
				'permission-denied',
				'Administrator access required.',
			);
		}

		const users = await db.collection('users').get();
		const all = users.docs.map(
			(doc) => [doc.id, doc.data() as UserDoc] as const,
		);
		await directoryRef().set({
			members: Object.fromEntries(
				all.map(([email, user]) => [email, toDirectoryEntry(user)]),
			),
		});
		await statsRef().set({
			members: Object.fromEntries(
				all.map(([email, user]) => [statsKey(email), toStatsEntry(user)]),
			),
		});

		return { rebuilt: users.size };
	},
);
