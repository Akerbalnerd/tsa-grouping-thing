# How the site works

## The big picture

Think of a restaurant:

| Part              | In the restaurant         | What it is here                                                                                               |
| ----------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **The website**   | The dining room and menus | The pages people see and click. They're delivered by **Cloudflare** and run in each person's browser.         |
| **The database**  | The order book            | Members, events, and teams, stored in **Firebase**.                                                           |
| **The functions** | The kitchen               | Small programs that run on **Firebase**. Pages ask them to do things that need checking, like joining a team. |
| **The rules**     | The "staff only" signs    | A list, also in **Firebase**, of who may read or change what.                                                 |

The website and the Firebase parts are put online **separately**. That's the most common cause of confusion after an update, so remember it.

```txt
   Your browser                          Firebase
  ┌─────────────┐   reads live data   ┌──────────────────┐
  │ The website │ ◄────────────────── │ Database + files │
  │   (pages)   │                     │  (rules decide   │
  │             │   "join this team"  │   who can look)  │
  │             │ ──────────────────► │ Functions        │
  └─────────────┘                     └──────────────────┘
        ▲
        │ sends the pages
   Cloudflare
```

## What happens when someone clicks "Create Team"

1. The page asks a function called `createTeam` to make a team.
2. The function checks everything. Is the event locked? Is it full? Is this person already on a team?
3. If it's fine, the function saves the team in the database. It also writes a line in the event log.
4. Every open copy of the page is watching the database, so the new team appears for everyone within a moment.

Members can't change teams in the database themselves, because the rules forbid it. They always go through a function, so even someone who knows how to use the browser's developer tools can't skip the checks.

Admins are trusted more. The rules let admin pages change events and members directly.

## How signing in works

There are no passwords. A member types their school email, and Firebase emails them a link. Clicking it signs them in. The first time, they fill in the intake form.

Being an admin is stored in two places that need to match: a switch on the member's record, and a hidden stamp on their sign-in. Use the **Admin** switch on the [Members page](../admin/members.md), which sets both.

## Words you'll run into

| Word                  | What it means                                                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**             | A board member or advisor with full control of the site.                                                                            |
| **Branch**            | A separate line of work in the code, so you can try something without touching the main version. The main version is called `main`. |
| **Commit**            | A saved step in the code's history, with a short message saying what changed.                                                       |
| **Deploy**            | Putting a new version online for everyone.                                                                                          |
| **Emulator**          | A pretend Firebase that runs on your own computer, for practice.                                                                    |
| **Firestore**         | Firebase's database. It holds **collections** (like folders), which hold **documents** (like index cards).                          |
| **Fork**              | Someone's own copy of a GitHub repository.                                                                                          |
| **Function**          | A small program that runs on Firebase's computers instead of in the browser.                                                        |
| **Pull request (PR)** | A request to add your branch to the main version, where people can look it over first.                                              |
| **Repository (repo)** | The project's folder of code, with its full history, stored on GitHub.                                                              |
| **Route**             | A page's address. `/admin/members` is a route.                                                                                      |
| **Terminal**          | The app where you type commands. It's called Terminal on a Mac and PowerShell on Windows.                                           |

## The tools it's built with

You don't need to learn all of these. This is so you can recognize the names and search for them.

| Tool                                                | What it does here                                                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Svelte](https://svelte.dev/tutorial) and SvelteKit | Build the pages. Files ending in `.svelte` are pages or pieces of pages. Svelte's own tutorial is the best place to start learning. |
| TypeScript                                          | The programming language. Files end in `.ts`.                                                                                       |
| Tailwind                                            | Styling. It's the long lists of words like `mb-4 text-xl` inside `class="..."`.                                                     |
| [Firebase](https://firebase.google.com/docs)        | Sign-in, database, file storage, and functions                                                                                      |
| Cloudflare                                          | Hosts the website                                                                                                                   |
| pnpm                                                | Downloads the code other people wrote that this site uses                                                                           |
| Sentry                                              | Collects error reports from the live site                                                                                           |
| VitePress                                           | Turns this `docs` folder into the documentation website                                                                             |
