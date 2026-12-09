import { onSchedule } from 'firebase-functions/scheduler';
import { logger } from 'firebase-functions';
import { db } from './firebase.js';
import { EventDoc } from './types.js';

/** The chapter's time zone; admins type deadlines in local time. */
const TIME_ZONE = 'America/Los_Angeles';

/** Minutes the time zone is ahead of UTC at `date` (negative for Pacific). */
const tzOffsetMinutes = (date: Date, timeZone: string) => {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
		})
			.formatToParts(date)
			.map((p) => [p.type, p.value]),
	);
	const asUtc = Date.UTC(
		Number(parts.year),
		Number(parts.month) - 1,
		Number(parts.day),
		Number(parts.hour),
		Number(parts.minute),
		Number(parts.second),
	);
	return (asUtc - date.getTime()) / 60_000;
};

/**
 * Deadlines come from a datetime-local input ("2026-01-09T23:59", no time
 * zone), meaning chapter-local time. Turns one into a real moment.
 */
export const parseLocalDeadline = (deadline: string): Date | null => {
	if (/[zZ]|[+-]\d\d:?\d\d$/.test(deadline)) {
		const d = new Date(deadline);
		return Number.isNaN(d.getTime()) ? null : d;
	}
	const naive = new Date(`${deadline}Z`);
	if (Number.isNaN(naive.getTime())) return null;
	return new Date(naive.getTime() - tzOffsetMinutes(naive, TIME_ZONE) * 60_000);
};

/**
 * Every 15 minutes, locks team creation for events that opted in
 * ("Lock team creation at the deadline") once their deadline has passed.
 */
export const autoLockAtDeadline = onSchedule(
	{ schedule: 'every 15 minutes', region: 'us-west1', timeZone: TIME_ZONE },
	async () => {
		const snap = await db
			.collection('events')
			.where('lockTeamCreationAtDeadline', '==', true)
			.get();
		const now = Date.now();
		for (const doc of snap.docs) {
			const event = doc.data() as EventDoc;
			if (event.teamCreationActuallyLocked || !event.deadline) continue;
			const deadline = parseLocalDeadline(event.deadline);
			if (!deadline || deadline.getTime() > now) continue;
			await doc.ref.update({
				teamCreationActuallyLocked: true,
				lastUpdatedBy: 'Automatic lock at deadline',
			});
			logger.info(`Locked team creation for ${event.event}`);
		}
	},
);
