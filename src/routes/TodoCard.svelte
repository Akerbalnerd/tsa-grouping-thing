<script lang="ts">
	import { daysUntil, timeUntil } from '$lib/better-utils';
	import * as Alert from '$lib/components/ui/alert';
	import * as Card from '$lib/components/ui/card';
	import { MIN_POINTS } from '$lib/constants';
	import { totalEventPoints } from '$lib/event-points';
	import { probationReasons } from '$lib/probation';
	import { settings, userDoc } from '$lib/stores';
	import type { EventDoc } from '$lib/types';
	import { Button } from '$lib/components/ui/button';
	import { downloadIcs } from '$lib/ics';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import CircleCheck from '@lucide/svelte/icons/circle-check';

	let {
		events,
		pendingRequests,
	}: {
		/** All events (from Firestore). */
		events: EventDoc[];
		/** Number of people waiting for an answer to join your teams. */
		pendingRequests: number;
	} = $props();

	type Todo = { text: string; href?: string };

	let myUpcomingDeadlines = $derived(
		events.filter(
			(e) =>
				$userDoc?.events?.includes(e.event) &&
				e.deadline &&
				daysUntil(e.deadline) > 0,
		),
	);

	let probation = $derived(probationReasons($userDoc, events, $settings));

	let todos = $derived.by(() => {
		if (!$userDoc || events.length === 0) return [];
		const email = $userDoc.email?.toLowerCase();
		const list: Todo[] = [];

		const points = totalEventPoints($userDoc.events, events);
		if (points < MIN_POINTS) {
			list.push({
				text: `Sign up for ${MIN_POINTS - points} more event points.`,
				href: '/events',
			});
		}

		if (pendingRequests) {
			list.push({
				text: `Answer ${pendingRequests} ${pendingRequests === 1 ? 'person' : 'people'} asking to join your team.`,
				href: '#requests',
			});
		}

		for (const event of events
			.filter((e) => $userDoc.events?.includes(e.event))
			.toSorted((a, b) => a.event.localeCompare(b.event))) {
			if (event.locked) continue;
			const team = event.teams.find((t) =>
				t.members.some((m) => m.email.toLowerCase() === email),
			);
			if (!team) {
				list.push({ text: `Join or create a team for ${event.event}.` });
			} else if (team.members.length < event.minTeamSize) {
				const missing = event.minTeamSize - team.members.length;
				list.push({
					text: `Your ${event.event} team needs ${missing} more ${missing === 1 ? 'member' : 'members'}.`,
				});
			}
			if (
				event.deadline &&
				daysUntil(event.deadline) > 0 &&
				daysUntil(event.deadline) <= 7
			) {
				list.push({
					text: `${event.event} deadline is ${timeUntil(event.deadline)}.`,
				});
			}
		}

		return list;
	});
</script>

{#if probation.length}
	<Alert.Root variant="destructive" class="mb-4">
		<Alert.Title class="text-2xl font-bold">You're on probation</Alert.Title>
		<Alert.Description>
			<ul class="my-2 ml-6 list-disc [&>li]:mt-1">
				{#each probation as reason (reason)}
					<li>{reason}</li>
				{/each}
			</ul>
			{#if $settings?.probationBlocksTeams}
				<p>You can't create or join teams until this is fixed.</p>
			{/if}
			<p>Talk to a JHS TSA board member if you think this is a mistake.</p>
		</Alert.Description>
	</Alert.Root>
{/if}

{#if $userDoc && events.length > 0}
	<Card.Root class="mb-4 w-full">
		<Card.Header>
			<Card.Title>What do I still need to do?</Card.Title>
		</Card.Header>
		<Card.Content>
			{#if todos.length}
				<ul class="ml-6 list-disc [&>li]:mt-1">
					{#each todos as todo (todo.text)}
						<li>
							{#if todo.href}
								<a href={todo.href} class="underline underline-offset-4"
									>{todo.text}</a
								>
							{:else}
								{todo.text}
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="flex items-center gap-2">
					<CircleCheck class="size-5 text-green-600" /> You're all set for now.
				</p>
			{/if}
			{#if myUpcomingDeadlines.length > 0}
				<Button
					variant="outline"
					size="sm"
					class="mt-3"
					onclick={() => downloadIcs(myUpcomingDeadlines)}
				>
					<CalendarPlus /> Add my {myUpcomingDeadlines.length === 1
						? 'deadline'
						: `${myUpcomingDeadlines.length} deadlines`} to my calendar
				</Button>
			{/if}
		</Card.Content>
	</Card.Root>
{/if}
