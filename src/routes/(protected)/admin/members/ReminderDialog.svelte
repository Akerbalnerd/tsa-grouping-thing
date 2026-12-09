<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { MIN_POINTS } from '$lib/constants';
	import { sendReminderEmails } from '$lib/functions';
	import { settings } from '$lib/stores';
	import Mail from '@lucide/svelte/icons/mail';
	import { toast } from 'svelte-sonner';

	let open = $state(false);
	let underPoints = $state(true);
	let noTeam = $state(true);
	let unpaidDues = $state(false);
	let note = $state('');
	let preview = $state<number | null>(null);
	let busy = $state(false);

	const options = () => ({ underPoints, noTeam, unpaidDues, note });

	// Re-count whenever the selection changes while the dialog is open.
	$effect(() => {
		if (!open) return;
		// The note doesn't change who gets an email, so it isn't read here.
		const opts = { underPoints, noTeam, unpaidDues };
		preview = null;
		sendReminderEmails({ ...opts, dryRun: true })
			.then((r) => (preview = r.data.recipients))
			.catch((error) =>
				toast.error(`Couldn't count recipients: ${error.message}`),
			);
	});

	const send = async () => {
		busy = true;
		try {
			const { data } = await sendReminderEmails(options());
			toast.success(`Sent ${data.recipients} reminder emails.`);
			open = false;
		} catch (error) {
			toast.error(`Couldn't send reminders: ${(error as Error).message}`);
		} finally {
			busy = false;
		}
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button variant="outline" {...props}><Mail /> Send reminders</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content>
		<Dialog.Title>Send reminder emails</Dialog.Title>
		<Dialog.Description>
			Each member who matches gets one email listing what they still need to do.
		</Dialog.Description>
		<div class="flex flex-col gap-3">
			<Label class="flex items-center gap-2">
				<Checkbox bind:checked={underPoints} />
				Under {MIN_POINTS} event points
			</Label>
			<Label class="flex items-center gap-2">
				<Checkbox bind:checked={noTeam} />
				Signed up for an event but not on a team
			</Label>
			<Label class="flex items-center gap-2">
				<Checkbox bind:checked={unpaidDues} disabled={!$settings?.trackDues} />
				TSA dues not paid
				{#if !$settings?.trackDues}
					<span class="text-muted-foreground text-xs"
						>(turn on "Track TSA dues" first)</span
					>
				{/if}
			</Label>
			<Label for="reminder-note">Extra note (optional)</Label>
			<Textarea
				id="reminder-note"
				bind:value={note}
				placeholder="e.g. Team creation locks this Friday."
			/>
		</div>
		<Dialog.Footer class="items-center gap-2">
			<span class="text-sm">
				{preview === null
					? 'Counting…'
					: `${preview} ${preview === 1 ? 'member' : 'members'} will get an email`}
			</span>
			<Button disabled={busy || !preview} onclick={send}>
				{busy ? 'Sending…' : 'Send'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
