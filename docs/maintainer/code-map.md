# Where everything is

You don't need to read all of this. Come back when you're looking for something.

## The main folders

| Folder or file                 | What's in it                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `src/routes`                   | The pages. Folder names match the page addresses.                                                                       |
| `src/lib`                      | Code shared between pages                                                                                               |
| `src/lib/components/ui`        | Ready-made buttons, cards, and pop-ups. They came from a library called shadcn-svelte, so you rarely need to edit them. |
| `functions/src`                | The functions that run on Firebase                                                                                      |
| `firestore.rules`              | Who can read and change the database                                                                                    |
| `storage.rules`                | Who can read and upload files                                                                                           |
| `docs`                         | This guide                                                                                                              |
| `static`                       | Icons and sounds                                                                                                        |
| `sample-emulator-data`         | Made-up data for the practice copy                                                                                      |
| `.github/workflows/deploy.yml` | Puts the Firebase half online                                                                                           |
| `wrangler.jsonc`               | Cloudflare settings                                                                                                     |

`package.json` and the `pnpm-lock.yaml` files list the outside code the site uses. Let `pnpm` edit the lock files, not you.

## Which file is which page

| Address                     | File in `src/routes`                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `/` (Teams)                 | `+page.svelte`, with `EventCard.svelte` and `TeamCard.svelte`                           |
| `/events`                   | `events/+page.svelte` and `EventLine.svelte`                                            |
| `/schedule`                 | `schedule/+page.svelte`                                                                 |
| `/results`                  | `results/+page.svelte`                                                                  |
| `/stats`                    | `stats/+page.svelte`                                                                    |
| `/account`                  | `account/+page.svelte`                                                                  |
| `/intake`                   | `intake/IntakeForm.svelte`                                                              |
| Sign-in                     | `Login.svelte` and `email-link/+page.svelte`                                            |
| `/admin`                    | `(protected)/admin/+page.svelte`, with its own `EventCard.svelte` and `TeamCard.svelte` |
| `/admin/overview`           | `(protected)/admin/overview/+page.svelte`                                               |
| `/admin/members`            | `(protected)/admin/members/+page.svelte` and `MemberGridCard.svelte`                    |
| `/admin/submissions`        | `(protected)/admin/submissions/+page.svelte`                                            |
| `/admin/results`            | `(protected)/admin/results/+page.svelte`                                                |
| `/admin/schedule`           | `(protected)/admin/schedule/+page.svelte`                                               |
| `/admin/checkins`           | `(protected)/admin/checkins/+page.svelte`                                               |
| `/admin/logs`               | `(protected)/admin/logs/+page.svelte`                                                   |
| An admin editing one member | `(protected)/account/[email]` and `(protected)/events/[email]`                          |

A few things about the names:

- `+layout.svelte` wraps around every page near it. The main one handles sign-in and the sidebar.
- `(protected)` isn't part of the address. Pages inside it are for admins only.
- `[email]` stands for whichever member you're looking at.
- There are **two** `EventCard.svelte` files and **two** `TeamCard.svelte` files: one for members, one for admins. Check that you have the right one.

## Useful files in `src/lib`

| File                | What it does                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `constants.ts`      | Points, event limits, the contact person, and CTE classes                                       |
| `types.ts`          | A list of every piece of information the site stores. Very useful to read.                      |
| `firebase.ts`       | Connects to Firebase, real or practice                                                          |
| `stores.ts`         | Live information that pages share, such as the member and event lists                           |
| `functions.ts`      | How pages call the functions                                                                    |
| `team-updates.ts`   | How admin pages change teams without erasing each other's work. Always use it for team changes. |
| `probation.ts`      | Works out who's on probation                                                                    |
| `state-schedule.ts` | Works out State Conference times and conflicts                                                  |
| `ics.ts`            | Makes calendar files                                                                            |

## The functions

| File in `functions/src`   | What it does                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| `auth.ts`                 | Blocks sign-ups from other email addresses                                 |
| `events.ts`               | Create or leave a team, add someone, become captain, notes, and boat names |
| `requests.ts`             | Ask to join a team, and approve or deny                                    |
| `roles.ts`                | Make someone an admin                                                      |
| `reminders.ts`            | Reminder emails                                                            |
| `probation.ts`            | Stops members on probation from joining teams, if that's turned on         |
| `history.ts`              | Saves old versions of teams, and undo                                      |
| `auto-lock.ts`            | Locks team creation at the deadline                                        |
| `state-schedule.ts`       | Checks for the state schedule every morning, and saves teams' time slots   |
| `state-schedule-parse.ts` | Reads the state schedule PDF                                               |
| `directory.ts`            | Keeps the short member list and the anonymous numbers for Stats            |
| `submission-access.ts`    | Keeps track of who may upload to which team                                |
| `check-ins.ts`            | Check-ins (not used in years)                                              |
| `utils.ts`                | Shared pieces, including the one that sends email                          |
| `index.ts`                | The list of functions to put online. A new function has to be added here.  |
