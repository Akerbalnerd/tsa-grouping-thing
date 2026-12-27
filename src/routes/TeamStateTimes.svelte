<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import { byTime, teamCommitments } from '$lib/state-schedule';
	import { stateSchedule, user } from '$lib/stores';
	import type { EventDoc, Team } from '$lib/types';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import StateEntry from './StateEntry.svelte';

	let { event, team }: { event: EventDoc; team: Team } = $props();

	let commitments = $derived(
		teamCommitments($stateSchedule, event, team, $user?.email ?? '').toSorted(
			byTime,
		),
	);
</script>

{#if commitments.length}
	<Collapsible.Root class="mb-4">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button
					variant="ghost"
					size="sm"
					class="flex w-full items-center p-2"
					{...props}
				>
					State conference times
					<div class="flex-1"></div>
					<ChevronsUpDown />
				</Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="px-2">
			<ul class="flex flex-col gap-3 py-2">
				{#each commitments as commitment (commitment.id)}
					<li><StateEntry {commitment} showDay /></li>
				{/each}
			</ul>
			<a href="/schedule" class="text-sm underline underline-offset-4">
				See your full schedule and conflicts
			</a>
		</Collapsible.Content>
	</Collapsible.Root>
{/if}
