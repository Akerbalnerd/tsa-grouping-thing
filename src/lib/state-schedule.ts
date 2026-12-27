import { CalendarDateTime, toZoned } from '@internationalized/date';
import type { CalendarEntry } from './ics';
import type {
	EventDoc,
	ScheduleDay,
	ScheduleEntry,
	StateScheduleDoc,
	Team,
} from './types';

export const DAYS: ScheduleDay[] = [
	'Sun',
	'Mon',
	'Tue',
	'Wed',
	'Thu',
	'Fri',
	'Sat',
];

export const KIND_LABELS: Record<ScheduleEntry['kind'], string> = {
	fixed: 'Be there the whole time',
	slot: 'Sign up for a slot',
	window: 'Drop in any time',
	info: 'Nothing to attend',
};

type Range = { start: number; end: number };

/** Something on one member's schedule: an entry for a team they're on. */
export interface Commitment extends Range {
	/** Unique across a member's whole schedule. */
	id: string;
	event: EventDoc;
	team: Team;
	entry: ScheduleEntry;
	/** "2027-04-08", or '' if the conference dates aren't known. */
	date: string;
	/** `start` and `end` are the team's own time, not the listed window. */
	hasSlot: boolean;
	/** Teammates are going instead. */
	covered: boolean;
}

export interface Conflict {
	/** Includes the times, so a schedule change brings a handled one back. */
	id: string;
	/**
	 * `definite`: two things at the same time.
	 * `possible`: a group of overlapping sign-ups that the right slots can fix.
	 */
	level: 'definite' | 'possible';
	items: Commitment[];
}

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const isOnTeam = (team: Team, email: string): boolean =>
	team.members.some((m) => sameEmail(m.email, email));

/** The date of a weekday during the conference. */
export const dateOfDay = (startDate: string, day: ScheduleDay): string => {
	const date = new Date(`${startDate}T00:00:00Z`);
	if (Number.isNaN(date.getTime())) return '';
	const ahead = (DAYS.indexOf(day) - date.getUTCDay() + 7) % 7;
	date.setUTCDate(date.getUTCDate() + ahead);
	return date.toISOString().slice(0, 10);
};

/** "Thursday, April 8", or just "Thu" if the date isn't known. */
export const formatDay = (day: ScheduleDay, date: string): string =>
	date
		? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
				weekday: 'long',
				month: 'long',
				day: 'numeric',
				timeZone: 'UTC',
			})
		: day;

/** 810 becomes "1:30 PM". */
export const formatMinutes = (minutes: number): string => {
	const hour = Math.floor(minutes / 60) % 24;
	return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

export const formatRange = ({ start, end }: Range): string =>
	start === end
		? formatMinutes(start)
		: `${formatMinutes(start)} – ${formatMinutes(end)}`;

/** Minutes to and from the "13:30" that time inputs use. */
export const toTimeInput = (minutes: number): string =>
	`${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export const fromTimeInput = (value: string): number => {
	const [h, m] = value.split(':').map(Number);
	return h * 60 + m;
};

/** Everything one team has at State, from one member's point of view. */
export const teamCommitments = (
	schedule: StateScheduleDoc | null | undefined,
	event: EventDoc,
	team: Team,
	email: string,
): Commitment[] =>
	(schedule?.events ?? [])
		.filter((e) => e.siteEvent === event.event)
		.flatMap((e) =>
			e.entries.map((entry) => {
				const slot =
					entry.kind === 'info' ? undefined : team.stateSlots?.[entry.key];
				const coveredEmails = team.stateCovered?.[entry.key] ?? [];
				const isCovered = (member: string) =>
					coveredEmails.some((c) => sameEmail(c, member));
				return {
					id: `${event.event}|${e.name}|${entry.key}`,
					event,
					team,
					entry,
					date: dateOfDay(schedule!.startDate, entry.day),
					start: slot?.start ?? entry.start,
					end: slot?.end ?? entry.end,
					hasSlot: !!slot,
					// Only counts while someone else on the team is still going.
					covered:
						isCovered(email) && team.members.some((m) => !isCovered(m.email)),
				};
			}),
		);

export const byTime = (a: Commitment, b: Commitment): number =>
	a.date.localeCompare(b.date) ||
	DAYS.indexOf(a.entry.day) - DAYS.indexOf(b.entry.day) ||
	a.start - b.start ||
	a.event.event.localeCompare(b.event.event);

/** Everything a member has at State, in order. */
export const memberCommitments = (
	schedule: StateScheduleDoc | null | undefined,
	events: EventDoc[],
	email: string,
): Commitment[] =>
	events
		.flatMap((event) =>
			event.teams
				.filter((team) => isOnTeam(team, email))
				.flatMap((team) => teamCommitments(schedule, event, team, email)),
		)
		.toSorted(byTime);

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
/** A time everyone has to be at for all of it. */
const isExact = (c: Commitment) => c.hasSlot || c.entry.kind === 'fixed';
const attends = (c: Commitment) => c.entry.kind !== 'info' && !c.covered;
const sameDay = (a: Commitment, b: Commitment) => a.entry.day === b.entry.day;

/** The parts of a commitment's time that don't touch any of `busy`. */
export const openRanges = (range: Range, busy: Range[]): Range[] => {
	let open: Range[] = [{ start: range.start, end: range.end }];
	for (const b of busy) {
		open = open.flatMap((r) =>
			overlaps(r, b)
				? [
						{ start: r.start, end: b.start },
						{ start: b.end, end: r.end },
					].filter((part) => part.end > part.start)
				: [r],
		);
	}
	return open;
};

/** Shorter gaps than this aren't enough to fit a check-in or a slot. */
const MIN_GAP = 10;

const conflictLevel = (
	a: Commitment,
	b: Commitment,
): Conflict['level'] | null => {
	if (!sameDay(a, b) || !overlaps(a, b)) return null;
	if (isExact(a) && isExact(b)) return 'definite';
	if (isExact(a) || isExact(b)) {
		const [exact, flexible] = isExact(a) ? [a, b] : [b, a];
		const fits = openRanges(flexible, [exact]).some(
			(r) => r.end - r.start >= MIN_GAP,
		);
		if (!fits) return 'definite';
		return flexible.entry.kind === 'slot' ? 'possible' : null;
	}
	// Drop-in windows are easy to fit around anything that isn't exact.
	return a.entry.kind === 'slot' && b.entry.kind === 'slot' ? 'possible' : null;
};

const toConflict = (
	level: Conflict['level'],
	items: Commitment[],
): Conflict => ({
	id: items
		.map((c) => `${c.id}|${c.entry.day}|${c.start}-${c.end}`)
		.toSorted()
		.join(' & '),
	level,
	items: items.toSorted(byTime),
});

/**
 * Definite conflicts come in pairs. Possible ones are grouped, since picking
 * slots for several overlapping sign-ups is really one decision.
 */
export const findConflicts = (commitments: Commitment[]): Conflict[] => {
	const going = commitments.filter((c) => attends(c));
	const definite: Conflict[] = [];
	let groups: Commitment[][] = [];
	for (const [i, a] of going.entries()) {
		for (const b of going.slice(i + 1)) {
			// An event's own entries are planned around each other.
			if (a.event.event === b.event.event) continue;
			const level = conflictLevel(a, b);
			if (level === 'definite') definite.push(toConflict(level, [a, b]));
			if (level !== 'possible') continue;
			const touching = groups.filter((g) => g.includes(a) || g.includes(b));
			groups = [
				...groups.filter((g) => !touching.includes(g)),
				[...new Set([...touching.flat(), a, b])],
			];
		}
	}
	return [definite, groups.map((g) => toConflict('possible', g))].flatMap(
		(list) => list.toSorted((x, y) => byTime(x.items[0], y.items[0])),
	);
};

/** Slot times for `c` that miss everything exact on the member's schedule. */
export const openSlotTimes = (c: Commitment, all: Commitment[]): Range[] =>
	openRanges(
		c.entry,
		all.filter(
			(o) =>
				o.event.event !== c.event.event &&
				sameDay(o, c) &&
				attends(o) &&
				isExact(o),
		),
	).filter((r) => r.end - r.start >= MIN_GAP);

/** Teammates who could go to `c` instead: surely free, or free so far. */
export const whoCanCover = (
	c: Commitment,
	email: string,
	schedule: StateScheduleDoc | null | undefined,
	events: EventDoc[],
): { free: string[]; maybe: string[] } => {
	const free: string[] = [];
	const maybe: string[] = [];
	for (const { email: teammate } of c.team.members) {
		if (sameEmail(teammate, email)) continue;
		const theirs = memberCommitments(schedule, events, teammate);
		// Already being covered here themselves.
		if (theirs.some((o) => o.id === c.id && o.covered)) continue;
		const clashes = theirs.filter(
			(o) =>
				o.event.event !== c.event.event &&
				attends(o) &&
				sameDay(o, c) &&
				overlaps(o, c),
		);
		if (clashes.length === 0) free.push(teammate);
		else if (
			!clashes.some((o) => isExact(o) && conflictLevel(o, c) === 'definite')
		) {
			maybe.push(teammate);
		}
	}
	return { free, maybe };
};

/** Semifinals only matter to teams that make it that far. */
export const isConditional = (entry: ScheduleEntry): boolean =>
	/semi.?final/i.test(entry.label) && entry.kind !== 'info';

const TIME_ZONE = 'America/Los_Angeles';
const toDate = (date: string, minutes: number): Date => {
	const [y, m, d] = date.split('-').map(Number);
	return toZoned(
		new CalendarDateTime(y, m, d).add({ minutes }),
		TIME_ZONE,
	).toDate();
};

/** Calendar entries for a member's schedule, without what's being covered. */
export const toCalendarEntries = (commitments: Commitment[]): CalendarEntry[] =>
	commitments
		.filter((c) => !c.covered && c.date)
		.map((c) => {
			const start = toDate(c.date, c.start);
			const notes = [
				c.hasSlot
					? `Your slot. Listed time: ${formatRange(c.entry)}.`
					: `${KIND_LABELS[c.entry.kind]}.`,
				isConditional(c.entry) ? 'Only if you make semifinals.' : '',
				'Times can change. Check https://teaming.jhstsa.org/schedule',
			];
			return {
				uid: `state-${encodeURIComponent(c.id)}-${c.date.slice(0, 4)}@teaming.jhstsa.org`,
				start,
				// Postings and online deadlines are a moment; show 15 minutes.
				end:
					c.end > c.start
						? toDate(c.date, c.end)
						: new Date(start.getTime() + 15 * 60_000),
				title: `${c.event.event}: ${c.entry.label}${
					c.entry.kind === 'slot' && !c.hasSlot ? ' (slot not picked)' : ''
				}`,
				description: notes.filter(Boolean).join('\n'),
				location: c.entry.room,
				alarm: {
					trigger: '-PT15M',
					text: `${c.event.event}: ${c.entry.label} in 15 minutes`,
				},
			};
		});
