import { formatRange } from '$lib/state-schedule';
import type {
	ScheduleEntry,
	ScheduleEvent,
	StateScheduleDoc,
	StateScheduleDraft,
} from '$lib/types';

/** Tells two versions of the schedule apart. */
export const versionOf = (
	source: StateScheduleDraft | StateScheduleDoc | null,
): number =>
	source
		? ('foundAt' in source ? source.foundAt : source.updatedAt).toMillis()
		: 0;

const describe = (e: ScheduleEntry) =>
	`${e.label} ${e.day} ${formatRange(e)}${e.room ? `, ${e.room}` : ''}`;

/** What members would see change, in words, grouped by event. */
export const describeChanges = (
	before: ScheduleEvent[],
	after: ScheduleEvent[],
): { name: string; lines: string[] }[] => {
	const changes: { name: string; lines: string[] }[] = [];
	for (const event of after) {
		const old = before.find((e) => e.name === event.name);
		if (!old) {
			changes.push({ name: event.name, lines: ['New event'] });
			continue;
		}
		const lines: string[] = [];
		for (const entry of event.entries) {
			const was = old.entries.find((e) => e.key === entry.key);
			if (!was) lines.push(`Added: ${describe(entry)}`);
			else if (describe(was) !== describe(entry)) {
				lines.push(`${describe(was)} is now ${describe(entry)}`);
			}
		}
		for (const entry of old.entries) {
			if (!event.entries.some((e) => e.key === entry.key)) {
				lines.push(`Removed: ${describe(entry)}`);
			}
		}
		if (lines.length > 0) changes.push({ name: event.name, lines });
	}
	for (const event of before) {
		if (!after.some((e) => e.name === event.name)) {
			changes.push({ name: event.name, lines: ['Removed'] });
		}
	}
	return changes;
};
