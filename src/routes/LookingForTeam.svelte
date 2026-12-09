<script lang="ts">
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { db } from '$lib/firebase';
	import { memberDirectory, userDoc } from '$lib/stores';
	import type { EventDoc } from '$lib/types';
	import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
	import { toast } from 'svelte-sonner';

	let { event }: { event: EventDoc } = $props();

	const onATeam = (email: string) =>
		event.teams.some((t) =>
			t.members.some((m) => m.email.toLowerCase() === email.toLowerCase()),
		);

	let me = $derived($userDoc?.email ?? '');
	let iAmLooking = $derived(!!$userDoc?.lookingForTeam?.includes(event.event));
	// Only people who still don't have a team; stale flags are ignored.
	let othersLooking = $derived(
		$memberDirectory
			.filter(
				(m) =>
					m.email !== me &&
					m.lookingForTeam?.includes(event.event) &&
					!onATeam(m.email),
			)
			.map((m) => m.name)
			.toSorted((a, b) => a.localeCompare(b)),
	);
</script>

{#if me && !onATeam(me) && $userDoc.events?.includes(event.event)}
	<div class="flex flex-col gap-1 rounded-md border p-2 text-sm">
		<Label class="flex items-center gap-2">
			<Switch
				checked={iAmLooking}
				onCheckedChange={async (checked) => {
					try {
						await updateDoc(doc(db, 'users', me), {
							lookingForTeam: checked
								? arrayUnion(event.event)
								: arrayRemove(event.event),
						});
					} catch (error) {
						toast.error(`Couldn't save: ${(error as Error).message}`);
					}
				}}
			/>
			I'm looking for a team
		</Label>
		{#if othersLooking.length > 0}
			<p>
				<span class="font-semibold">Also looking:</span>
				{othersLooking.join(', ')}
			</p>
		{/if}
	</div>
{/if}
