<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { storage } from '$lib/firebase';
	import { probationReasons } from '$lib/probation';
	import { allUsersCollection, eventsCollection, settings } from '$lib/stores';
	import type { EventDoc } from '$lib/types';
	import { listAll, ref } from 'firebase/storage';

	const isSpecial = (e: EventDoc) => e.event.startsWith('*');

	let events = $derived(
		$eventsCollection.toSorted((a, b) => a.event.localeCompare(b.event)),
	);
	let members = $derived(
		$allUsersCollection.filter((u) => u.completedIntakeForm),
	);

	let onProbation = $derived(
		members
			.map((u) => ({
				user: u,
				reasons: probationReasons(u, events, $settings),
			}))
			.filter((p) => p.reasons.length > 0)
			.toSorted((a, b) => a.user.name.localeCompare(b.user.name)),
	);

	let smallTeams = $derived(
		events.flatMap((event) =>
			event.teams
				.filter((t) => t.members.length < event.minTeamSize)
				.map((team) => ({ event, team })),
		),
	);

	let crowdedEvents = $derived(
		events
			.filter((e) => !isSpecial(e))
			.map((event) => ({
				event,
				signedUp: members.filter((u) => u.events.includes(event.event)).length,
			}))
			.filter(
				({ event, signedUp }) =>
					event.teams.length > event.perChapter ||
					signedUp > event.perChapter * event.maxTeamSize,
			),
	);

	let withoutTeams = $derived(
		events
			.filter((e) => !isSpecial(e) && !e.locked)
			.map((event) => ({
				event,
				people: members.filter(
					(u) =>
						u.events.includes(event.event) &&
						!event.teams.some((t) =>
							t.members.some((m) => m.email === u.email),
						),
				),
			}))
			.filter(({ people }) => people.length > 0),
	);
	let withoutTeamsCount = $derived(
		withoutTeams.reduce((n, e) => n + e.people.length, 0),
	);

	// Submissions are listed from Storage on demand, since it's one request per team.
	let missing = $state<
		{ event: string; missing: number; total: number }[] | null
	>(null);
	let checking = $state(false);
	const checkSubmissions = async () => {
		checking = true;
		try {
			const withSubmissions = events.filter(
				(e) => e.onlineSubmissions && !isSpecial(e) && e.teams.length > 0,
			);
			missing = await Promise.all(
				withSubmissions.map(async (event) => {
					const counts = await Promise.all(
						event.teams.map(
							async (t) =>
								(
									await listAll(
										ref(storage, `submissions/${event.event}/${t.id}`),
									)
								).items.length,
						),
					);
					return {
						event: event.event,
						missing: counts.filter((c) => c === 0).length,
						total: counts.length,
					};
				}),
			);
		} finally {
			checking = false;
		}
	};
</script>

<svelte:head>
	<title>Admin Overview — JHS TSA Teaming</title>
</svelte:head>

<div class="container pt-8 pb-8">
	<h1
		class="mb-6 scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl"
	>
		Overview
	</h1>

	<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
		<Card.Root>
			<Card.Header>
				<Card.Title>On probation: {onProbation.length}</Card.Title>
				<Card.Description>
					Under the minimum points{$settings?.trackDues
						? ', or dues not marked paid'
						: ''}.
					<a href="/admin/members" class="underline">Manage on Members</a>
				</Card.Description>
			</Card.Header>
			<Card.Content class="max-h-72 overflow-y-auto">
				<ul class="text-sm [&>li]:mt-1">
					{#each onProbation as { user, reasons } (user.email)}
						<li title={reasons.join(' ')}>{user.name}</li>
					{:else}
						<li>Nobody.</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>Teams under minimum size: {smallTeams.length}</Card.Title>
			</Card.Header>
			<Card.Content class="max-h-72 overflow-y-auto">
				<ul class="text-sm [&>li]:mt-1">
					{#each smallTeams as { event, team } (team.id)}
						<li>
							{event.event}, team {team.teamNumber}: {team.members
								.length}/{event.minTeamSize}
						</li>
					{:else}
						<li>None.</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>Signed up but not on a team: {withoutTeamsCount}</Card.Title
				>
			</Card.Header>
			<Card.Content class="max-h-72 overflow-y-auto">
				<ul class="text-sm [&>li]:mt-1">
					{#each withoutTeams as { event, people } (event.event)}
						<li>
							<span class="font-semibold">{event.event}:</span>
							{people.map((p) => p.name).join(', ')}
						</li>
					{:else}
						<li>Everyone is on a team.</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title
					>Over the per-chapter limit: {crowdedEvents.length}</Card.Title
				>
				<Card.Description>
					More teams than allowed, or more sign-ups than the teams can hold.
				</Card.Description>
			</Card.Header>
			<Card.Content class="max-h-72 overflow-y-auto">
				<ul class="text-sm [&>li]:mt-1">
					{#each crowdedEvents as { event, signedUp } (event.event)}
						<li>
							{event.event}: {event.teams.length}/{event.perChapter} teams, {signedUp}/{event.perChapter *
								event.maxTeamSize} people
						</li>
					{:else}
						<li>None.</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root class="md:col-span-2">
			<Card.Header>
				<Card.Title>Missing submissions</Card.Title>
				<Card.Description>
					For events with online submissions.
					<a href="/admin/submissions" class="underline">Open Submissions</a>
				</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if missing === null}
					<Button disabled={checking} onclick={checkSubmissions}>
						{checking ? 'Checking…' : 'Check submissions'}
					</Button>
				{:else}
					<ul class="text-sm [&>li]:mt-1">
						{#each missing as row (row.event)}
							<li
								class={row.missing > 0 ? 'text-red-600 dark:text-red-400' : ''}
							>
								{row.event}: {row.missing} of {row.total} teams missing
							</li>
						{:else}
							<li>No events have online submissions turned on.</li>
						{/each}
					</ul>
					<Button
						variant="ghost"
						size="sm"
						class="mt-2"
						disabled={checking}
						onclick={checkSubmissions}>Check again</Button
					>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
</div>
