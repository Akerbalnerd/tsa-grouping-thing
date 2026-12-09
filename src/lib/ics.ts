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

/**
 * Builds an .ics calendar file with one 30-minute entry per event deadline,
 * with a reminder a day before. Works with Google, Apple and Outlook.
 */
export const deadlinesToIcs = (events: EventDoc[]): string => {
	const now = icsDate(new Date());
	const entries = events
		.filter((e) => e.deadline && !Number.isNaN(new Date(e.deadline).getTime()))
		.map((e) => {
			const start = new Date(e.deadline!);
			const end = new Date(start.getTime() + 30 * 60_000);
			const uid = `${encodeURIComponent(e.event)}-${start.getTime()}@teaming.jhstsa.org`;
			return [
				'BEGIN:VEVENT',
				`UID:${uid}`,
				`DTSTAMP:${now}`,
				`DTSTART:${icsDate(start)}`,
				`DTEND:${icsDate(end)}`,
				`SUMMARY:${escapeText(`TSA deadline: ${e.event}`)}`,
				`DESCRIPTION:${escapeText('https://teaming.jhstsa.org')}`,
				'BEGIN:VALARM',
				'TRIGGER:-P1D',
				'ACTION:DISPLAY',
				`DESCRIPTION:${escapeText(`${e.event} deadline tomorrow`)}`,
				'END:VALARM',
				'END:VEVENT',
			].join('\r\n');
		});
	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//JHS TSA//Teaming//EN',
		'CALSCALE:GREGORIAN',
		...entries,
		'END:VCALENDAR',
		'',
	].join('\r\n');
};

export const downloadIcs = (
	events: EventDoc[],
	filename = 'tsa-deadlines.ics',
) => {
	const blob = new Blob([deadlinesToIcs(events)], { type: 'text/calendar' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
};
