# When something breaks

Stay calm. Most problems are a locked event or an old page that needs a refresh.

## First, ask

1. **Does refreshing fix it?** After an update, pages often stop working until you refresh.
2. **Is it one person or everyone?** One person usually means their account or browser. Everyone usually means the site or a recent change.
3. **Did something just change?** Look at the latest commits on GitHub, and check whether an admin changed a setting.
4. **Is Firebase or Cloudflare down?** Check [status.firebase.google.com](https://status.firebase.google.com/) and [cloudflarestatus.com](https://www.cloudflarestatus.com/).

## Common problems

| Problem                                       | Likely reason and fix                                                                                                                                                                                |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Someone didn't get their sign-in email        | It's in junk mail, or they typed the wrong address. It can take five minutes. It comes from `noreply@jhstsa.org`.                                                                                    |
| Someone gets sent back to the intake form     | They haven't finished it, or their CTE class is missing or set to "Other"                                                                                                                            |
| Someone can't create or join a team           | Check whether the event, team creation, or team is [locked](../admin/teams.md#which-lock-should-i-use), whether the team is full, and whether they're on [probation](../admin/dues-and-reminders.md) |
| Someone can't change their events             | The event is locked, their events are locked on the Members page, or they already have 6                                                                                                             |
| Someone can't edit their account              | "Lock all accounts" or their own "Lock account details" is on                                                                                                                                        |
| An admin gets sent to the home page           | Their sign-in is out of date. Sign out and back in. If it continues, turn their Admin switch off and on again.                                                                                       |
| Member lists or Stats are empty or incomplete | [Rebuild the lists](./going-live.md#one-time-steps-for-the-december-2026-features)                                                                                                                   |
| A team can't upload                           | Check that "Online submissions" is on for the event and the file is under 250 MB. Then [rebuild the lists](./going-live.md#one-time-steps-for-the-december-2026-features).                           |
| A new button gives an error                   | Only half of the update went online. See [Going live](./going-live.md#what-happens-when-code-reaches-main).                                                                                          |
| No emails are arriving from the site          | See [How emails get sent](./data.md#how-emails-get-sent)                                                                                                                                             |
| Teams didn't lock at the deadline             | The timed job runs every 15 minutes, so wait a little. Then check that the event's automatic lock is on and Cloud Scheduler is working.                                                              |
| Team changes were lost or wrong               | Use [History and Undo](../admin/teams.md#history-and-undo)                                                                                                                                           |
| The state schedule didn't update              | The admin State Schedule page says why. See [State Schedule](../admin/state-schedule.md).                                                                                                            |

## Nobody is an admin anymore

If you can open the Firebase console, you can fix this:

1. Open Firestore, then `users`, then your own email.
2. Set the field `admin` to **true** (type: boolean).
3. Sign out of the site and back in.

## Finding the actual error

- **In the browser:** press `F12` and open the **Console** tab. Red lines are errors. Copy the first one.
- **From the functions:** in the Firebase console, open **Functions**, then **Logs**.
- **From everyone's browsers:** Sentry collects errors from the live site.
- **From an update:** open the failed run in the repository's **Actions** tab.

## Asking for help

Whether you ask a person or an AI assistant, include:

- what you were trying to do, and what happened instead
- the exact error message, or a screenshot
- whether it happens to everyone
- what changed recently

Leave out students' names, IDs, and emails. The people to ask are on [Start here](./start-here.md#fill-this-in-during-the-handover).
