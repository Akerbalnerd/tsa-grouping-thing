import type { EventDoc } from './types';

const pad = (n: number) => n.toString().padStart(2, '0');
/** UTC timestamp in iCalendar format, e.g. 20260109T235900Z. */
const icsDate = (date: Date) =>
	`${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
const escapeText = (s: string) =>
	s
		.replaceAll('\\', '\\\\')
		.replaceAll(';', String.raw`\;`)
		.replaceAll(',', String.raw`\,`)
		.replaceAll('\n', String.raw`\n`);

export interface CalendarEntry {
	/** Stays the same between downloads, so calendars can update the entry. */
	uid: string;
	start: Date;
	end: Date;
	title: string;
	description: string;
	location?: string;
	/** `trigger` is relative to the start, e.g. "-P1D" for a day before. */
	alarm?: { trigger: string; text: string };
}

/** Calendar lines can't be over 75 bytes; longer ones continue on the next. */
const foldLine = (line: string): string => {
	const encoder = new TextEncoder();
	let folded = '';
	let length = 0;
	for (const char of line) {
		const size = encoder.encode(char).length;
		if (length + size > 75) {
			folded += '\r\n ';
			length = 1;
		}
		folded += char;
		length += size;
	}
	return folded;
};

/** Builds an .ics calendar file. Works with Google, Apple and Outlook. */
export const entriesToIcs = (entries: CalendarEntry[]): string => {
	const now = icsDate(new Date());
	const events = entries.flatMap((e) => [
		'BEGIN:VEVENT',
		`UID:${e.uid}`,
		`DTSTAMP:${now}`,
		`DTSTART:${icsDate(e.start)}`,
		`DTEND:${icsDate(e.end)}`,
		`SUMMARY:${escapeText(e.title)}`,
		`DESCRIPTION:${escapeText(e.description)}`,
		...(e.location ? [`LOCATION:${escapeText(e.location)}`] : []),
		...(e.alarm
			? [
					'BEGIN:VALARM',
					`TRIGGER:${e.alarm.trigger}`,
					'ACTION:DISPLAY',
					`DESCRIPTION:${escapeText(e.alarm.text)}`,
					'END:VALARM',
				]
			: []),
		'END:VEVENT',
	]);
	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//JHS TSA//Teaming//EN',
		'CALSCALE:GREGORIAN',
		...events,
		'END:VCALENDAR',
		'',
	]
		.map((line) => foldLine(line))
		.join('\r\n');
};

/** One 30-minute entry per event deadline, with a reminder a day before. */
const deadlineEntries = (events: EventDoc[]): CalendarEntry[] =>
	events
		.filter((e) => e.deadline && !Number.isNaN(new Date(e.deadline).getTime()))
		.map((e) => {
			const start = new Date(e.deadline!);
			return {
				uid: `${encodeURIComponent(e.event)}-${start.getTime()}@teaming.jhstsa.org`,
				start,
				end: new Date(start.getTime() + 30 * 60_000),
				title: `TSA deadline: ${e.event}`,
				description: 'https://teaming.jhstsa.org',
				alarm: { trigger: '-P1D', text: `${e.event} deadline tomorrow` },
			};
		});

export const downloadCalendar = (
	entries: CalendarEntry[],
	filename: string,
) => {
	const blob = new Blob([entriesToIcs(entries)], { type: 'text/calendar' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
};

export const downloadIcs = (
	events: EventDoc[],
	filename = 'tsa-deadlines.ics',
) => downloadCalendar(deadlineEntries(events), filename);
