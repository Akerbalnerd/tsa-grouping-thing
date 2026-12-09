import type { BasicUser, EventDoc, Team } from './types';

const norm = (s: string) => s.toLowerCase().trim();

/**
 * Filters events for the admin search boxes. An event whose name matches
 * keeps all its teams; otherwise it keeps only the teams with a member whose
 * name or email matches (or whose team number matches exactly).
 */
export const searchEvents = (
	events: EventDoc[],
	query: string,
	resolveName: (member: BasicUser) => string = (m) => m.name,
): { event: EventDoc; teams: Team[] }[] => {
	const q = norm(query);
	if (!q) return events.map((event) => ({ event, teams: event.teams }));

	return events.flatMap((event) => {
		if (norm(event.event).includes(q)) return [{ event, teams: event.teams }];

		const teams = event.teams.filter(
			(team) =>
				team.teamNumber.toString() === q ||
				norm(team.teamName ?? '').includes(q) ||
				team.members.some(
					(m) => norm(resolveName(m)).includes(q) || norm(m.email).includes(q),
				),
		);
		return teams.length > 0 ? [{ event, teams }] : [];
	});
};
