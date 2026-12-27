<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { db } from '$lib/firebase';
	import {
		findConflicts,
		formatDay,
		isOnTeam,
		memberCommitments,
	} from '$lib/state-schedule';
	import { stateSchedule, user, userDoc } from '$lib/stores';
	import type { EventDoc } from '$lib/types';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import { collectionStore } from 'sveltefire';
	import StateEntry from '../StateEntry.svelte';
	import CalendarMenu from './CalendarMenu.svelte';
	import ConflictCard from './ConflictCard.svelte';

	const events = collectionStore<EventDoc>(db, 'events');

	let me = $derived($user?.email ?? '');
	let commitments = $derived(memberCommitments($stateSchedule, $events, me));
	let conflicts = $derived(findConflicts(commitments));
	let conflictsByState = $derived(
		conflicts.toSorted(
			(a, b) => Number(isResolved(a.id)) - Number(isResolved(b.id)),
		),
	);
	let openConflicts = $derived(conflicts.filter((c) => !isResolved(c.id)));
	/** Ids of everything in an unresolved conflict, to highlight below. */
	let highlighted = $derived(
		new Map(
			// Definite conflicts come first, so go backwards to let them win.
			openConflicts
				.toReversed()
				.flatMap((c) => c.items.map((item) => [item.id, c.level] as const)),
		),
	);
	let days = $derived(
		[...new Set(commitments.map((c) => c.entry.day))].map((day) => ({
			day,
			items: commitments.filter((c) => c.entry.day === day),
		})),
	);
	let notScheduled = $derived(
		$events
			.filter(
				(e) =>
					!e.event.startsWith('*') &&
					e.teams.some((t) => isOnTeam(t, me)) &&
					!commitments.some((c) => c.event.event === e.event),
			)
			.map((e) => e.event),
	);

	const isResolved = (id: string) =>
		$userDoc?.stateConflicts?.[id]?.status === 'resolved';
</script>

<svelte:head>
	<title>State Schedule — JHS TSA Teaming</title>
</svelte:head>

<div class="container pt-8 pb-8">
	<h1
		class="mb-6 scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl"
	>
		State Schedule
	</h1>

	{#if $stateSchedule === undefined}
		<Skeleton class="h-40 w-full" />
	{:else if $stateSchedule === null}
		<p>
			The state conference schedule isn't ready yet. Your times will show up
			here once a board member publishes it.
		</p>
	{:else if commitments.length === 0}
		<p>
			None of your teams have times on the state conference schedule. Times show
			up here for events where you're on a team.
		</p>
	{:else}
		<div class="mb-6 flex flex-col items-start gap-4">
			<p>
				Based on your current teams and
				{#if $stateSchedule.sourceUrl}
					<a
						href={$stateSchedule.sourceUrl}
						target="_blank"
						rel="noreferrer"
						class="underline underline-offset-4"
						>Washington TSA's event schedule</a
					>,
				{:else}
					Washington TSA's event schedule,
				{/if}
				last updated here {$stateSchedule.updatedAt
					.toDate()
					.toLocaleDateString()}. Times can still change.
			</p>
			<CalendarMenu {commitments} />
		</div>

		<h2 class="mb-3 text-2xl font-semibold">Conflicts</h2>
		{#if openConflicts.length === 0}
			<p class="mb-4 flex items-center gap-2">
				<CircleCheck class="size-5 text-green-600" />
				{conflicts.length > 0 ? 'Every conflict is resolved.' : 'No conflicts.'}
			</p>
		{/if}
		<div class="mb-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
			{#each conflictsByState as conflict (conflict.id)}
				<ConflictCard
					{conflict}
					plan={$userDoc?.stateConflicts?.[conflict.id]}
					{commitments}
					events={$events}
				/>
			{/each}
		</div>

		<h2 class="mb-3 text-2xl font-semibold">My schedule</h2>
		<div class="flex flex-col gap-4">
			{#each days as { day, items } (day)}
				<Card.Root>
					<Card.Header>
						<Card.Title>{formatDay(day, items[0].date)}</Card.Title>
					</Card.Header>
					<Card.Content>
						<ul class="flex flex-col gap-4">
							{#each items as commitment (commitment.id)}
								{@const level = highlighted.get(commitment.id)}
								<li
									class={[
										'border-l-4 pl-3',
										level === 'definite'
											? 'border-red-500'
											: level === 'possible'
												? 'border-amber-500'
												: 'border-transparent',
									]}
								>
									<StateEntry {commitment} showEvent />
								</li>
							{/each}
						</ul>
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
		{#if notScheduled.length}
			<p class="text-muted-foreground mt-4 text-sm">
				Not on the state schedule: {notScheduled.join(', ')}.
			</p>
		{/if}
	{/if}
</div>
