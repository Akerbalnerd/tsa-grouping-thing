import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall } from 'firebase-functions/https';
import { onSchedule } from 'firebase-functions/scheduler';
import { db } from './firebase.js';
import { mergeSchedule, parseSchedulePdf } from './state-schedule-parse.js';
import {
	EventDoc,
	StateScheduleDoc,
	StateScheduleDraft,
	StateScheduleStatus,
	Team,
	UserDoc,
} from './types.js';
import {
	getAuthUser,
	isAdmin,
	isMemberOf,
	logFunctionCall,
	sendMail,
	touchTeam,
	updateEvent,
} from './utils.js';

const REGION = 'us-west1';
const currentRef = db.doc('state_schedule/current');
const draftRef = db.doc('state_schedule_admin/draft');
const statusRef = db.doc('state_schedule_admin/status');

/** Only these sites are ever fetched, including after redirects. */
const ALLOWED_HOSTS = new Set([
	'www.washingtontsa.org',
	'washingtontsa.org',
	'static1.squarespace.com',
]);
const MAX_BYTES = 10 * 1024 * 1024;
/** The real schedule has over 40 events; far fewer means a new layout. */
const MIN_EVENTS = 10;

/** The next conference's page. School years start in August. */
const defaultPage = (now = new Date()) =>
	`https://www.washingtontsa.org/state-conference-${
		now.getFullYear() + (now.getMonth() >= 7 ? 1 : 0)
	}`;

const download = async (
	url: string,
): Promise<{ url: string; type: string; body: Buffer }> => {
	let next = new URL(url);
	for (let hops = 0; hops < 5; hops++) {
		if (next.protocol !== 'https:' || !ALLOWED_HOSTS.has(next.hostname)) {
			throw new Error(`${next.hostname} isn't a Washington TSA address.`);
		}
		const res = await fetch(next, {
			redirect: 'manual',
			signal: AbortSignal.timeout(30_000),
		});
		const location = res.headers.get('location');
		if (res.status >= 300 && res.status < 400 && location) {
			next = new URL(location, next);
			continue;
		}
		if (res.status === 429) {
			throw new Error(
				"Washington TSA's site is busy. Try again in a few minutes.",
			);
		}
		if (!res.ok) throw new Error(`${next.href} answered ${res.status}.`);
		const body = Buffer.from(await res.arrayBuffer());
		if (body.length > MAX_BYTES) throw new Error('The file is too large.');
		return {
			url: next.href,
			type: res.headers.get('content-type') ?? '',
			body,
		};
	}
	throw new Error('Too many redirects.');
};

/** The high school schedule PDF linked from the conference page. */
export const findScheduleLink = (
	html: string,
	pageUrl: string,
): string | undefined => {
	const links = [...html.matchAll(/href\s*=\s*["']([^"']+\.pdf[^"']*)["']/gi)]
		.map((m) => m[1].replaceAll('&amp;', '&'))
		.filter((href) => {
			const name = decodeURIComponent(href.split('/').at(-1) ?? '');
			return (
				/schedule/i.test(name) &&
				/(^|[^a-z])hs([^a-z]|$)|high.?school/i.test(name)
			);
		});
	// Prefer a final version if the draft is still linked too.
	const best = links.find((l) => !/draft/i.test(l)) ?? links[0];
	return best && new URL(best, pageUrl).href;
};

const MONTHS = [
	'january',
	'february',
	'march',
	'april',
	'may',
	'june',
	'july',
	'august',
	'september',
	'october',
	'november',
	'december',
];

/** "April 7-10, 2027" on the conference page becomes "2027-04-07". */
export const findStartDate = (html: string): string => {
	const text = html.replace(/<[^>]*>/g, ' ').replaceAll('&nbsp;', ' ');
	const match = new RegExp(
		String.raw`(${MONTHS.join('|')})\s+(\d{1,2})\s*[-–—]\s*\d{1,2},?\s+(20\d\d)`,
		'i',
	).exec(text);
	if (!match) return '';
	const month = MONTHS.indexOf(match[1].toLowerCase()) + 1;
	return `${match[3]}-${String(month).padStart(2, '0')}-${match[2].padStart(2, '0')}`;
};

type CheckResult = 'new-draft' | 'up-to-date';

/**
 * Looks for a new schedule and saves it as a draft for admins to approve.
 * Members never see a draft. `force` re-reads a PDF that was seen before.
 */
const checkForSchedule = async (force: boolean): Promise<CheckResult> => {
	const status = (await statusRef.get()).data() as
		| StateScheduleStatus
		| undefined;
	const lastCheckedAt = Timestamp.now();
	try {
		let file = await download(status?.sourceUrl || defaultPage());
		let startDate = '';
		if (file.type.includes('html')) {
			const html = file.body.toString('utf8');
			startDate = findStartDate(html);
			const link = findScheduleLink(html, file.url);
			if (!link) {
				throw new Error(
					`No high school schedule PDF is linked on ${file.url}.`,
				);
			}
			file = await download(link);
		}

		const hash = createHash('sha256').update(file.body).digest('hex');
		if (!force && hash === status?.lastHash) {
			await statusRef.set({ lastCheckedAt, lastError: '' }, { merge: true });
			return 'up-to-date';
		}

		const { events, warnings } = await parseSchedulePdf(
			new Uint8Array(file.body),
		);
		if (events.length < MIN_EVENTS) {
			throw new Error(
				`Only ${events.length} events could be read from ${file.url}, so its layout has probably changed.`,
			);
		}

		const [currentSnap, eventsSnap] = await Promise.all([
			currentRef.get(),
			db.collection('events').get(),
		]);
		const current = currentSnap.data() as StateScheduleDoc | undefined;
		// A different year's schedule starts over instead of being merged.
		const published =
			startDate && current?.startDate.slice(0, 4) !== startDate.slice(0, 4)
				? undefined
				: current;
		const siteEvents = eventsSnap.docs
			.map((d) => (d.data() as EventDoc).event)
			.filter((name) => !name.startsWith('*'));
		const merged = mergeSchedule(events, siteEvents, published);
		startDate ||= published?.startDate ?? '';

		const changed =
			!published ||
			startDate !== published.startDate ||
			!isDeepStrictEqual(merged, published.events);
		const batch = db.batch();
		if (changed) {
			batch.set(draftRef, {
				startDate,
				events: merged,
				imported: events,
				sourceUrl: file.url,
				warnings,
				foundAt: lastCheckedAt,
			} satisfies StateScheduleDraft);
		} else {
			batch.delete(draftRef);
			batch.update(currentRef, { imported: events, sourceUrl: file.url });
		}
		batch.set(
			statusRef,
			{ lastCheckedAt, lastError: '', lastHash: hash },
			{ merge: true },
		);
		await batch.commit();
		return changed ? 'new-draft' : 'up-to-date';
	} catch (error) {
		await statusRef.set(
			{ lastCheckedAt, lastError: (error as Error).message },
			{ merge: true },
		);
		throw error;
	}
};

/** Every morning, checks for a new schedule and emails admins if there is one. */
export const checkStateScheduleDaily = onSchedule(
	{
		schedule: 'every day 06:00',
		region: REGION,
		timeZone: 'America/Los_Angeles',
		memory: '512MiB',
	},
	async () => {
		let result: CheckResult;
		try {
			result = await checkForSchedule(false);
		} catch (error) {
			// Shown on the admin page. Expected before a new year's page exists.
			logger.warn('State schedule check failed', error);
			return;
		}
		if (result !== 'new-draft') return;

		const admins = await db
			.collection('users')
			.where('admin', '==', true)
			.get();
		const to = admins.docs
			.map((d) => (d.data() as UserDoc).email)
			.filter(Boolean);
		if (!to.length) return;
		await sendMail(
			to,
			'New state conference schedule to review',
			'Washington TSA posted a new state conference schedule. Members will see it once an admin approves it on the <a href="https://teaming.jhstsa.org/admin/schedule">state schedule page</a>.',
		);
	},
);

/** The admin page's "Check now" button. */
export const checkStateScheduleNow = onCall<
	Record<string, never>,
	Promise<{ result: CheckResult }>
>({ region: REGION, memory: '512MiB' }, async ({ auth }) => {
	if (!isAdmin(auth)) {
		throw new HttpsError('permission-denied', 'Administrator access required.');
	}
	try {
		return { result: await checkForSchedule(true) };
	} catch (error) {
		throw new HttpsError('unavailable', (error as Error).message);
	}
});

/** Runs `mutate` on the caller's own team for a state schedule entry. */
const updateOwnEntry = async (
	data: { event: string; teamId: string; key: string },
	email: string,
	mutate: (team: Team) => void,
) => {
	const schedule = (await currentRef.get()).data() as
		| StateScheduleDoc
		| undefined;
	const entry = schedule?.events
		.filter((e) => e.siteEvent === data.event)
		.flatMap((e) => e.entries)
		.find((e) => e.key === data.key);
	if (!entry || entry.kind === 'info') {
		throw new HttpsError(
			'not-found',
			'That time is no longer on the state schedule.',
		);
	}
	// Events are locked well before State, so locks don't apply here.
	await updateEvent(data.event, (event) => {
		const team = event.teams.find((t) => t.id === data.teamId);
		if (!team || !isMemberOf(team, email)) {
			throw new HttpsError(
				'permission-denied',
				'Only members of this team can change its schedule.',
			);
		}
		mutate(team);
		touchTeam(team, email);
	});
};

/** Saves (or clears, with `slot: null`) the time a team signed up for. */
export const setStateSlot = onCall<
	{
		event: string;
		teamId: string;
		key: string;
		slot: { start: number; end: number } | null;
	},
	Promise<{ success: boolean }>
>({ region: REGION }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);
	const { slot } = data;
	if (
		slot &&
		!(
			Number.isInteger(slot.start) &&
			Number.isInteger(slot.end) &&
			slot.start >= 0 &&
			slot.end <= 24 * 60 &&
			slot.start < slot.end
		)
	) {
		throw new HttpsError(
			'invalid-argument',
			'The time slot must end after it starts.',
		);
	}
	await updateOwnEntry(data, user.email, (team) => {
		const slots = { ...team.stateSlots };
		if (slot) slots[data.key] = { start: slot.start, end: slot.end };
		else delete slots[data.key];
		team.stateSlots = slots;
	});
	await logFunctionCall('setStateSlot', user, data);
	return { success: true };
});

/** Marks whether the caller's teammates are covering an entry for them. */
export const setStateCovered = onCall<
	{ event: string; teamId: string; key: string; covered: boolean },
	Promise<{ success: boolean }>
>({ region: REGION }, async ({ auth, data }) => {
	const { user } = await getAuthUser(auth);
	await updateOwnEntry(data, user.email, (team) => {
		const covered = new Set(team.stateCovered?.[data.key]);
		if (data.covered) covered.add(user.email);
		else covered.delete(user.email);
		if (data.covered && team.members.every((m) => covered.has(m.email))) {
			throw new HttpsError(
				'failed-precondition',
				'Someone on your team has to go, and everyone else is already being covered.',
			);
		}
		team.stateCovered = { ...team.stateCovered, [data.key]: [...covered] };
	});
	await logFunctionCall('setStateCovered', user, data);
	return { success: true };
});
