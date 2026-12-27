<script lang="ts">
	import { disableOnClick } from '$lib/better-utils';
	import * as Alert from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { fancyConfirm } from '$lib/FancyConfirm.svelte';
	import { auth, db } from '$lib/firebase';
	import { eventsCollection } from '$lib/stores';
	import type {
		ScheduleEvent,
		StateScheduleDoc,
		StateScheduleDraft,
	} from '$lib/types';
	import { deleteDoc, doc, Timestamp, writeBatch } from 'firebase/firestore';
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { describeChanges, versionOf } from './changes';
	import ScheduleEventEditor from './ScheduleEventEditor.svelte';

	let {
		source,
		draft,
		published,
		ondirty,
		onreload,
	}: {
		/** What this editor started from; remount to start from something else. */
		source: StateScheduleDraft | StateScheduleDoc | null;
		draft: StateScheduleDraft | null;
		published: StateScheduleDoc | null;
		ondirty: (dirty: boolean) => void;
		onreload: () => void;
	} = $props();

	const currentRef = doc(db, 'state_schedule/current');
	const draftRef = doc(db, 'state_schedule_admin/draft');

	const start = untrack(() => source);
	let events = $state<ScheduleEvent[]>(structuredClone(start?.events ?? []));
	let startDate = $state(start?.startDate ?? '');
	const original = JSON.stringify([
		start?.startDate ?? '',
		start?.events ?? [],
	]);
	let hasEdits = $derived(JSON.stringify([startDate, events]) !== original);
	$effect(() => ondirty(hasEdits));
	let isStale = $derived(versionOf(draft ?? published) !== versionOf(start));

	let changes = $derived(
		draft ? describeChanges(published?.events ?? [], events) : [],
	);
	let siteEvents = $derived(
		$eventsCollection
			.map((e) => e.event)
			.filter((e) => !e.startsWith('*'))
			.toSorted((a, b) => a.localeCompare(b)),
	);
	let unmatched = $derived(events.filter((e) => !e.siteEvent).length);
	let missing = $derived(
		$eventsCollection
			.filter(
				(e) =>
					!e.event.startsWith('*') &&
					e.teams.length > 0 &&
					!events.some((s) => s.siteEvent === e.event),
			)
			.map((e) => e.event)
			.toSorted((a, b) => a.localeCompare(b)),
	);

	let query = $state('');
	let onlyUnmatched = $state(false);
	let newName = $state('');
	let shown = $derived(
		events.map(
			(e) =>
				(!onlyUnmatched || !e.siteEvent) &&
				`${e.name} ${e.siteEvent}`.toLowerCase().includes(query.toLowerCase()),
		),
	);

	const publish = async () => {
		if (!startDate) {
			toast.error('Enter the first day of the conference.');
			return;
		}
		const wrong = events.find((e) => e.entries.some((t) => t.end < t.start));
		if (wrong) {
			toast.error(`${wrong.name} has a time that ends before it starts.`);
			return;
		}
		const imported = draft?.imported ?? published?.imported;
		const url = draft?.sourceUrl ?? published?.sourceUrl;
		const batch = writeBatch(db);
		batch.set(currentRef, {
			startDate,
			events: $state.snapshot(events),
			...(imported ? { imported } : {}),
			...(url ? { sourceUrl: url } : {}),
			updatedAt: Timestamp.now(),
			updatedBy: auth.currentUser?.email ?? '',
		} satisfies StateScheduleDoc);
		batch.delete(draftRef);
		try {
			await batch.commit();
			toast.success('Published. Members can see it now.');
		} catch (error) {
			toast.error(`Couldn't publish: ${(error as Error).message}`);
		}
	};
</script>

{#if draft}
	<Alert.Root>
		<Alert.Title class="text-lg">
			{published
				? 'New version to review'
				: 'Review this schedule, then publish it'}
		</Alert.Title>
		<Alert.Description>
			<p>
				Read from <a
					href={draft.sourceUrl}
					target="_blank"
					rel="noreferrer"
					class="underline underline-offset-4">this PDF</a
				>
				on {draft.foundAt.toDate().toLocaleString()}. Members can't see it yet.
			</p>
			{#if draft.warnings.length}
				<p class="mt-2 font-semibold">Check these</p>
				<ul class="ml-6 list-disc">
					{#each draft.warnings as warning}
						<li>{warning}</li>
					{/each}
				</ul>
			{/if}
			{#if published}
				<p class="mt-2 font-semibold">What changes for members</p>
				<ul class="ml-6 list-disc">
					{#each changes as { name, lines } (name)}
						<li>{name}: {lines.join('; ')}</li>
					{:else}
						<li>No times change.</li>
					{/each}
				</ul>
			{/if}
		</Alert.Description>
	</Alert.Root>
{/if}

{#if isStale}
	<Alert.Root variant="destructive">
		<Alert.Title>The schedule changed while you were editing</Alert.Title>
		<Alert.Description>
			<p>Loading the new version discards your unpublished edits.</p>
			<Button size="sm" variant="outline" onclick={onreload}>
				Load new version
			</Button>
		</Alert.Description>
	</Alert.Root>
{/if}

<Card.Root>
	<Card.Header>
		<Card.Title>Event times</Card.Title>
		<Card.Description>
			The PDF doesn't say which times use sign-up slots. Prelims, semifinals and
			final judging start out as slots, so check each event and fix any that are
			wrong. Slots show as possible conflicts until a team enters its time.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		<label class="text-sm">
			First day of the conference
			<Input type="date" class="w-44" bind:value={startDate} />
		</label>
		{#if unmatched}
			<p class="text-sm text-amber-700 dark:text-amber-400">
				{unmatched} of {events.length} events aren't matched to one of ours, so members
				won't see their times. That's fine for events we don't compete in.
			</p>
		{/if}
		{#if missing.length > 0 && events.length > 0}
			<p class="text-sm text-amber-700 dark:text-amber-400">
				We have teams for these, but no times are matched to them: {missing.join(
					', ',
				)}.
			</p>
		{/if}
		<div class="flex flex-wrap items-center gap-4">
			<Input
				type="search"
				class="max-w-xs"
				placeholder="Search events"
				bind:value={query}
			/>
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={onlyUnmatched} />
				Only unmatched
			</label>
		</div>
		{#each events as event, i (event.name)}
			{#if shown[i]}
				<ScheduleEventEditor
					bind:event={events[i]}
					{siteEvents}
					onremove={() => events.splice(i, 1)}
				/>
			{/if}
		{:else}
			<p class="text-sm">
				No times yet. Click "Check now" above, or add events yourself.
			</p>
		{/each}
		<form
			class="flex gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				const name = newName.trim();
				if (!name) return;
				if (events.some((e) => e.name === name)) {
					toast.error(`${name} is already on the schedule.`);
					return;
				}
				events.push({
					name,
					siteEvent: siteEvents.includes(name) ? name : '',
					entries: [],
				});
				newName = '';
			}}
		>
			<Input class="max-w-xs" placeholder="Event name" bind:value={newName} />
			<Button type="submit" variant="outline">Add event</Button>
		</form>
	</Card.Content>
</Card.Root>

<div
	class="bg-card sticky bottom-3 flex flex-wrap items-center gap-2 rounded-xl border p-3 shadow-sm"
>
	<Button
		disabled={(!hasEdits && !draft) || events.length === 0}
		{@attach disableOnClick(publish)}>Publish to members</Button
	>
	{#if hasEdits}
		<Button variant="outline" onclick={onreload}>Undo my edits</Button>
	{/if}
	{#if draft}
		<Button
			variant="outline"
			onclick={async () => {
				if (
					await fancyConfirm(
						'Discard this version?',
						'Members keep seeing what they see now. "Check now" brings it back.',
					)
				) {
					await deleteDoc(draftRef);
				}
			}}>Discard new version</Button
		>
	{/if}
	{#if published}
		<Button
			variant="ghost"
			onclick={async () => {
				if (
					await fancyConfirm(
						'Take down the state schedule?',
						'Members will no longer see any times. This deletes the published schedule and any edits made here.',
					)
				) {
					await deleteDoc(currentRef);
				}
			}}>Take down</Button
		>
	{/if}
	{#if hasEdits}
		<span class="text-muted-foreground text-sm"
			>You have unpublished edits.</span
		>
	{/if}
</div>
