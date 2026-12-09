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
}

const directoryRef = () => db.doc('directory/members');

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
	};
};

// Keep this in the same region as the Firestore database.
export const syncMemberDirectory = onDocumentWritten(
	{ document: 'users/{email}', region: 'us-west1' },
	async (change) => {
		const email = change.params.email;
		const before = change.data?.before.data() as UserDoc | undefined;
		const after = change.data?.after.data() as UserDoc | undefined;

		if (!after) {
			await directoryRef()
				.update(new FieldPath('members', email), FieldValue.delete())
				.catch(() => {
					// No directory yet, so nothing to remove.
				});
			return;
		}

		const entry = toDirectoryEntry(after);
		// Most profile edits (uid, T-shirt size, IDs...) don't touch these
		// fields, so skip the write when nothing visible changed.
		if (
			before &&
			JSON.stringify(toDirectoryEntry(before)) === JSON.stringify(entry)
		) {
			return;
		}

		// update() with a FieldPath keeps the email (which has dots) as one key
		// and replaces only this member's entry.
		try {
			await directoryRef().update(new FieldPath('members', email), entry);
		} catch (error) {
			if ((error as { code?: number }).code !== 5 /* NOT_FOUND */) throw error;
			// First member ever: create the doc.
			await directoryRef().set(
				{ members: { [email]: entry } },
				{ merge: true },
			);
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
		const members = Object.fromEntries(
			users.docs.map((doc) => [
				doc.id,
				toDirectoryEntry(doc.data() as UserDoc),
			]),
		);
		await directoryRef().set({ members });

		return { rebuilt: users.size };
	},
);
