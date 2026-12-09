import { HttpsError, onCall } from 'firebase-functions/https';
import { assertNotOnProbation } from './probation.js';
import { BasicUser } from './types.js';
import {
	escapeHtml,
	findTeamOf,
	getAuthUser,
	getUser,
	isAdmin,
	isMemberOf,
	joinNames,
	logFunctionCall,
	sendMail,
	touchTeam,
	updateEvent,
	userToName,
} from './utils.js';

type Success = Promise<{ success: boolean }>;

export const sendRequest = onCall<{ event: string; teamId: string }, Success>(
	{ region: 'us-west1' },
	async ({ auth, data }) => {
		const { user } = await getAuthUser(auth);
		await assertNotOnProbation(user);

		let recipients: string[] = [];
		const event = await updateEvent(data.event, (event) => {
			const team = event.teams.find((t) => t.id === data.teamId);
			if (!team) {
				throw new HttpsError('not-found', 'Team not found.');
			} else if (team.locked) {
				throw new HttpsError('failed-precondition', 'Team is locked.');
			} else if (isMemberOf(team, user.email)) {
				throw new HttpsError(
					'already-exists',
					'You are already a member of this team.',
				);
			} else if (team.requests?.some((m) => m.email === user.email)) {
				throw new HttpsError(
					'already-exists',
					'You have already requested to join this team.',
				);
			} else if (team.members.length >= event.maxTeamSize) {
				throw new HttpsError('failed-precondition', 'Team is already full.');
			}

			team.requests ??= [];
			team.requests.push({ name: userToName(user), email: user.email });
			touchTeam(team, user.email);
			recipients = team.members.map((m) => m.email);
		});

		await sendMail(
			recipients,
			'New TSA team request',
			`${escapeHtml(userToName(user) || 'Someone')} has requested to join your team for ${escapeHtml(
				event.event,
			)}. Please go to the <a href="https://teaming.jhstsa.org">team creation wizard</a> to accept or deny the request.`,
		);
		await logFunctionCall('sendRequest', user, data);

		return { success: true };
	},
);

type RequestDecision = { event: string; teamId: string; userEmail: string };

export const sendRequestApproval = onCall<RequestDecision, Success>(
	{ region: 'us-west1' },
	async ({ auth, data }) => {
		const { user } = await getAuthUser(auth);
		const { user: approvedUser } = await getUser(data.userEmail);
		await assertNotOnProbation(approvedUser, userToName(approvedUser));

		let previousMembers: BasicUser[] = [];
		const event = await updateEvent(data.event, (event) => {
			const team = event.teams.find((t) => t.id === data.teamId);
			if (!team) {
				throw new HttpsError('not-found', 'Team not found.');
			} else if (!isMemberOf(team, user.email) && !isAdmin(auth)) {
				throw new HttpsError(
					'permission-denied',
					'Only members of this team can approve requests.',
				);
			} else if (team.locked) {
				throw new HttpsError('failed-precondition', 'Team is locked.');
			} else if (isMemberOf(team, data.userEmail)) {
				throw new HttpsError(
					'already-exists',
					'Member is already a part of team.',
				);
			} else if (!team.requests?.some((r) => r.email === data.userEmail)) {
				throw new HttpsError(
					'failed-precondition',
					'This person has not requested to join this team.',
				);
			} else if (findTeamOf(event, data.userEmail)) {
				throw new HttpsError(
					'failed-precondition',
					'This person is already in a different team for this event.',
				);
			} else if (team.members.length >= event.maxTeamSize) {
				throw new HttpsError('failed-precondition', 'Team is already full.');
			}

			previousMembers = [...team.members];
			team.requests = team.requests.filter((m) => m.email !== data.userEmail);
			team.members.push({
				name: userToName(approvedUser),
				email: data.userEmail,
			});
			touchTeam(team, user.email);
		});

		await sendMail(
			data.userEmail,
			`${event.event} team request approved`,
			`Your request to join ${escapeHtml(joinNames(previousMembers))}'s team for ${escapeHtml(event.event)} has been approved.`,
		);
		await logFunctionCall('sendRequestApproval', user, data);

		return { success: true };
	},
);

export const sendRequestDenial = onCall<RequestDecision, Success>(
	{ region: 'us-west1' },
	async ({ auth, data }) => {
		const { user } = await getAuthUser(auth);
		await getUser(data.userEmail); // 404s if the person doesn't exist

		let members: BasicUser[] = [];
		const event = await updateEvent(data.event, (event) => {
			const team = event.teams.find((t) => t.id === data.teamId);
			if (!team) {
				throw new HttpsError('not-found', 'Team not found.');
			} else if (!isMemberOf(team, user.email) && !isAdmin(auth)) {
				throw new HttpsError(
					'permission-denied',
					'Only members of this team can deny requests.',
				);
			} else if (isMemberOf(team, data.userEmail)) {
				throw new HttpsError(
					'already-exists',
					'Member is already a part of team.',
				);
			}

			members = team.members;
			team.requests = (team.requests ?? []).filter(
				(m) => m.email !== data.userEmail,
			);
			touchTeam(team, user.email);
		});

		await sendMail(
			data.userEmail,
			`${event.event} team request denied`,
			`Your request to join ${escapeHtml(joinNames(members))}'s team for ${escapeHtml(event.event)} has been denied. Please contact them for more information.`,
		);
		await logFunctionCall('sendRequestDenial', user, data);

		return { success: true };
	},
);
