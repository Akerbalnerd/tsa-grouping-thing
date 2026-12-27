<script lang="ts">
	import { resolveName } from '$lib/better-utils';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Textarea } from '$lib/components/ui/textarea';
	import { db } from '$lib/firebase';
	import {
		formatDay,
		formatRange,
		isConditional,
		openSlotTimes,
		whoCanCover,
		type Commitment,
		type Conflict,
	} from '$lib/state-schedule';
	import { memberDirectory, stateSchedule, user } from '$lib/stores';
	import type { EventDoc, StateConflictPlan } from '$lib/types';
	import { deleteField, doc, FieldPath, updateDoc } from 'firebase/firestore';
	import { toast } from 'svelte-sonner';

	let {
		conflict,
		plan,
		commitments,
		events,
	}: {
		conflict: Conflict;
		plan: StateConflictPlan | undefined;
		commitments: Commitment[];
		events: EventDoc[];
	} = $props();

	let me = $derived($user?.email ?? '');
	let handled = $derived(plan?.status === 'resolved');

	/** Entries where picking (or changing) a slot could still fix this. */
	let slotTips = $derived(
		conflict.items
			.filter(
				(c) =>
					c.entry.kind === 'slot' &&
					// A slot that's already picked is only the problem if it clashes.
					(!c.hasSlot || conflict.level === 'definite'),
			)
			.map((c) => ({ c, open: openSlotTimes(c, commitments) })),
	);
	let covers = $derived(
		conflict.items
			.filter((c) => c.team.members.length > 1)
			.map((c) => {
				const { free, maybe } = whoCanCover(c, me, $stateSchedule, events);
				const names = (emails: string[]) =>
					emails
						.map((email) =>
							resolveName(
								c.team.members.find((m) => m.email === email)!,
								$memberDirectory,
							),
						)
						.join(', ');
				return { c, free: names(free), maybe: names(maybe) };
			}),
	);

	let note = $state('');
	let editingNote = $state(false);

	const savePlan = async (next: StateConflictPlan | null) => {
		try {
			await updateDoc(
				doc(db, 'users', me),
				new FieldPath('stateConflicts', conflict.id),
				next ?? deleteField(),
			);
			editingNote = false;
		} catch (error) {
			toast.error(`Couldn't save: ${(error as Error).message}`);
		}
	};
</script>

<Card.Root
	class={handled
		? ''
		: conflict.level === 'definite'
			? 'border-red-500 bg-red-300/20 dark:bg-red-950'
			: 'border-amber-500 bg-amber-300/20 dark:bg-amber-950'}
>
	<Card.Header>
		<Card.Title class="flex flex-wrap items-center gap-2">
			{conflict.level === 'definite'
				? 'Conflict'
				: 'Possible conflict: overlapping sign-ups'}
			<span class="text-sm font-normal">
				{formatDay(conflict.items[0].entry.day, conflict.items[0].date)}
			</span>
			{#if handled}
				<Badge variant="secondary">Resolved</Badge>
			{:else if plan?.status === 'talking'}
				<Badge variant="secondary">Talking to coordinators</Badge>
			{/if}
		</Card.Title>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		<ul class="ml-6 list-disc">
			{#each conflict.items as c (c.id)}
				<li>
					<span class="font-semibold">{c.event.event}</span>
					{c.entry.label}, {formatRange(c)}
					{#if isConditional(c.entry)}(if you make semifinals){/if}
				</li>
			{/each}
		</ul>

		{#if !handled}
			<div class="text-sm">
				<p class="font-semibold">Ways to fix it</p>
				<ul class="ml-6 list-disc [&>li]:mt-1">
					{#each slotTips as { c, open } (c.id)}
						<li>
							{#if open.length}
								{c.event.event}: pick a slot between {open
									.map((r) => formatRange(r))
									.join(' or ')}.
							{:else}
								{c.event.event}: no slot fits around the rest of your schedule.
							{/if}
						</li>
					{/each}
					{#if slotTips.length > 1 && conflict.level === 'possible'}
						<li>Make sure the slots you pick don't overlap each other.</li>
					{/if}
					{#each covers as { c, free, maybe } (c.id)}
						<li>
							{c.event.event}: let a teammate handle it.
							{#if free}Free then: {free}.{/if}
							{#if maybe}Free if their slots work out: {maybe}.{/if}
							{#if !free && !maybe}
								Nobody else on the team is free then.
							{/if}
						</li>
					{/each}
					<li>
						Ask the event coordinators or judges if you can go at another time.
					</li>
				</ul>
			</div>
		{/if}

		{#if editingNote}
			<Textarea
				bind:value={note}
				maxlength={500}
				placeholder="Who you talked to and what they said"
				aria-label="Conflict note"
			/>
			<div class="flex gap-2">
				<Button
					size="sm"
					onclick={() =>
						savePlan({ status: plan?.status ?? 'talking', note: note.trim() })}
				>
					Save note
				</Button>
				<Button size="sm" variant="ghost" onclick={() => (editingNote = false)}>
					Cancel
				</Button>
			</div>
		{:else}
			{#if plan?.note}
				<p class="text-sm break-words whitespace-pre-wrap">{plan.note}</p>
			{/if}
			<div class="flex flex-wrap gap-2">
				{#if !plan}
					<Button
						size="sm"
						variant="outline"
						onclick={() => savePlan({ status: 'talking', note: '' })}
					>
						I'm talking to the coordinators
					</Button>
				{:else}
					<Button
						size="sm"
						variant="outline"
						onclick={() => {
							note = plan?.note ?? '';
							editingNote = true;
						}}
					>
						{plan.note ? 'Edit note' : 'Add note'}
					</Button>
				{/if}
				{#if handled}
					<Button size="sm" variant="outline" onclick={() => savePlan(null)}>
						Not resolved
					</Button>
				{:else}
					<Button
						size="sm"
						variant="outline"
						onclick={() =>
							savePlan({ status: 'resolved', note: plan?.note ?? '' })}
					>
						Mark as resolved
					</Button>
				{/if}
			</div>
		{/if}
	</Card.Content>
</Card.Root>
