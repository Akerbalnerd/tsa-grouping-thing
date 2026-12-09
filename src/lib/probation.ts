import { MIN_POINTS } from './constants';
import { totalEventPoints } from './event-points';
import type { EventDoc, SettingsDoc, UserDoc } from './types';

/**
 * Why a member is on probation (empty list = in good standing).
 * Keep in sync with functions/src/probation.ts, which enforces it.
 */
export const probationReasons = (
	user: Pick<UserDoc, 'events' | 'duesPaid'> | undefined,
	events: Pick<EventDoc, 'event' | 'points'>[],
	settings: Pick<SettingsDoc, 'trackDues'> | null | undefined,
): string[] => {
	if (!user) return [];
	const reasons: string[] = [];
	if (settings?.trackDues && !user.duesPaid) {
		reasons.push("Your TSA membership dues haven't been marked as paid.");
	}
	// Only judge points once the events have loaded.
	if (events.length > 0) {
		const points = totalEventPoints(user.events, events);
		if (points < MIN_POINTS) {
			reasons.push(
				`You have ${points} of the ${MIN_POINTS} required event points.`,
			);
		}
	}
	return reasons;
};
