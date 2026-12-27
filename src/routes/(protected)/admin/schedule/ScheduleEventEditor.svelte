<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import { Input } from '$lib/components/ui/input';
	import {
		DAYS,
		formatRange,
		fromTimeInput,
		KIND_LABELS,
		toTimeInput,
	} from '$lib/state-schedule';
	import type { ScheduleEntry, ScheduleEvent } from '$lib/types';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	let {
		event = $bindable(),
		siteEvents,
		onremove,
	}: {
		event: ScheduleEvent;
		siteEvents: string[];
		onremove: () => void;
	} = $props();

	let open = $state(false);

	const selectClass =
		'border-input dark:bg-input/30 h-9 rounded-md border bg-transparent px-2 text-sm';

	const setTime = (
		entry: ScheduleEntry,
		field: 'start' | 'end',
		value: string,
	) => {
		if (value) entry[field] = fromTimeInput(value);
	};

	const addEntry = () => {
		event.entries.push({
			key: `Added ${crypto.randomUUID()}`,
			label: 'Prelim',
			day: 'Thu',
			start: 9 * 60,
			end: 10 * 60,
			room: '',
			kind: 'fixed',
		});
	};
</script>

<Collapsible.Root bind:open class="rounded-lg border p-3">
	<div class="flex flex-wrap items-center gap-2">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button variant="ghost" size="sm" class="px-1" {...props}>
					<ChevronsUpDown />
					<span class="font-semibold">{event.name}</span>
				</Button>
			{/snippet}
		</Collapsible.Trigger>
		{#if event.entries.some((e) => e.end < e.start)}
			<Badge variant="destructive">Ends before it starts</Badge>
		{/if}
		<div class="flex-1"></div>
		<label class="flex items-center gap-2 text-sm">
			Our event
			<select
				class={[selectClass, !event.siteEvent && 'border-amber-500']}
				bind:value={event.siteEvent}
			>
				<option value="">Not matched</option>
				{#each siteEvents as name (name)}
					<option value={name}>{name}</option>
				{/each}
			</select>
		</label>
	</div>
	<p class="text-muted-foreground px-2 text-xs">
		{event.entries
			.filter((e) => e.kind !== 'info')
			.map((e) => `${e.label} ${e.day} ${formatRange(e)}`)
			.join(' · ')}
	</p>
	<Collapsible.Content>
		{#if open}
			<ul class="mt-3 flex flex-col gap-4">
				{#each event.entries as entry, i (entry.key)}
					<li class="flex flex-wrap items-center gap-2">
						<Input
							class="w-44"
							aria-label="What it is"
							bind:value={entry.label}
						/>
						<select class={selectClass} aria-label="Day" bind:value={entry.day}>
							{#each DAYS as day (day)}
								<option>{day}</option>
							{/each}
						</select>
						<Input
							type="time"
							class="w-32"
							aria-label="Start"
							value={toTimeInput(entry.start)}
							onchange={(e) => setTime(entry, 'start', e.currentTarget.value)}
						/>
						<Input
							type="time"
							class="w-32"
							aria-label="End"
							value={toTimeInput(entry.end)}
							onchange={(e) => setTime(entry, 'end', e.currentTarget.value)}
						/>
						<Input
							class="w-44"
							aria-label="Room"
							placeholder="Room"
							bind:value={entry.room}
						/>
						<select
							class={selectClass}
							aria-label="How it works"
							bind:value={entry.kind}
						>
							{#each Object.entries(KIND_LABELS) as [kind, text] (kind)}
								<option value={kind}>{text}</option>
							{/each}
						</select>
						<Button
							variant="ghost"
							size="icon"
							aria-label="Remove time"
							onclick={() => event.entries.splice(i, 1)}
						>
							<Trash2 />
						</Button>
					</li>
				{/each}
			</ul>
			<div class="mt-3 flex gap-2">
				<Button size="sm" variant="outline" onclick={addEntry}>
					<Plus /> Add time
				</Button>
				<Button size="sm" variant="ghost" onclick={onremove}
					>Remove event</Button
				>
			</div>
		{/if}
	</Collapsible.Content>
</Collapsible.Root>
