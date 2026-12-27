<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { setStateCovered, setStateSlot } from '$lib/functions';
	import {
		formatRange,
		fromTimeInput,
		isConditional,
		KIND_LABELS,
		toTimeInput,
		type Commitment,
	} from '$lib/state-schedule';
	import { toast } from 'svelte-sonner';

	let {
		commitment: c,
		showEvent = false,
		showDay = false,
	}: {
		commitment: Commitment;
		showEvent?: boolean;
		showDay?: boolean;
	} = $props();

	let editing = $state(false);
	let saving = $state(false);
	let start = $state('');
	let end = $state('');

	let target = $derived({
		event: c.event.event,
		teamId: c.team.id,
		key: c.entry.key,
	});
	let outsideWindow = $derived(
		c.hasSlot && (c.start < c.entry.start || c.end > c.entry.end),
	);

	const openEditor = () => {
		start = toTimeInput(c.start);
		end = toTimeInput(c.hasSlot ? c.end : Math.min(c.start + 15, 24 * 60 - 1));
		editing = true;
	};

	const run = async (action: () => Promise<unknown>) => {
		saving = true;
		try {
			await action();
			editing = false;
		} catch (error) {
			toast.error(`Couldn't save: ${(error as Error).message}`);
		} finally {
			saving = false;
		}
	};

	const save = () => {
		if (!start || !end || fromTimeInput(end) <= fromTimeInput(start)) {
			toast.error('Enter a start time and a later end time.');
			return;
		}
		return run(() =>
			setStateSlot({
				...target,
				slot: { start: fromTimeInput(start), end: fromTimeInput(end) },
			}),
		);
	};
</script>

<div class={['flex flex-col gap-1', c.covered && 'opacity-60']}>
	<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
		<span class="font-semibold">
			{#if showDay}{c.entry.day}{/if}
			{formatRange(c)}
		</span>
		<span>
			{#if showEvent}{c.event.event}:{/if}
			{c.entry.label}
		</span>
		{#if c.hasSlot}
			<Badge>Your time</Badge>
		{:else if c.entry.kind === 'slot' && !c.covered}
			<Badge variant="outline">Time not picked</Badge>
		{/if}
		{#if c.covered}
			<Badge variant="secondary">Teammates are covering</Badge>
		{/if}
		{#if isConditional(c.entry)}
			<Badge variant="secondary">If you make semifinals</Badge>
		{/if}
	</div>
	<p class="text-muted-foreground text-sm">
		{c.entry.room || 'No room listed'} · {c.hasSlot
			? `Listed time: ${formatRange(c.entry)}`
			: KIND_LABELS[c.entry.kind]}
	</p>
	{#if outsideWindow}
		<p class="text-sm text-amber-700 dark:text-amber-400">
			Your time is outside the listed time. Check that it's still right.
		</p>
	{/if}

	{#if editing}
		<form
			class="flex flex-wrap items-end gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<label class="text-sm">
				Start
				<Input type="time" class="w-32" bind:value={start} required />
			</label>
			<label class="text-sm">
				End
				<Input type="time" class="w-32" bind:value={end} required />
			</label>
			<Button size="sm" type="submit" disabled={saving}>
				{saving ? 'Saving…' : 'Save time'}
			</Button>
			<Button size="sm" variant="ghost" onclick={() => (editing = false)}>
				Cancel
			</Button>
		</form>
		<p class="text-muted-foreground text-xs">
			This is saved for your whole team.
		</p>
	{:else if c.entry.kind !== 'info'}
		<div class="flex flex-wrap gap-x-4">
			{#if !c.covered}
				<Button size="sm" variant="link" class="h-7 px-0" onclick={openEditor}>
					{c.hasSlot ? 'Change time' : 'Enter your time'}
				</Button>
				{#if c.hasSlot}
					<Button
						size="sm"
						variant="link"
						class="h-7 px-0"
						disabled={saving}
						onclick={() => run(() => setStateSlot({ ...target, slot: null }))}
					>
						Clear time
					</Button>
				{/if}
			{/if}
			{#if c.team.members.length > 1}
				<Button
					size="sm"
					variant="link"
					class="h-7 px-0"
					disabled={saving}
					onclick={() =>
						run(() => setStateCovered({ ...target, covered: !c.covered }))}
				>
					{c.covered ? "I'm going after all" : 'My teammates are covering this'}
				</Button>
			{/if}
		</div>
	{/if}
</div>
