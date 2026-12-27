# The data

The site stores real information about students, so treat it carefully. It's all in the Firebase project `tsa-grouping-thing`. Pages show it to you nicely, but you can also see the raw version in the [Firebase console](https://console.firebase.google.com/).

::: danger The Firebase console has no undo
Changes there are instant and aren't checked. Use the site whenever it can do the job, and [download a backup](../admin/backups.md) first when it can't.
:::

## What's in the database

| Collection             | What's in it                                                                                     | Who can see it          |
| ---------------------- | ------------------------------------------------------------------------------------------------ | ----------------------- |
| `users`                | One document per member, named by email: name, grade, IDs, T-shirt size, events, dues, and so on | That member, and admins |
| `events`               | One per event: its settings, teams, and results                                                  | Anyone signed in        |
| `events/…/history`     | The last 50 versions of that event's teams                                                       | Admins                  |
| `settings`             | One document of site-wide settings, including the home page alert and the chapter ID             | Anyone signed in        |
| `directory`            | A short member list: names, emails, events, and gender (for rooming)                             | Anyone signed in        |
| `stats`                | Facts for the Stats page, with initials instead of names                                         | Anyone signed in        |
| `state_schedule`       | The published State Conference schedule                                                          | Anyone signed in        |
| `state_schedule_admin` | A new schedule waiting for approval                                                              | Admins                  |
| `event_logs`           | Who did what to teams                                                                            | Admins                  |
| `mail`                 | Emails waiting to be sent                                                                        | Nobody through the site |
| `submission_access`    | Who's on which team, for upload permission                                                       | Nobody through the site |

`directory`, `stats`, and `submission_access` are copies that the functions keep up to date. Don't edit them by hand. If they look wrong, [rebuild them](./going-live.md#one-time-steps-for-the-december-2026-features).

**Never put a password or secret key in `settings`.** Every member's browser can read it. It has an old, unused field called `openAIAPIKey`, which should be empty.

## Teams live inside events

A team isn't its own document. Each event holds a list of its teams. Separately, each member has a list of events they signed up for.

These two lists don't update each other. That's why someone can be on a team for an event they've left, or signed up without a team. See [Weird quirks](../admin/quirks.md).

## Uploaded files

Files are in Firebase **Storage**, in three folders:

| Folder        | What's in it                                               | Who can add files     |
| ------------- | ---------------------------------------------------------- | --------------------- |
| `submissions` | Work that teams hand in                                    | That team, and admins |
| `results`     | Rubrics for in-house eliminations                          | Admins                |
| `files`       | Files returned to teams, such as January Qualifier rubrics | Admins                |

Anyone signed in is allowed to open these files if they know where to look, even though the pages only show teams their own. Don't upload anything truly private.

## How emails get sent

A function adds a document to `mail`, and something in the Firebase project picks it up and sends it. This is most likely the "Trigger Email" extension, but it isn't recorded in the code. Look under **Extensions** in the Firebase console, and write down what you find: **[FILL IN]**.

If emails stop, open `mail` and look at the newest documents. They usually say what went wrong.

## Looking after people's privacy

- Only make someone an admin if they need it. Admins can see and change everything.
- Remove admin from board members when they leave.
- Backups contain everyone's information. Don't post them in a group chat, and delete old ones.
- Never put a backup or a real member list in the repository.
- [Graduation](../admin/resetting.md#graduation) deletes the profiles of seniors and inactive members, so do it every year.
