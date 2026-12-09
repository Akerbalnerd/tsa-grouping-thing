import type { Timestamp } from 'firebase/firestore';
import type { CTE_CLASSES, CTE_CLASS_STATUSES } from './constants';
import { tShirtMap } from './t-shirt';

export interface EventDoc {
	teams: Team[];
	id: number;
	event: string;
	points: number;
	minTeamSize: number;
	maxTeamSize: number;
	perChapter: number;
	description?: string;
	deadline?: string;
	/** Lock team creation automatically once `deadline` passes. */
	lockTeamCreationAtDeadline?: boolean;
	eventLead?: string;
	locked?: boolean;
	onlineSubmissions?: boolean;
	/**
	 * locks team creation when full
	 */
	teamCreationLocked?: boolean;
	results?: Result[];
	submissionDescription?: string;
	allowGenderMixing?: boolean;
	showToEveryone?: boolean;
	hideInSignup?: boolean;
	/**
	 * Locks ALL team creation
	 */
	teamCreationActuallyLocked?: boolean;
	lastUpdatedBy?: string;
	eventStatusCheckInEnabled?: boolean;
}

export interface Result {
	members: BasicUser[];
	/** @deprecated */
	rubricPaths: string[];
	id: ReturnType<typeof crypto.randomUUID>;
	note?: string;
}

export interface Team {
	teamNumber: number;
	teamCaptain?: string;
	members: BasicUser[];
	locked?: boolean;
	lastUpdatedBy?: string;
	lastUpdatedTime?: Timestamp;
	requests?: BasicUser[];
	id: ReturnType<typeof crypto.randomUUID>;
	cardboardBoatOnlyPeopleInBoat?: BasicUser[];
	teamName?: string;
	/** Free-form notes for the team, e.g. a Discord link or meeting time. */
	notes?: string;
	checkInComplete?: boolean;
	preparationLevel?: string;
	preparationLevelDescription?: string;
	checkInSubmittedTime?: Timestamp;
	checkInSubmittedBy?: BasicUser;
	random?: boolean;
}

export interface BasicUser {
	/** @deprecated search for the user to ensure an updated name */
	name: string;
	email: string;
}

export interface UserDoc {
	email: string;
	name: string;
	events: string[];
	admin?: boolean;
	nationalId?: number;
	washingtonId?: number;
	tShirtSize?: typeof tShirtMap extends Map<infer K, unknown> ? K : never;
	grade?: number;
	firstName?: string;
	preferredFirstName?: string;
	random?: boolean;
	lastName?: string;
	gender?: string;
	demographic?: string;
	completedIntakeForm?: boolean;
	studentId?: number;
	foundBy?: string;
	cteClassStatus?: (typeof CTE_CLASS_STATUSES)[number];
	cteClass?: (typeof CTE_CLASSES)[number];
	locked?: boolean;
	eventsLocked?: boolean;
	lockRooming?: boolean;
	lastUpdatedBy?: string;
	participantID?: string;
	/** Set by admins once the member's TSA dues are paid. */
	duesPaid?: boolean;
	/** Events this member wants a team for (shown to others). */
	lookingForTeam?: string[];
}

export interface SettingsDoc {
	enableOnlineSubmissions: boolean;
	alert: string;
	openAIAPIKey: string;
	lockAccounts: boolean;
	chapterId: string;
	/** When on, members without `duesPaid` are on probation. */
	trackDues?: boolean;
	/** When on, members on probation can't create or join teams. */
	probationBlocksTeams?: boolean;
}

export interface EventData extends EventDoc {
	members: BasicUser[];
}

/** One member in the slim `directory/members` doc (see functions/src/directory.ts). */
export interface DirectoryMember {
	email: string;
	name: string;
	events: string[];
	gender?: string;
	lockRooming?: boolean;
	/** Events this member wants a team for. */
	lookingForTeam?: string[];
}

/** One anonymous member in `stats/members` (see functions/src/directory.ts). */
export interface StatsMember {
	events: string[];
	completedIntakeForm: boolean;
	grade?: number;
	gender?: string;
	demographic?: string;
	tShirtSize?: string;
	foundBy?: string;
	/** First letter only. */
	firstName?: string;
	/** First letter only. */
	lastName?: string;
}
