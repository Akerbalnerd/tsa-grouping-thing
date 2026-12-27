# Making changes

First, check whether you need to touch the code at all. Events, points, team sizes, deadlines, the home page message, and submission instructions can all be [changed on the site itself](../admin/teams.md).

## The steps, every time

Do the [practice setup](./setup.md) first. Then, for each change:

1. **Get the latest version and start a branch.** Name it after what you're doing.

   ```sh
   git checkout main
   git pull
   git checkout -b fix-typo-on-home-page
   ```

2. **Make the change** in VS Code and save. The practice site updates by itself.
3. **Try it** in the browser, as a member and as an admin. Look at it on a phone-sized window too.
4. **Run the checks.** They catch a lot of mistakes.

   ```sh
   pnpm format
   pnpm check
   pnpm lint
   ```

   `pnpm check` should finish with `0 ERRORS`. It also lists some warnings, and those were there before you. `pnpm lint` already lists 11 style errors as of December 2026, so just make sure you don't add new ones.

5. **Save it to GitHub.**

   ```sh
   git add .
   git commit -m "Fix typo on the home page"
   git push -u origin fix-typo-on-home-page
   ```

6. **Open a pull request** on GitHub. Check the "base repository" box at the top. On a fork, GitHub often picks the original repository instead of yours.
7. **Merge it**, then follow [Going live](./going-live.md).

If you get lost, `git status` tells you where you are. To throw away your unsaved changes to one file, use `git restore path/to/file`.

::: tip Finding the right file
In VS Code, press `Ctrl+Shift+F` (`Cmd+Shift+F` on a Mac) and search for words you can see on the page. That's the fastest way to find almost anything.
:::

## Things to update every year

| What                                                       | Where                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Name and email of the person members contact about uploads | `POINT_OF_CONTACT_NAME` and `POINT_OF_CONTACT_EMAIL` in `src/lib/constants.ts`     |
| The list of CTE classes                                    | `CTE_CLASSES` in `src/lib/constants.ts`                                            |
| The Event Guides links, which can point to a past year     | `src/routes/events/+page.svelte` and `src/routes/intake/FormEvents.svelte`         |
| Which submission portal `/judgepro` leads to               | `src/routes/judgepro/+server.ts`                                                   |
| The rooming template                                       | Put the new file in `docs/public`, then change the link in `docs/admin/rooming.md` |
| The names on [Start here](./start-here.md)                 | `docs/maintainer/start-here.md`                                                    |

The contact email is written in pieces (`'11' + '03909' + ...`) to make it harder for spam bots to collect. Keep it that way.

## Common changes

### Change the minimum points

It's 10, and it's written in **two** places that must match:

- `MIN_POINTS` in `src/lib/constants.ts`, which is what people see
- `MIN_POINTS` in `functions/src/probation.ts`, which is what gets enforced

### Change the most events someone can choose

Change `MAX_EVENTS` in `src/lib/constants.ts`. Also change the `6` in `src/routes/(protected)/admin/members/MemberGridCard.svelte`, which turns a member's events red when they have too many.

### Allow another email address ending

Only `@lwsd.org` addresses can ask for a sign-in link. The check is in four places, and an address has to pass all of them:

- `src/routes/Login.svelte`
- `src/routes/email-link/+page.svelte`
- `src/routes/+layout.svelte`
- `functions/src/firebase.ts`

### Change the emails the site sends

The words are in `functions/src/requests.ts` (join requests), `events.ts` (added to a team), `reminders.ts` (reminders), and `state-schedule.ts` (new state schedule). The sign-off at the bottom is `EMAIL_FOOTER` in `utils.ts`. The sign-in email isn't in the code. It's in the Firebase console, under Authentication and then Templates.

### Add something to the sidebar

Edit `navItems` (everyone) or `adminNavItems` (admins) in `src/routes/AppSidebar.svelte`.

### Add a page

Make a folder in `src/routes` named after the address you want, with a `+page.svelte` file inside. For example, `src/routes/faq/+page.svelte` becomes `/faq`. Admin pages go in `src/routes/(protected)/admin`, where only admins can open them.

### Change these docs

They're the `.md` files in `docs`, written in [Markdown](https://www.markdownguide.org/basic-syntax/). Run `pnpm docs:dev` to see them as you type. A new page also has to be added to the list in `docs/.vitepress/config.ts`.

## Be careful with these

- **The names `*Rooming` and `*Cardboard Boat`.** The code looks for those exact names, star included. Rename one and its special features stop working.
- **`firestore.rules` and `storage.rules`.** They protect students' information. Get someone to look over any change.
- **Anything that changes who's an admin.**
- **Updating packages.** Tools like Renovate suggest these. Test them on the practice copy first. One bad version of a tool called `esrap` broke the admin member search in 2026.
