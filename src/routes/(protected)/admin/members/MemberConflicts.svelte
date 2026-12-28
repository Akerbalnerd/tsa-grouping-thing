<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import {
		formatDay,
		formatRange,
		isConditional,
		type Conflict,
	} from '$lib/state-schedule';
	import { eventsCollection, stateSchedule } from '$lib/stores';
	import type { UserDoc } from '$lib/types';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import { eventsWithoutTeam, openConflicts } from './sort';

	let { user, conflicts }: { user: UserDoc; conflicts: Conflict[] } = $props();

	let open = $derived(openConflicts(user, conflicts));
	let definite = $derived(open.filter((c) => c.level === 'definite').length);
	let possible = $derived(open.length - definite);
	let noTeam = $derived(eventsWithoutTeam(user, $eventsCollection));

	let summary = $derived.by(() => {
		if (!$stateSchedule) return 'no schedule yet';
		if (open.length > 0) {
			return [definite && `${definite}`, possible && `${possible} possible`]
				.filter(Boolean)
				.join(', ');
		}
		return conflicts.length > 0 ? 'all resolved' : 'none';
	});

	/** When both things in a pair are happening. */
	const sharedTime = ({ items }: Conflict) =>
		formatRange({
			start: Math.max(...items.map((c) => c.start)),
			end: Math.min(...items.map((c) => c.end)),
		});
</script>

<Collapsible.Root class="w-full">
	<Collapsible.Trigger>
		{#snippet child({ props })}
			<Button
				variant="ghost"
				size="sm"
				class={[
					'flex w-full items-center p-2',
					definite > 0
						? 'text-red-500'
						: possible > 0
							? 'text-amber-600 dark:text-amber-400'
							: '',
				]}
				{...props}
			>
				State conflicts ({summary})
				<div class="flex-1"></div>
				<ChevronsUpDown class="h-4 w-4" />
			</Button>
		{/snippet}
	</Collapsible.Trigger>
	<Collapsible.Content class="flex flex-col gap-3 px-2 pt-2 text-sm">
		{#if !$stateSchedule}
			<p>
				Conflicts show up here once the
				<a href="/admin/schedule" class="underline">state schedule</a> is published.
			</p>
		{:else}
			{#each conflicts as conflict (conflict.id)}
				{@const plan = user.stateConflicts?.[conflict.id]}
				<div
					class={[
						'border-l-4 pl-3',
						plan?.status === 'resolved'
							? 'opacity-70'
							: conflict.level === 'definite'
								? 'border-red-500'
								: 'border-amber-500',
					]}
				>
					<p class="font-semibold">
						{formatDay(
							conflict.items[0].entry.day,
							conflict.items[0].date,
						)}{#if conflict.items.length === 2}, {sharedTime(conflict)}{/if}
					</p>
					{#if conflict.level === 'possible'}
						<p class="text-muted-foreground">
							Possible: depends on which slots they pick
						</p>
					{/if}
					<ul class="ml-4 list-disc">
						{#each conflict.items as c (c.id)}
							<li>
								{c.event.event}: {c.entry.label}, {formatRange(c)}
								{#if isConditional(c.entry)}(if they make semifinals){/if}
							</li>
						{/each}
					</ul>
					{#if plan}
						<Badge variant="secondary" class="mt-1">
							{plan.status === 'resolved'
								? 'Resolved'
								: 'Talking to coordinators'}
						</Badge>
						{#if plan.note}
							<p class="mt-1 break-words whitespace-pre-wrap">{plan.note}</p>
						{/if}
					{/if}
				</div>
			{:else}
				<p>None of their teams' times overlap.</p>
			{/each}
			{#if noTeam.length > 0}
				<p class="text-muted-foreground">
					Not checked, because they have no team yet: {noTeam.join(', ')}
				</p>
			{/if}
		{/if}
	</Collapsible.Content>
</Collapsible.Root>
