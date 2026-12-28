import { totalEventPoints } from '$lib/event-points';
import { probationReasons } from '$lib/probation';
import { isOnTeam, type Conflict } from '$lib/state-schedule';
import type { EventDoc, SettingsDoc, UserDoc } from '$lib/types';

export type MemberConflicts = Map<string, Conflict[]>;

interface SortContext {
	events: EventDoc[];
	settings: SettingsDoc | null | undefined;
	conflicts: MemberConflicts;
}

/** Conflicts the member hasn't marked as resolved. */
export const openConflicts = (user: UserDoc, conflicts: Conflict[]) =>
	conflicts.filter((c) => user.stateConflicts?.[c.id]?.status !== 'resolved');

/** Events the member picked but isn't on a team for. */
export const eventsWithoutTeam = (user: UserDoc, events: EventDoc[]) =>
	user.events.filter(
		(name) =>
			!events
				.find((e) => e.event === name)
				?.teams.some((t) => isOnTeam(t, user.email)),
	);

/**
 * Ways to sort the member cards. Lower values come first. `orders` describes
 * the normal order and the reversed one.
 */
export const SORTS = {
	firstName: {
		label: 'First name',
		orders: ['A to Z', 'Z to A'],
		value: (u) => u.name,
	},
	lastName: {
		label: 'Last name',
		orders: ['A to Z', 'Z to A'],
		value: (u) => u.lastName ?? '',
	},
	grade: {
		label: 'Grade',
		orders: ['Lowest first', 'Highest first'],
		value: (u) => u.grade ?? 0,
	},
	probation: {
		label: 'Probation',
		orders: ['On probation first', 'Not on probation first'],
		value: (u, { events, settings }) =>
			-probationReasons(u, events, settings).length,
	},
	dues: {
		label: 'TSA dues',
		orders: ['Not paid first', 'Paid first'],
		value: (u) => Number(u.duesPaid ?? false),
	},
	conflicts: {
		label: 'State conflicts',
		orders: ['Most first', 'Fewest first'],
		value: (u, { conflicts }) => {
			const open = openConflicts(u, conflicts.get(u.email) ?? []);
			const definite = open.filter((c) => c.level === 'definite').length;
			// One definite conflict outranks any number of possible ones.
			return -(definite * 1000 + (open.length - definite));
		},
	},
	points: {
		label: 'Event points',
		orders: ['Fewest first', 'Most first'],
		value: (u, { events }) => totalEventPoints(u.events, events),
	},
	noTeam: {
		label: 'Events without a team',
		orders: ['Most first', 'Fewest first'],
		value: (u, { events }) => -eventsWithoutTeam(u, events).length,
	},
	intake: {
		label: 'Intake form',
		orders: ['Not completed first', 'Completed first'],
		value: (u) => Number(u.completedIntakeForm ?? false),
	},
} satisfies Record<
	string,
	{
		label: string;
		orders: [string, string];
		value: (user: UserDoc, context: SortContext) => string | number;
	}
>;

export type SortKey = keyof typeof SORTS;

/** Members who tie are always listed by name, A to Z. */
export const sortMembers = (
	users: UserDoc[],
	key: SortKey,
	reversed: boolean,
	context: SortContext,
): UserDoc[] => {
	const { value } = SORTS[key];
	return users
		.map((user) => ({ user, value: value(user, context) }))
		.toSorted((a, b) => {
			const order =
				typeof a.value === 'string'
					? a.value.localeCompare(String(b.value))
					: a.value - Number(b.value);
			return (
				(reversed ? -order : order) || a.user.name.localeCompare(b.user.name)
			);
		})
		.map(({ user }) => user);
};
