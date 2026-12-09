<script lang="ts">
	import { linkify } from '$lib/better-utils';
	import { Button } from '$lib/components/ui/button';
	import { Textarea } from '$lib/components/ui/textarea';
	import { editTeamNotes } from '$lib/functions';
	import type { EventDoc, Team } from '$lib/types';
	import { toast } from 'svelte-sonner';

	let {
		event,
		team,
		canEdit,
	}: { event: EventDoc; team: Team; canEdit: boolean } = $props();

	let editing = $state(false);
	let draft = $state('');
	let saving = $state(false);

	const save = async () => {
		saving = true;
		try {
			await editTeamNotes({
				event: event.event,
				teamId: team.id,
				notes: draft,
			});
			editing = false;
		} catch (error) {
			toast.error(`Couldn't save notes: ${(error as Error).message}`);
		} finally {
			saving = false;
		}
	};
</script>

{#if editing}
	<div class="mb-4 flex flex-col gap-2">
		<Textarea
			bind:value={draft}
			maxlength={1000}
			placeholder="Discord link, meeting times, who's doing what..."
		/>
		<p class="text-muted-foreground text-xs">
			Anyone signed in to the site can see these notes.
		</p>
		<div class="flex gap-2">
			<Button size="sm" disabled={saving} onclick={save}>
				{saving ? 'Saving…' : 'Save notes'}
			</Button>
			<Button size="sm" variant="ghost" onclick={() => (editing = false)}>
				Cancel
			</Button>
		</div>
	</div>
{:else if team.notes || canEdit}
	<div class="mb-4">
		{#if team.notes}
			<p class="text-sm font-semibold">Team notes</p>
			<p class="text-sm break-words whitespace-pre-wrap">
				{#each linkify(team.notes) as part, i (i)}
					{#if part.href}
						<a
							href={part.href}
							target="_blank"
							rel="noreferrer"
							class="underline">{part.text}</a
						>
					{:else}{part.text}{/if}
				{/each}
			</p>
		{/if}
		{#if canEdit}
			<Button
				size="sm"
				variant="ghost"
				class="px-0"
				onclick={() => {
					draft = team.notes ?? '';
					editing = true;
				}}
			>
				{team.notes ? 'Edit notes' : 'Add team notes'}
			</Button>
		{/if}
	</div>
{/if}
