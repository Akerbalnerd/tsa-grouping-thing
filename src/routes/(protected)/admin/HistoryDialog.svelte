<script lang="ts">
	import { resolveName } from '$lib/better-utils';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { fancyConfirm } from '$lib/FancyConfirm.svelte';
	import { db } from '$lib/firebase';
	import { restoreTeams } from '$lib/functions';
	import { allUsersCollection } from '$lib/stores';
	import type { EventDoc } from '$lib/types';
	import History from '@lucide/svelte/icons/history';
	import {
		collection,
		getDocs,
		limit,
		orderBy,
		query,
		type Timestamp,
	} from 'firebase/firestore';
	import { toast } from 'svelte-sonner';

	let { event }: { event: EventDoc } = $props();

	type Entry = {
		id: string;
		changedAt: Timestamp;
		changedBy: string;
		summary: string[];
	};

	let open = $state(false);
	let entries = $state<Entry[] | null>(null);

	const load = async () => {
		entries = null;
		const snap = await getDocs(
			query(
				collection(db, 'events', event.event, 'history'),
				orderBy('changedAt', 'desc'),
				limit(25),
			),
		);
		entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Entry);
	};

	const restore = async (entry: Entry) => {
		if (
			!(await fancyConfirm(
				'Undo this change?',
				`${event.event}'s teams will go back to how they were before ${entry.changedAt.toDate().toLocaleString()}. Any changes made after that are undone too (this restore can itself be undone).`,
			))
		) {
			return;
		}
		try {
			await restoreTeams({ event: event.event, historyId: entry.id });
			toast.success('Teams restored.');
			await load();
		} catch (error) {
			toast.error(`Couldn't restore: ${(error as Error).message}`);
		}
	};
</script>

<Dialog.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (isOpen) load();
	}}
>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button variant="outline" size="sm" {...props}><History /> History</Button
			>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content class="max-h-[80vh] overflow-y-auto">
		<Dialog.Title>{event.event}: team history</Dialog.Title>
		<Dialog.Description>
			Recent changes to this event's teams, newest first.
		</Dialog.Description>
		{#if entries === null}
			<p>Loading…</p>
		{:else if entries.length === 0}
			<p>No changes recorded yet.</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each entries as entry (entry.id)}
					<li class="rounded-md border p-2">
						<div class="flex items-center justify-between gap-2">
							<span class="text-sm font-semibold">
								{entry.changedAt.toDate().toLocaleString()} by {resolveName(
									{ email: entry.changedBy, name: entry.changedBy },
									$allUsersCollection,
								)}
							</span>
							<Button size="sm" variant="ghost" onclick={() => restore(entry)}>
								Undo
							</Button>
						</div>
						<ul class="ml-5 list-disc text-sm">
							{#each entry.summary as line, i (i)}
								<li>{line}</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		{/if}
	</Dialog.Content>
</Dialog.Root>
