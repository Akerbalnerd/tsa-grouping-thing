# Resetting the site

Do this in the summer, once the year is completely over. There are two parts, and you need both. You can do them in either order.

::: danger You can't undo either of these
[Download a JSON backup](./backups.md) first, and check that the file opens.
:::

## Part 1: reset the teams

On the admin Teams page, click the red "Reset teams" button and answer the questions. It downloads another backup as it goes.

![red reset button](reset-system-button.png)

| Cleared                                                                | Kept                                                     |
| ---------------------------------------------------------------------- | -------------------------------------------------------- |
| All teams and rooms                                                    | The events, with their points, sizes, and descriptions   |
| All results                                                            | Submission instructions                                  |
| The home page message                                                  | Members, and the events they chose (Part 2 clears those) |
| "Lock event", "Lock team creation when full", and "Online submissions" | "Lock team creation", deadlines, and the automatic lock  |
| Rooming and Cardboard Boat are hidden                                  | Uploaded files                                           |

### Finish these by hand

The reset misses a few things:

- [ ] Turn off **"Lock team creation"** on every event. Otherwise nobody can make a team in the fall.
- [ ] Clear or change old **deadlines**, and turn off their automatic lock.
- [ ] Delete old uploads under **Storage** in the Firebase console: the `submissions`, `results`, and `files` folders. The confirmation message says the reset does this, but it doesn't.
- [ ] Take down the [State Schedule](./state-schedule.md).

## Graduation

This is Part 2. On the admin Members page, click the red "Graduate" button and type `graduate`.

**It deletes the profiles of:**

- all seniors
- everyone who has no events

**For everyone else, it:**

- moves them up a grade
- clears their events, Washington ID, and Random switch
- unlocks their account, events, and rooming
- makes them fill in the intake form again

::: warning Admins without events are deleted too
That includes advisors, and maybe you. Before you start, give anyone you want to keep at least one event, and make sure their grade isn't 12.
:::

It doesn't clear who has paid dues. See [Tracking dues](./dues-and-reminders.md#tracking-dues). Also switch off "Lock all accounts", or members can't correct their details later.

**Don't click it twice.** Members' events are cleared the first time, so a second click would delete everyone.
