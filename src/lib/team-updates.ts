import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { EventDoc, Team } from './types';

/**
 * Changes an event's teams inside a Firestore transaction, so an admin edit
 * can't overwrite a change someone else made at the same moment (the old
 * code wrote back the copy of the teams the page had loaded, which could be
 * out of date). `mutate` gets fresh data and may run more than once.
 */
export const updateEventTeams = (
	eventName: string,
	mutate: (event: EventDoc) => void,
) =>
	runTransaction(db, async (tx) => {
		const ref = doc(db, 'events', eventName);
		const event = (await tx.get(ref)).data() as EventDoc | undefined;
		if (!event) throw new Error(`${eventName} no longer exists.`);
		mutate(event);
		tx.update(ref, {
			teams: event.teams,
			lastUpdatedBy: auth.currentUser?.email ?? '',
		});
	});

/** Like updateEventTeams, for one team. Also stamps who changed it and when. */
export const updateTeam = (
	eventName: string,
	teamId: string,
	mutate: (team: Team, event: EventDoc) => void,
) =>
	updateEventTeams(eventName, (event) => {
		const team = event.teams.find((t) => t.id === teamId);
		if (!team) throw new Error('This team no longer exists.');
		mutate(team, event);
		team.lastUpdatedBy = auth.currentUser?.email ?? '';
		team.lastUpdatedTime = Timestamp.now();
	});

/** A copy of a team with its check-in answers removed. */
export const withoutCheckIn = ({
	checkInComplete: _complete,
	checkInSubmittedBy: _by,
	checkInSubmittedTime: _time,
	preparationLevel: _level,
	preparationLevelDescription: _description,
	...team
}: Team): Team => team;
