<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { downloadCalendar } from '$lib/ics';
	import { toCalendarEntries, type Commitment } from '$lib/state-schedule';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';

	let { commitments }: { commitments: Commitment[] } = $props();

	let entries = $derived(toCalendarEntries(commitments));
	const download = () => downloadCalendar(entries, 'tsa-state-schedule.ics');
</script>

{#if entries.length}
	<Dialog.Root>
		<Dialog.Trigger>
			{#snippet child({ props })}
				<Button {...props}><CalendarPlus /> Add to my calendar</Button>
			{/snippet}
		</Dialog.Trigger>
		<Dialog.Content class="max-h-screen overflow-y-auto">
			<Dialog.Header>
				<Dialog.Title>Add to my calendar</Dialog.Title>
				<Dialog.Description>
					One file works with every calendar app below. It's a copy, so download
					it again if your schedule changes.
				</Dialog.Description>
			</Dialog.Header>
			<Button onclick={download}>Download calendar file</Button>
			<div class="flex flex-col gap-3 text-sm">
				<div>
					<p class="font-semibold">Apple Calendar</p>
					<p>
						Open the downloaded file and choose which calendar to add it to.
					</p>
				</div>
				<div>
					<p class="font-semibold">Google Calendar</p>
					<p>
						On a computer, open
						<a
							class="underline underline-offset-4"
							href="https://calendar.google.com/calendar/r/settings/export"
							target="_blank"
							rel="noreferrer">Import &amp; export</a
						>, select the file, and click Import. The phone app can't import
						files.
					</p>
				</div>
				<div>
					<p class="font-semibold">Outlook</p>
					<p>
						In
						<a
							class="underline underline-offset-4"
							href="https://outlook.office.com/calendar"
							target="_blank"
							rel="noreferrer">Outlook on the web</a
						>, click Add calendar, then Upload from file.
					</p>
				</div>
			</div>
		</Dialog.Content>
	</Dialog.Root>
{/if}
