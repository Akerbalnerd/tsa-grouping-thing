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
	/** The time this team picked, by state schedule entry key. */
	stateSlots?: Record<string, { start: number; end: number }>;
	/** Emails of members whose teammates are covering an entry for them. */
	stateCovered?: Record<string, string[]>;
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
	/** What this member is doing about state schedule conflicts, by conflict id. */
	stateConflicts?: Record<string, StateConflictPlan>;
}

/** `talking`: asking the event coordinators or judges. */
export interface StateConflictPlan {
	status: 'talking' | 'resolved';
	note: string;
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

export type ScheduleDay = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

/**
 * - `fixed`: be there the whole time
 * - `slot`: the team signs up for one time slot within it
 * - `window`: drop in any time (check-ins, tests)
 * - `info`: nothing to attend (online postings and deadlines)
 */
export type ScheduleEntryKind = 'fixed' | 'slot' | 'window' | 'info';

export interface ScheduleEntry {
	/** Unique within its event, e.g. "SemiFinal Fri". */
	key: string;
	label: string;
	day: ScheduleDay;
	/** Minutes after midnight, Pacific time. */
	start: number;
	end: number;
	room: string;
	kind: ScheduleEntryKind;
}

export interface ScheduleEvent {
	/** The event's name in Washington TSA's schedule. */
	name: string;
	/** The matching event on this site, or '' if there isn't one. */
	siteEvent: string;
	entries: ScheduleEntry[];
}

/** `state_schedule/current`, which members see. */
export interface StateScheduleDoc {
	/** First day of the conference, e.g. "2027-04-07". */
	startDate: string;
	events: ScheduleEvent[];
	/** What the last approved PDF said, before any admin edits. */
	imported?: ScheduleEvent[];
	sourceUrl?: string;
	updatedAt: Timestamp;
	updatedBy: string;
}

/** `state_schedule_admin/draft`, waiting for an admin to approve it. */
export interface StateScheduleDraft {
	startDate: string;
	events: ScheduleEvent[];
	imported: ScheduleEvent[];
	sourceUrl: string;
	warnings: string[];
	foundAt: Timestamp;
}

/** `state_schedule_admin/status` */
export interface StateScheduleStatus {
	/** Overrides which page or PDF to check. */
	sourceUrl?: string;
	lastCheckedAt?: Timestamp;
	/** Empty when the last check worked. */
	lastError?: string;
	lastHash?: string;
}
