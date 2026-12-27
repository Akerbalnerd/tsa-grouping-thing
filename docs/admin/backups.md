# Backups

Click "Download" at the bottom of the sidebar.

![download backups](download-backups.png)

| Type     | What's in it                                                   | Use it for       |
| -------- | -------------------------------------------------------------- | ---------------- |
| **JSON** | All members, events, teams, results, and settings              | Real backups     |
| **CSV**  | Members who have events, with their events but not their teams | Reading in Excel |

Neither one includes uploaded files, event logs, or team history.

Download a JSON backup every couple of weeks in the fall, and before anything big.

::: warning These files are private
They contain every member's information. Keep them somewhere only the board and advisor can open.
:::

## Getting data back

**If teams were changed or deleted,** you don't need a backup. Use [History and Undo](./teams.md#history-and-undo).

**For anything else,** there's no "load backup" button. Someone who's comfortable with code has to read the JSON file and put the data back through Firebase. Harry used to do this. The person to ask now is on [Start here](../maintainer/start-here.md#fill-this-in-during-the-handover).

A backup only goes up to the moment you downloaded it, so anything newer is lost.
