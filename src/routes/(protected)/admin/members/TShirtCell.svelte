<script lang="ts">
	import * as Select from '$lib/components/ui/select';
	import { db } from '$lib/firebase';
	import { tShirtMap } from '$lib/t-shirt';
	import type { UserDoc } from '$lib/types';
	import { doc, updateDoc } from 'firebase/firestore';

	let {
		user,
	}: {
		user: UserDoc;
	} = $props();

	// Derived (not copied into state) so the label follows the row's current
	// user when the table re-sorts or filters, and live Firestore updates.
	let selectedTShirt = $derived(
		user.tShirtSize ? tShirtMap.get(user.tShirtSize) : 'Unspecified',
	);
</script>

<Select.Root
	type="single"
	value={user.tShirtSize ?? 'null'}
	onValueChange={async (v) => {
		if (v)
			await updateDoc(doc(db, 'users', user.email), {
				tShirtSize: v,
			});
	}}
>
	<Select.Trigger class="mt-2 w-full">
		{selectedTShirt ?? 'T-Shirt Size'}
	</Select.Trigger>
	<Select.Content>
		{#each tShirtMap.entries() as [value, label]}
			<Select.Item {value}>{label}</Select.Item>
		{/each}
		<Select.Item value="null">Unspecified</Select.Item>
	</Select.Content>
</Select.Root>
