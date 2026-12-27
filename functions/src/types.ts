import { Timestamp } from 'firebase-admin/firestore';

export interface EventDoc {
	teams: Team[];
	id: number;
	event: string;
	minTeamSize: number;
	maxTeamSize: number;
	perChapter: number;
	points?: number;
	deadline?: string;
	/** Lock team creation automatically once `deadline` passes. */
	lockTeamCreationAtDeadline?: boolean;
	description?: string;
	locked?: boolean;
	onlineSubmissions?: boolean;
	teamCreationLocked?: boolean;
	results?: Result[];
	submissionDescription?: string;
	allowGenderMixing?: boolean;
	showToEveryone?: boolean;
	hideInSignup?: boolean;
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
	tShirtSize?: string;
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
	cteClassStatus?: string;
	cteClass?: string;
	locked?: boolean;
	eventsLocked?: boolean;
	lockRooming?: boolean;
	duesPaid?: boolean;
	lookingForTeam?: string[];
}

export interface SettingsDoc {
	chapterId?: string;
	trackDues?: boolean;
	probationBlocksTeams?: boolean;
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
