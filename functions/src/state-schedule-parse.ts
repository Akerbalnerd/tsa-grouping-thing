import { isDeepStrictEqual } from 'node:util';
import { getDocumentProxy } from 'unpdf';
import {
	EventDoc,
	ScheduleDay,
	ScheduleEntry,
	ScheduleEntryKind,
	ScheduleEvent,
} from './types.js';

/**
 * Reads Washington TSA's "Competitive Event Schedule" PDF. Each page has two
 * columns of blocks that look like this:
 *
 *   Biotechnology Design - HS              <- larger text
 *   Early Entry? ...
 *   Check-In    Thu   8:00 AM - 9:30 AM   DG BallA
 *   SemiFinal   Fri  10:30 AM - 2:30 PM   DG BallA
 *   Finalist Plan Post Top 12   Event Pickup   Fri 6:30
 */

const ROW =
	/^(.+?)\s+(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*\s+(\d{1,2}:\d{2}\s*[AP]M)\s*-\s*(\d{1,2}:\d{2}\s*[AP]M)\s*(.*)$/i;
const TIME_RANGE = /\d{1,2}:\d{2}\s*[AP]M\s*-\s*\d{1,2}:\d{2}\s*[AP]M/i;

/** "2:30 PM" as minutes after midnight. */
const toMinutes = (time: string): number => {
	const [, h, m, half] = /(\d{1,2}):(\d{2})\s*([AP])M/i.exec(time)!;
	return (
		(Number(h) % 12) * 60 + Number(m) + (half.toUpperCase() === 'P' ? 720 : 0)
	);
};

/** A starting guess at how each kind of time works; admins can change it. */
const guessKind = (label: string): ScheduleEntryKind => {
	if (/posting|turn.?in/i.test(label)) return 'info';
	if (/meeting/i.test(label)) return 'fixed';
	// Prep happens around the team's own slot, so its window alone isn't a clash.
	if (/^(check.?in|test|prep)\b/i.test(label)) return 'window';
	if (/^(prelim|semi.?final|final judge)/i.test(label)) return 'slot';
	return 'fixed';
};

/** Gives entries stable keys and joins rows that only differ by room. */
const toEntries = (rows: Omit<ScheduleEntry, 'key'>[]): ScheduleEntry[] => {
	const entries: ScheduleEntry[] = [];
	for (const row of rows) {
		const same = entries.find(
			(e) =>
				e.label === row.label &&
				e.day === row.day &&
				e.start === row.start &&
				e.end === row.end,
		);
		if (same) {
			if (row.room && !same.room.split(' or ').includes(row.room)) {
				same.room = [same.room, row.room].filter(Boolean).join(' or ');
			}
			continue;
		}
		const base = `${row.label} ${row.day}`;
		let key = base;
		for (let n = 2; entries.some((e) => e.key === key); n++) {
			key = `${base} ${n}`;
		}
		entries.push({ ...row, key });
	}
	return entries;
};

type Line = { y: number; height: number; parts: { x: number; text: string }[] };

export const parseSchedulePdf = async (
	data: Uint8Array,
): Promise<{ events: ScheduleEvent[]; warnings: string[] }> => {
	const pdf = await getDocumentProxy(data);
	const warnings: string[] = [];
	const found: { name: string; rows: Omit<ScheduleEntry, 'key'>[] }[] = [];

	for (let n = 1; n <= pdf.numPages; n++) {
		const page = await pdf.getPage(n);
		const middle = page.getViewport({ scale: 1 }).width / 2;
		const { items } = await page.getTextContent();
		const columns: [Line[], Line[]] = [[], []];

		for (const item of items) {
			if (!('str' in item) || !item.str.trim()) continue;
			const [x, y] = [item.transform[4] as number, item.transform[5] as number];
			const lines = columns[x < middle ? 0 : 1];
			let line = lines.find((l) => Math.abs(l.y - y) < 2);
			if (!line) lines.push((line = { y, height: 0, parts: [] }));
			line.height = Math.max(line.height, item.height);
			line.parts.push({ x, text: item.str.trim() });
		}

		for (const lines of columns) {
			lines.sort((a, b) => b.y - a.y);
			const texts = lines.map((l) =>
				l.parts
					.sort((a, b) => a.x - b.x)
					.map((p) => p.text)
					.join(' '),
			);
			// A block split across columns or pages carries on with `found.at(-1)`.
			for (const [i, text] of texts.entries()) {
				if (texts[i + 1]?.startsWith('Early Entry?')) {
					found.push({ name: text, rows: [] });
					continue;
				}
				const row = ROW.exec(text);
				if (row && found.length) {
					const label = row[1].trim();
					const day = (row[2][0].toUpperCase() +
						row[2].slice(1).toLowerCase()) as ScheduleDay;
					found.at(-1)!.rows.push({
						label,
						day,
						start: toMinutes(row[3]),
						end: toMinutes(row[4]),
						room: row[5].trim(),
						kind: guessKind(label),
					});
				} else if (TIME_RANGE.test(text)) {
					warnings.push(`Couldn't read this line: "${text}"`);
				}
			}
		}
	}

	const events = found.map(({ name, rows }) => ({
		name,
		siteEvent: '',
		entries: toEntries(rows),
	}));
	for (const { name, entries } of events) {
		if (!entries.length) warnings.push(`${name} has no times listed.`);
		for (const e of entries) {
			if (e.end < e.start) {
				warnings.push(`${name}: ${e.label} ends before it starts.`);
			} else if (e.end - e.start > 10 * 60) {
				warnings.push(
					`${name}: ${e.label} is over 10 hours long, which may be a typo.`,
				);
			}
		}
	}
	return { events, warnings };
};

const normalize = (name: string): string =>
	name
		.toLowerCase()
		.replace(/\([^)]*\)/g, ' ')
		.replace(/\s-\s*(hs|high school)\s*$/, ' ')
		.replaceAll('&', ' and ')
		.replace(/[^a-z0-9]+/g, ' ')
		.replace(/\b(and|the|of|hs)\b/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

/** Finds this site's event for a name in the PDF, or '' when unsure. */
export const matchSiteEvent = (name: string, siteEvents: string[]): string => {
	const target = normalize(name);
	const exact = siteEvents.find((e) => normalize(e) === target);
	if (exact) return exact;

	// "Biotechnology Design" ~ "Biotechnology": all words of one in the other,
	// and only when exactly one event fits.
	const words = target.split(' ');
	const close = siteEvents.filter((e) => {
		const other = normalize(e).split(' ');
		return (
			words.every((w) => other.includes(w)) ||
			other.every((w) => words.includes(w))
		);
	});
	return close.length === 1 ? close[0] : '';
};

// Not JSON.stringify: Firestore doesn't keep the order of an object's keys.
const sameTimes = (a: ScheduleEvent, b: ScheduleEvent): boolean =>
	isDeepStrictEqual(a.entries, b.entries);

/**
 * Combines a freshly read PDF with what's published now. Events the PDF didn't
 * change keep every edit an admin made; changed events get the new times but
 * keep the matched site event and each entry's kind.
 */
export const mergeSchedule = (
	incoming: ScheduleEvent[],
	siteEvents: EventDoc['event'][],
	published?: { events: ScheduleEvent[]; imported?: ScheduleEvent[] },
): ScheduleEvent[] => {
	const current = new Map(published?.events.map((e) => [e.name, e]));
	const previous = new Map(published?.imported?.map((e) => [e.name, e]));
	const merged: ScheduleEvent[] = [];

	for (const event of incoming) {
		const now = current.get(event.name);
		const before = previous.get(event.name);
		if (before && sameTimes(before, event)) {
			// Unchanged since the last import. Missing means an admin removed it.
			if (now) merged.push(now);
			continue;
		}
		merged.push({
			...event,
			siteEvent: now?.siteEvent || matchSiteEvent(event.name, siteEvents),
			entries: event.entries.map((entry) => ({
				...entry,
				kind:
					now?.entries.find((e) => e.key === entry.key)?.kind ??
					now?.entries.find((e) => e.label === entry.label)?.kind ??
					entry.kind,
			})),
		});
	}

	// Keep events an admin added by hand.
	const incomingNames = new Set(incoming.map((e) => e.name));
	for (const event of published?.events ?? []) {
		if (!incomingNames.has(event.name) && !previous.has(event.name)) {
			merged.push(event);
		}
	}
	return merged;
};
