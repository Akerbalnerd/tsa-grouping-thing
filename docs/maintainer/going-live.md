# Going live

"Going live" or "deploying" means putting a new version online for everyone.

## Which version is live?

There are two copies of the code on GitHub:

| Copy                             | What it's for                                                   |
| -------------------------------- | --------------------------------------------------------------- |
| `HarryAllen1/tsa-grouping-thing` | The original. **The live site updates from this one.**          |
| `Akerbalnerd/tsa-grouping-thing` | Ruzgar's fork, where changes since December 2026 have been made |

So merging something into the fork **doesn't update the live site**. It has to reach the original repository first, usually through a pull request from the fork to the original that someone with access approves.

::: warning Some features in these docs may not be live yet
This guide describes the newest code. Features added in December 2026 only appear on the live site once they reach the original repository. They include the Overview page, probation and dues, reminders, team history, team notes, and the State Schedule. If you can't find a button, this is probably why.
:::

It would be simpler to have one repository that the chapter owns. That's worth sorting out during a handover. Whoever does it will need to connect Cloudflare to the new repository and add the `FIREBASE_TOKEN` secret there.

## What happens when code reaches `main`

There are two halves, and **they go online separately**:

| Half                              | How it goes online                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Firebase:** functions and rules | GitHub runs `.github/workflows/deploy.yml`. It shows up in the repository's **Actions** tab.                   |
| **The website:** the pages        | Cloudflare builds it. Nothing in the repository describes this, so the settings are in the Cloudflare account. |

If a new button gives an error right after an update, one half may have gone online without the other. Check both.

::: details What about the fork?
The fork contains the same `deploy.yml` file, but nothing is deployed from there. As of December 27, 2026, it had never run, even after a merge into `main`, and the fork has no `FIREBASE_TOKEN` secret, so it couldn't sign in to Firebase anyway. GitHub [turns workflows off in forks](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) until someone switches them on.

**Don't switch it on casually.** If someone turns on Actions in the fork and adds a `FIREBASE_TOKEN` secret, the fork will start changing the **real** Firebase project, while the live website still comes from the original repository.
:::

## Before you deploy

- [ ] It works on the practice copy.
- [ ] `pnpm check` has no errors, and `pnpm lint` has no new ones.
- [ ] You've [downloaded a backup](../admin/backups.md).
- [ ] It's not the night of a deadline.

## After you deploy

1. In the **Actions** tab, check for a green tick.
2. Open the live site and refresh it twice. Browsers keep the old version for a bit.
3. Sign in and try what you changed.
4. Look at a member page and an admin page, to make sure nothing else broke.

## One-time steps for the December 2026 features

The first time these features go live, an admin has to build two lists that the site relies on. **Do this right after the deploy.** Until then, member pages and Stats can look empty, and members may not be able to upload submissions.

There's no button for it, so you do it from the browser:

1. Sign in to the live site as an admin, on a computer, in Chrome.
2. Press `F12` to open the developer tools.
3. Open the **Application** tab, then **Cookies**, then the site's address. Copy the value of `firebase_id_token`.
4. Open the **Console** tab. Paste this in, put your copied value between the quotes, and press Enter:

   ```js
   const token = 'PASTE IT HERE';
   for (const name of ['rebuildMemberDirectory', 'rebuildSubmissionAccess']) {
   	const answer = await fetch(
   		`https://us-west1-tsa-grouping-thing.cloudfunctions.net/${name}`,
   		{
   			method: 'POST',
   			headers: {
   				'Content-Type': 'application/json',
   				Authorization: `Bearer ${token}`,
   			},
   			body: '{"data":{}}',
   		},
   	);
   	console.log(name, answer.status, await answer.text());
   }
   ```

5. You should see `200` and a `rebuilt` number for each one.

::: danger That value is a temporary key to your account
Don't send it to anyone. It stops working after about an hour.
:::

You can run it again whenever those lists look wrong. It's safe to repeat.

Also check in the Firebase console that the two timed jobs exist: `autoLockAtDeadline` (every 15 minutes) and `checkStateScheduleDaily` (6 AM). They need **Cloud Scheduler** to be turned on.

## Undoing a bad deploy

1. On GitHub, open the pull request that caused it.
2. Click **Revert**. That makes a new pull request that undoes it.
3. Merge that one, and wait for both halves to go online again.

This puts the **code** back. It doesn't bring back data that was deleted. For teams, use [History and Undo](../admin/teams.md#history-and-undo).

## The documentation site

[docs.teaming.jhstsa.org](https://docs.teaming.jhstsa.org) is built from the `docs` folder with `pnpm docs:build`. How it gets published isn't recorded in the repository: **[FILL IN]**.
