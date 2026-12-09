<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { resolveName } from '$lib/better-utils';
	import { Input } from '$lib/components/ui/input';
	import { searchEvents } from '$lib/search';
	import { allUsersCollection, eventsCollection } from '$lib/stores';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { hideEmpty, showMemberNames, showMissingOnly } from './state';
	import SubmissionEvent from './SubmissionEvent.svelte';

	let count = $state(0);
	let query = $state('');
	let results = $derived(
		searchEvents(
			$eventsCollection.filter(
				(e) => !['*Rooming', '*Cardboard Boat'].includes(e.event),
			),
			query,
			(m) => resolveName(m, $allUsersCollection),
		),
	);
</script>

<svelte:head>
	<title>Admin Submission Management — JHS TSA Teaming</title>
</svelte:head>

<div class="container pt-8">
	<h1 class="scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl">
		Submissions
	</h1>

	<Button
		variant="ghost"
		class="my-2"
		onclick={() => {
			count++;
		}}
	>
		<RefreshCw /> Refresh all
	</Button>

	<Input
		type="search"
		placeholder="Search events, team numbers or member names"
		class="my-2 max-w-md"
		bind:value={query}
	/>

	<Label class="my-2 flex items-center space-x-2">
		<Switch
			bind:checked={$showMissingOnly}
			onCheckedChange={(checked) => {
				if (checked) $hideEmpty = false;
			}}
		/>
		<span>Show only teams missing submissions</span>
	</Label>
	<Label class="my-2 flex items-center space-x-2">
		<Switch
			bind:checked={$hideEmpty}
			onCheckedChange={(checked) => {
				if (checked) $showMissingOnly = false;
			}}
		/>
		<span>Hide teams without submissions</span>
	</Label>
	<Label class="my-2 flex items-center space-x-2">
		<Switch bind:checked={$showMemberNames} />
		<span>Show team member names</span>
	</Label>

	{#key count}
		{#each results as { event, teams } (event.event)}
			<SubmissionEvent {event} {teams} />
		{:else}
			<p>{$eventsCollection.length > 0 ? 'No matches.' : 'Loading...'}</p>
		{/each}
	{/key}
</div>
