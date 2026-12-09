import { HttpsError } from 'firebase-functions/https';
import { db } from './firebase.js';
import { EventDoc, SettingsDoc, UserDoc } from './types.js';

// Keep in sync with src/lib/probation.ts and MIN_POINTS in src/lib/constants.ts.
export const MIN_POINTS = 10;

/**
 * Throws if the chapter has "probation blocks teams" turned on and this
 * member is on probation (dues unpaid while dues are tracked, or under the
 * minimum event points). Does nothing when the setting is off.
 */
export const assertNotOnProbation = async (user: UserDoc, who = 'You') => {
	const settings = (await db.doc('settings/settings').get()).data() as
		| SettingsDoc
		| undefined;
	if (!settings?.probationBlocksTeams) return;

	if (settings.trackDues && !user.duesPaid) {
		throw new HttpsError(
			'failed-precondition',
			`${who} can't join teams until TSA dues are marked as paid.`,
		);
	}

	const events = await db.collection('events').select('event', 'points').get();
	const pointsByEvent = new Map(
		events.docs.map((doc) => {
			const data = doc.data() as Pick<EventDoc, 'event' | 'points'>;
			return [data.event, data.points ?? 0];
		}),
	);
	const points = (user.events ?? []).reduce(
		(total, event) => total + (pointsByEvent.get(event) ?? 0),
		0,
	);
	if (points < MIN_POINTS) {
		throw new HttpsError(
			'failed-precondition',
			`${who} can't join teams with fewer than ${MIN_POINTS} event points (currently ${points}).`,
		);
	}
};
