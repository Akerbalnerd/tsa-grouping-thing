<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Popover from '$lib/components/ui/popover';
	import * as Select from '$lib/components/ui/select';
	import { Switch } from '$lib/components/ui/switch';
	import { MIN_POINTS } from '$lib/constants';
	import { fancyConfirm } from '$lib/FancyConfirm.svelte';
	import { db } from '$lib/firebase';
	import { probationReasons } from '$lib/probation';
	import { findConflicts, memberCommitments } from '$lib/state-schedule';
	import {
		allUsersCollection,
		eventsCollection,
		settings,
		stateSchedule,
	} from '$lib/stores';
	import { toast } from 'svelte-sonner';
	import type { UserDoc } from '$lib/types';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Download from '@lucide/svelte/icons/download';
	import { csvFormat } from 'd3';
	import {
		collection,
		deleteDoc,
		deleteField,
		doc,
		getDocs,
		updateDoc,
	} from 'firebase/firestore';
	import { watch } from 'runed';
	import MemberGridCard from './MemberGridCard.svelte';
	import ReminderDialog from './ReminderDialog.svelte';
	import { search } from './search.svelte';
	import { SORTS, sortMembers, type SortKey } from './sort';
	import TableView from './TableView.svelte';

	let hidePeopleWithoutEvents = $state(false);
	let probationOnly = $state(false);
	let duesFileInput = $state<HTMLInputElement>();

	/**
	 * Marks members as paid from a CSV/text file: every email address found
	 * anywhere in the file counts, so an export from any system works.
	 */
	const importDuesFile = async (file: File) => {
		const emails = new Set(
			[...(await file.text()).matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map(
				(m) => m[0].toLowerCase(),
			),
		);
		const matches = $allUsersCollection.filter(
			(u) => emails.has(u.email.toLowerCase()) && !u.duesPaid,
		);
		const known = new Set(
			$allUsersCollection.map((u) => u.email.toLowerCase()),
		);
		const unknown = [...emails].filter((e) => !known.has(e));
		if (
			!(await fancyConfirm(
				`Mark ${matches.length} members as paid?`,
				`Found ${emails.size} email addresses in the file.` +
					(unknown.length > 0
						? ` ${unknown.length} don't match any member: ${unknown.slice(0, 5).join(', ')}${unknown.length > 5 ? '…' : ''}`
						: ''),
			))
		) {
			return;
		}
		await Promise.all(
			matches.map((u) =>
				updateDoc(doc(db, 'users', u.email), { duesPaid: true }),
			),
		);
		toast.success(`Marked ${matches.length} members as paid.`);
	};
	let sortBy = $state<SortKey>('firstName');
	let sortReversed = $state(false);
	let view = $state<'grid' | 'list'>('grid');

	watch(
		() => view,
		() => {
			if (view === 'grid') {
				hidePeopleWithoutEvents = true;
				showRandomSwitch = 'null';
			}
		},
	);

	let showRandomSwitch = $state<'null' | 'false' | 'true'>('null');

	const memberSearchText = (user: UserDoc) =>
		[
			user.name,
			user.firstName,
			user.preferredFirstName,
			user.lastName,
			user.email,
			user.grade,
			user.nationalId,
			user.washingtonId,
			...user.events,
		]
			.filter((value) => value !== undefined && value !== null)
			.join(' ')
			.toLocaleLowerCase();

	let results = $derived.by(() => {
		const query = search.current.trim().toLocaleLowerCase();

		return $allUsersCollection
			.filter(
				(user) =>
					(!hidePeopleWithoutEvents || user.events.length > 0) &&
					(!probationOnly ||
						probationReasons(user, $eventsCollection, $settings).length > 0) &&
					(query === '' || memberSearchText(user).includes(query)),
			)
			.toSorted((a, b) => a.name.localeCompare(b.name));
	});

	let visibleMembers = $derived(
		results.filter(
			(user) =>
				(showRandomSwitch === 'false' && !user.random) ||
				(showRandomSwitch === 'true' && user.random) ||
				showRandomSwitch === 'null',
		),
	);

	/** Everyone's state schedule conflicts, by email. */
	let conflicts = $derived(
		new Map(
			$allUsersCollection.map((u) => [
				u.email,
				findConflicts(
					memberCommitments($stateSchedule, $eventsCollection, u.email),
				),
			]),
		),
	);
	let sortedMembers = $derived(
		sortMembers(visibleMembers, sortBy, sortReversed, {
			events: $eventsCollection,
			settings: $settings,
			conflicts,
		}),
	);
</script>

<svelte:head>
	<title>Admin Member Management — JHS TSA Teaming</title>
</svelte:head>

<div class="container pb-4">
	<h1
		class="my-4 scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl"
	>
		Members
	</h1>

	<div class="flex flex-row gap-2">
		<Button
			class="mb-4"
			onclick={() => {
				for (const el of document.querySelectorAll(
					'.member-collapsible:not([data-state="open"])',
				) as unknown as HTMLElement[]) {
					if (el instanceof HTMLButtonElement) el.click();
				}
			}}
		>
			Expand all events
		</Button>

		<!-- <CopyButton /> -->
		<Button
			size="icon"
			onclick={() => {
				alert(
					'Make sure to go look at this file in Excel and ensure that all information is correct and remove any unnecessary rows before submitting.',
				);
				const csv = csvFormat(
					$allUsersCollection
						.filter((u) => u.events.length > 0 && u.completedIntakeForm)
						.map((u) => ({
							'First Name':
								(u.preferredFirstName || u.firstName) ?? u.name.split(' ')[0],
							'Last Name': u.lastName ?? u.name.split(' ').slice(1).join(' '),
							Grade: u.grade,
							Demographic: u.demographic ?? 'Opt-out',
							Gender: u.gender,
							'Member Type': 'Member',
						})),
				);

				const blob = new Blob([csv], { type: 'text/csv' });
				const url = URL.createObjectURL(blob);

				const a = document.createElement('a');
				a.href = url;
				a.download = 'members.csv';
				a.click();

				URL.revokeObjectURL(url);
			}}
		>
			<Download />
		</Button>
		<Button
			variant="destructive"
			onclick={async () => {
				if (
					!(await fancyConfirm(
						'Are you sure you want to do this?',
						"This will delete all seniors and increase everyone's grade level by one. It will also reset the random switch.",
					))
				) {
					return;
				}
				if (
					!prompt('Type "graduate" to confirm')
						?.toLowerCase()
						.includes('graduate')
				) {
					return;
				}

				for (const member of (await getDocs(collection(db, 'users'))).docs) {
					const data = member.data() as UserDoc;
					await (data.grade === 12 || data.events.length === 0
						? deleteDoc(member.ref)
						: updateDoc(member.ref, {
								grade: (data.grade ?? 9) + 1,
								random: false,
								events: [],
								washingtonId: deleteField(),
								completedIntakeForm: deleteField(),
								eventsLocked: deleteField(),
								lockRooming: deleteField(),
								locked: deleteField(),
							}));
				}
			}}
		>
			Graduate
		</Button>
		<ReminderDialog />
	</div>

	<div class="mb-2 flex items-center space-x-2">
		<Switch
			bind:checked={hidePeopleWithoutEvents}
			disabled={view === 'list'}
			id="hide-people"
		/>
		<Label for="hide-people">Hide people without events</Label>
	</div>
	<div class="mb-2 flex items-center space-x-2">
		{#if $settings}
			<Switch
				checked={$settings!.lockAccounts}
				onCheckedChange={async (state) => {
					await updateDoc(settings.ref!, { lockAccounts: state });
				}}
				id="lock-account"
			/>
		{/if}
		<div class="flex flex-row items-center gap-1">
			<Label for="lock-account">Lock all accounts</Label>
			<Popover.Root>
				<Popover.Trigger>
					<CircleHelp class="size-5" />
				</Popover.Trigger>
				<Popover.Content>
					Prevents all members from editing their account information (name,
					gender, etc.)
				</Popover.Content>
			</Popover.Root>
		</div>
	</div>
	{#if $settings}
		<div class="mb-2 flex items-center space-x-2">
			<Switch
				checked={$settings.trackDues ?? false}
				onCheckedChange={async (state) => {
					await updateDoc(settings.ref!, { trackDues: state });
				}}
				id="track-dues"
			/>
			<Label for="track-dues">Track TSA dues</Label>
			<Popover.Root>
				<Popover.Trigger>
					<CircleHelp class="size-5" />
				</Popover.Trigger>
				<Popover.Content>
					When on, members whose "TSA dues paid" switch is off are on probation
					and see a notice on their home page.
				</Popover.Content>
			</Popover.Root>
		</div>
		<div class="mb-2 flex items-center space-x-2">
			<Switch
				checked={$settings.probationBlocksTeams ?? false}
				onCheckedChange={async (state) => {
					await updateDoc(settings.ref!, { probationBlocksTeams: state });
				}}
				id="probation-blocks"
			/>
			<Label for="probation-blocks">Members on probation can't join teams</Label
			>
			<Popover.Root>
				<Popover.Trigger>
					<CircleHelp class="size-5" />
				</Popover.Trigger>
				<Popover.Content>
					Probation means under {MIN_POINTS} event points, or unpaid dues when dues
					are tracked. Members already on a team stay on it.
				</Popover.Content>
			</Popover.Root>
		</div>
	{/if}
	<div class="mb-2 flex items-center space-x-2">
		<Switch bind:checked={probationOnly} id="probation-only" />
		<Label for="probation-only">Show only members on probation</Label>
	</div>
	<div class="mb-2 flex items-center space-x-2">
		<Button variant="outline" onclick={() => duesFileInput?.click()}>
			Import paid members (CSV)
		</Button>
		<input
			bind:this={duesFileInput}
			type="file"
			accept=".csv,.txt,text/csv,text/plain"
			class="hidden"
			onchange={async (e) => {
				const input = e.currentTarget;
				const file = input.files?.[0];
				if (file) await importDuesFile(file);
				input.value = '';
			}}
		/>
		<Popover.Root>
			<Popover.Trigger>
				<CircleHelp class="size-5" />
			</Popover.Trigger>
			<Popover.Content>
				Upload any CSV with members' school emails (for example, an export from
				the payment system). Every matching member is marked as paid.
			</Popover.Content>
		</Popover.Root>
	</div>
	<div class="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
		<div>
			<Label for="sortBy" class="py-1">Sort by</Label>
			<div id="sortBy" class="mb-2 flex items-center space-x-2">
				<Select.Root
					disabled={view === 'list'}
					type="single"
					bind:value={
						() => sortBy,
						(key) => {
							sortBy = key;
							sortReversed = false;
						}
					}
				>
					<Select.Trigger class="w-[180px]">
						{SORTS[sortBy].label}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each Object.entries(SORTS) as [value, { label }] (value)}
								<Select.Item {value} {label}>
									{label}
								</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
				<Button
					variant="outline"
					disabled={view === 'list'}
					title="Reverse the order"
					onclick={() => (sortReversed = !sortReversed)}
				>
					<ArrowUpDown />
					{SORTS[sortBy].orders[sortReversed ? 1 : 0]}
				</Button>
			</div>
		</div>

		<div>
			<Label for="view" class="py-1">View</Label>
			<div id="view" class="mb-2 flex items-center space-x-2">
				<Select.Root type="single" bind:value={view}>
					<Select.Trigger class="w-[180px]">
						{view === 'grid' ? 'Grid' : 'List'}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							<Select.Item label="Grid" value="grid">Grid</Select.Item>
							<Select.Item label="List" value="list">List</Select.Item>
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>
		</div>

		<div>
			<Label for="randomSwitch" class="py-1">See...</Label>
			<div id="randomSwitch" class="mb-2 flex items-center space-x-2">
				<Select.Root
					disabled={view === 'list'}
					type="single"
					bind:value={showRandomSwitch}
				>
					<Select.Trigger class="w-[180px]">
						{showRandomSwitch === 'null'
							? 'everybody'
							: showRandomSwitch === 'false'
								? 'people without random switch'
								: 'people with random switch'}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							<Select.Item label="everybody" value="null">everybody</Select.Item
							>
							<Select.Item label="people without random switch" value="false">
								people without random switch
							</Select.Item>
							<Select.Item label="people with random switch" value="true">
								people with random switch
							</Select.Item>
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>
		</div>
		<div>
			<Label for="emailEveryone" class="py-1">Email Everyone</Label>
			<Button
				variant="outline"
				href="mailto:{visibleMembers.map((m) => m.email)}"
				class="mb-2 w-auto"
			>
				Email Everyone
			</Button>
		</div>
	</div>

	<Input
		class="mb-4"
		bind:value={search.current}
		type="search"
		id="search"
		placeholder="Search"
	/>

	<p>
		<span class="text-red-500">Red</span> = fewer than {MIN_POINTS} event points
	</p>
	<p>
		<span class="text-orange-500">Orange</span> = doesn't have viable teams for {MIN_POINTS}
		points
	</p>
	<p>
		<span class="text-yellow-500">Yellow</span> = doesn't have a team for all events
	</p>
	<p class="mb-4">
		Event format: [event name] ([team number] [👑 if team captain])
	</p>

	{#if view === 'grid'}
		<div
			class="grid w-full grid-cols-1 items-center gap-4 sm:grid-cols-2 sm:items-start xl:grid-cols-3"
		>
			{#each sortedMembers as user (user.email)}
				<MemberGridCard {user} conflicts={conflicts.get(user.email) ?? []} />
			{/each}
		</div>
	{:else}
		<TableView
			results={visibleMembers
				.filter((m) => m.events.length > 0)
				.toSorted((a, b) => a.firstName?.localeCompare(b.firstName ?? '') ?? 0)}
		/>
	{/if}
</div>
