<script lang="ts">
	import { disableOnClick } from '$lib/better-utils';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { db } from '$lib/firebase';
	import { checkStateScheduleNow } from '$lib/functions';
	import { stateSchedule } from '$lib/stores';
	import type {
		StateScheduleDoc,
		StateScheduleDraft,
		StateScheduleStatus,
	} from '$lib/types';
	import { doc, setDoc } from 'firebase/firestore';
	import { untrack } from 'svelte';
	import type { Readable } from 'svelte/store';
	import { toast } from 'svelte-sonner';
	import { docStore } from 'sveltefire';
	import { versionOf } from './changes';
	import ScheduleEditor from './ScheduleEditor.svelte';

	const statusRef = doc(db, 'state_schedule_admin/status');

	const draft = docStore<StateScheduleDraft>(
		db,
		'state_schedule_admin/draft',
	) as Readable<StateScheduleDraft | null | undefined>;
	const status = docStore<StateScheduleStatus>(
		db,
		'state_schedule_admin/status',
	) as Readable<StateScheduleStatus | null | undefined>;

	/** The draft if one is waiting, else what's published. */
	let latest = $derived(
		$draft === undefined || $stateSchedule === undefined
			? undefined
			: ($draft ?? $stateSchedule),
	);
	// What the editor is working on. New data replaces it only if nothing has
	// been edited; otherwise the editor offers to load the new version.
	let editing = $state.raw<
		StateScheduleDraft | StateScheduleDoc | null | undefined
	>();
	let dirty = $state(false);
	$effect(() => {
		const next = latest;
		if (next === undefined) return;
		untrack(() => {
			const isNew =
				editing === undefined || versionOf(next) !== versionOf(editing);
			if (isNew && !dirty) editing = next;
		});
	});

	let sourceUrl = $state<string | null>(null);

	const checkNow = async () => {
		try {
			const { data } = await checkStateScheduleNow({});
			toast.success(
				data.result === 'new-draft'
					? 'Found a schedule to review.'
					: 'No changes since the published schedule.',
			);
		} catch (error) {
			toast.error((error as Error).message);
		}
	};
</script>

<svelte:head>
	<title>Admin State Schedule — JHS TSA Teaming</title>
</svelte:head>

<div class="container flex flex-col gap-4 pt-8 pb-8">
	<h1 class="scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl">
		State Schedule
	</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Washington TSA's schedule</Card.Title>
			<Card.Description>
				The site checks for a new schedule every morning. Members only see
				changes after you publish them here.
			</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col items-start gap-3">
			<p class="text-sm">
				{#if $status?.lastCheckedAt}
					Last checked {$status.lastCheckedAt.toDate().toLocaleString()}.
				{:else}
					Not checked yet.
				{/if}
				{#if $status?.lastError}
					<span class="text-red-600 dark:text-red-400">
						It didn't work: {$status.lastError}
					</span>
				{/if}
			</p>
			<div class="flex flex-wrap gap-2">
				<Button {@attach disableOnClick(checkNow)}>Check now</Button>
				<Button
					variant="outline"
					onclick={() =>
						(sourceUrl =
							sourceUrl === null ? ($status?.sourceUrl ?? '') : null)}
				>
					Change where it checks
				</Button>
			</div>
			{#if sourceUrl !== null}
				<label class="w-full max-w-2xl text-sm">
					Conference page or schedule PDF on washingtontsa.org. Leave empty for
					this school year's conference page.
					<Input
						type="url"
						bind:value={sourceUrl}
						placeholder="https://www.washingtontsa.org/..."
					/>
				</label>
				<Button
					size="sm"
					{@attach disableOnClick(async () => {
						try {
							await setDoc(
								statusRef,
								{ sourceUrl: sourceUrl?.trim() ?? '' },
								{ merge: true },
							);
							sourceUrl = null;
						} catch (error) {
							toast.error(`Couldn't save: ${(error as Error).message}`);
						}
					})}>Save</Button
				>
			{/if}
		</Card.Content>
	</Card.Root>

	{#if editing !== undefined}
		{#key editing}
			<ScheduleEditor
				source={editing}
				draft={$draft ?? null}
				published={$stateSchedule ?? null}
				ondirty={(value) => (dirty = value)}
				onreload={() => (editing = latest)}
			/>
		{/key}
	{/if}
</div>
