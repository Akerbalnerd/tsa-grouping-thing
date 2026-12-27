# Teams

This page shows every team in every event, and lets you change all of it. When you can, get members to fix their own teams. They learn how it works, and you avoid mistakes.

## Finding things

Press `/` to jump to the search box. The button beside it has filters, such as searching by member or showing only events with too many teams.

| Team colour | What it means              |
| ----------- | -------------------------- |
| Red         | Too few or too many people |
| Green       | Full                       |
| No colour   | In between                 |

On a team, a **green name** has signed up for the event. A **white name** hasn't, so they may not belong there.

## Buttons at the top

| Button                    | What it does                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Create new event          | Adds an event                                                                                                 |
| Disable all team creation | Turns on "Lock team creation **when full**" for every event. Events that aren't full can still get new teams. |
| Lock all events           | Turns on "Lock event" for every event                                                                         |
| Compact teams             | Renumbers the teams in each event as 1, 2, 3, and so on. Use it after the eliminated teams are gone.          |
| Auto captain              | Makes the first member captain on every team without one                                                      |
| Manage Alert              | Edits the [message on the home page](#home-page-message)                                                      |
| Reset teams               | **Deletes every team and result.** Only for [the end of the year](./resetting.md).                            |

## Which lock should I use?

Click the cog on an event to find these.

| Lock                         | Join or leave the event? | Make a new team?        | Change a team? |
| ---------------------------- | ------------------------ | ----------------------- | -------------- |
| Lock team creation when full | Yes, until it's full     | Only while there's room | Yes            |
| Lock team creation           | Yes                      | No                      | Yes            |
| Lock event                   | No                       | No                      | No             |

- **After an elimination**, use "Lock team creation when full".
- **When the list of teams is final** but people may still swap, use "Lock team creation".
- **For registration**, use "Lock event".

For individual events, "Lock team creation" also stops new sign-ups, because signing up makes a team of one.

There's also a "Lock team" switch on each team, which stops changes to that one.

## Event switches

These are in the same place, and save as soon as you click them:

- **Auto-signup everyone:** shows the event to every member. It's used for rooming and Cardboard Boat, together with the next one. For rooming, it's called "Show rooming".
- **Hide in signup page:** removes the event from Edit Events. Anyone already signed up is stuck in it until an admin takes them out.
- **Online submissions:** lets teams [upload their work](./submissions.md).
- **Enable event status check-in:** see [Check-ins](./checkins.md).

## Event details

These need the **Save** button, except for the automatic lock:

- **Event description:** shown under the event's name.
- **Event points:** 0 to 5. These count toward each member's 10.
- **Min and max team size**
- **Max teams per chapter:** how many teams can go to State.
- **Deadline:** members see a countdown.
- **Lock team creation automatically at the deadline:** happens within about 15 minutes of the deadline, Pacific time. Save the deadline first.
- **Event Lead:** the board member in charge, shown to members.

**You can't rename an event.** Make a new one with the right name and delete the old one.

Events are sorted alphabetically. A `*` at the start of a name puts it first. Don't change the names `*Rooming` or `*Cardboard Boat`, because the site looks for them.

## People without a team

"People not in teams" lists everyone who signed up but has no team. You can email them all, remove one person from the event with the minus button, or remove **all of them** with the red bin.

"Create team for everyone" appears on individual events when someone who signed up is missing an entry.

## History and Undo

Every change to an event's teams is saved, whether a member or an admin made it. Click "History" on the event to see recent changes and who made them.

"Undo" puts **all** of that event's teams back to how they were before that change. Anything that happened later is undone too. You can undo an undo.

The site keeps the last 50 changes for each event and shows the latest 25.

## Returning files to a team

Use this for rubrics from the January Qualifier and State. Drag the files onto the team's card. They appear under "Files" on the team's home page.

Rubrics from our own eliminations go on the [Results page](./results.md) instead.

## Home page message

"Manage Alert" puts a message on everyone's home page. You can use [Markdown](https://www.markdownguide.org/basic-syntax/) and these codes, which turn into each member's own information:

| Type exactly this                   | Members see         |
| ----------------------------------- | ------------------- |
| <code v-pre>{{firstName}}</code>    | Their first name    |
| <code v-pre>{{lastName}}</code>     | Their last name     |
| <code v-pre>{{nationalId}}</code>   | Their national ID   |
| <code v-pre>{{washingtonId}}</code> | Their Washington ID |

For text with a copy button, use `<span class="copyable">text here</span>`. The "Counter" described in that window doesn't work at the moment.
