import { setUser } from '@sentry/sveltekit';
import { setUserId } from 'firebase/analytics';
import { type User } from 'firebase/auth';
import { persisted } from 'svelte-persisted-store';
import { derived, get, type Readable } from 'svelte/store';
import { collectionStore, docStore, userStore } from 'sveltefire';
import { analytics, auth, db } from './firebase';
import type {
	DirectoryMember,
	EventDoc,
	SettingsDoc,
	StateScheduleDoc,
	StatsMember,
	UserDoc,
} from './types';

/** Developer accounts that shouldn't show up in member lists. */
const HIDDEN_EMAILS = new Set([
	'harry@kampmusic.org',
	'1036145@lwsd.org',
	'harryall@uw.edu',
]);

type DirectoryDoc = {
	members: Record<string, Omit<DirectoryMember, 'email'>>;
};

const displayName = (doc: UserDoc): string =>
	doc?.firstName && doc?.lastName
		? `${doc.preferredFirstName ? `${doc.preferredFirstName.trim()} (${doc.firstName.trim()})` : doc.firstName.trim()} ${doc.lastName.trim()}`
		: (doc?.name ?? '').trim();

export const user = userStore(auth) as Readable<User>;
export let userDoc: Readable<UserDoc>;
/**
 * Every member's full profile. Downloads one document per member, so use it
 * only where full profiles are really needed (admin pages, stats).
 */
export let allUsersCollection: Readable<UserDoc[]>;
/**
 * Name, events and gender of every member, read from one small document
 * (`directory/members`, kept up to date by the syncMemberDirectory function).
 * Use this on member-facing pages instead of `allUsersCollection`.
 */
export let memberDirectory: Readable<DirectoryMember[]>;
/**
 * Anonymous facts about every member (events, grade, gender, T-shirt...)
 * for the Stats page, from `stats/members`. Names are first letters only.
 */
export let statsMembers: Readable<StatsMember[]>;
export let eventsCollection: ReturnType<typeof collectionStore<EventDoc>>;
export let settings: ReturnType<typeof docStore<SettingsDoc>>;
/** The approved state conference schedule; `null` until one is published. */
export let stateSchedule: Readable<StateScheduleDoc | null | undefined>;
export const profilePhoto = persisted('profile-photo', '');

user.subscribe(async ($u) => {
	if ($u !== null && $u.email) {
		userDoc = derived(
			docStore<UserDoc>(db, `users/${$u?.email}`) as Readable<UserDoc>,
			($doc) => ({
				...$doc,
				admin: !!$doc?.admin,
				random: !!$doc?.random,
				name: displayName($doc),
			}),
		);
		setUser(get(userDoc));
		setUserId(analytics, $u.email);
		allUsersCollection = derived(
			collectionStore<UserDoc>(db, 'users') as Readable<UserDoc[]>,
			($users) =>
				$users
					.filter((u) => !HIDDEN_EMAILS.has(u.email))
					.map(($doc) => ({
						...$doc,
						// allow confirmation check
						admin: !!$doc?.admin,
						random: !!$doc?.random,
						name: displayName($doc),
					})),
		);
		const users = allUsersCollection;
		memberDirectory = derived<
			Readable<DirectoryDoc | null | undefined>,
			DirectoryMember[]
		>(
			docStore<DirectoryDoc>(db, 'directory/members') as Readable<
				DirectoryDoc | null | undefined
			>,
			($directory, set) => {
				if ($directory === undefined) return; // still loading
				if ($directory === null) {
					// The directory hasn't been built yet (e.g. right after the
					// first deploy): fall back to the full profiles.
					return users.subscribe(set);
				}
				set(
					Object.entries($directory.members ?? {})
						.filter(([email]) => !HIDDEN_EMAILS.has(email))
						.map(([email, member]) => ({ ...member, email })),
				);
			},
			[],
		);
		statsMembers = derived(
			docStore<{ members: Record<string, StatsMember> }>(
				db,
				'stats/members',
			) as Readable<
				{ members: Record<string, StatsMember> } | null | undefined
			>,
			($stats) => Object.values($stats?.members ?? {}),
			[] as StatsMember[],
		);
		stateSchedule = docStore<StateScheduleDoc>(
			db,
			'state_schedule/current',
		) as Readable<StateScheduleDoc | null | undefined>;
		eventsCollection = collectionStore<EventDoc>(db, 'events');
		settings = docStore<SettingsDoc>(db, 'settings/settings', {
			enableOnlineSubmissions: false,
			alert: '',
			openAIAPIKey: '',
			lockAccounts: false,
			chapterId: '',
		});
	}
});
