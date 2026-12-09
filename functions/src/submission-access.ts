import { onDocumentWritten } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { db } from './firebase.js';
import { EventDoc } from './types.js';
import { isAdmin } from './utils.js';

/**
 * Storage rules can't search the `teams` array inside an event, so they can't
 * tell on their own which team someone is on. This keeps a lookup doc per
 * event, `submission_access/{event}` = { members: { [email]: teamId } }, that
 * storage.rules reads to let members upload only to their own team's folder.
 *
 * Only the Admin SDK touches this collection; firestore.rules denies clients.
 */
const accessDocFor = (eventName: string) =>
	db.collection('submission_access').doc(eventName);

const buildMembers = (event: EventDoc): Record<string, string> =>
	Object.fromEntries(
		(event.teams ?? []).flatMap((team) =>
			team.members.map((m) => [m.email, team.id] as const),
		),
	);

// Keep this in the same region as the Firestore database.
export const syncSubmissionAccess = onDocumentWritten(
	{ document: 'events/{event}', region: 'us-west1' },
	async (change) => {
		const ref = accessDocFor(change.params.event);
		const after = change.data?.after.data() as EventDoc | undefined;
		if (!after) {
			await ref.delete();
			return;
		}
		// set() (not update()) so emails, which contain dots, stay literal keys.
		await ref.set({ members: buildMembers(after) });
	},
);

/** One-time backfill for events that haven't changed since this shipped. */
export const rebuildSubmissionAccess = onCall(
	{ region: 'us-west1' },
	async ({ auth }) => {
		if (!isAdmin(auth)) {
			throw new HttpsError(
				'permission-denied',
				'Administrator access required.',
			);
		}

		const events = await db.collection('events').get();
		const batch = db.batch();
		for (const doc of events.docs) {
			batch.set(accessDocFor(doc.id), {
				members: buildMembers(doc.data() as EventDoc),
			});
		}
		await batch.commit();

		return { rebuilt: events.size };
	},
);
