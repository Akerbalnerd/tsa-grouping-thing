# Practice setup

This gets the site running on your own computer with a pretend database. You can't hurt the real site from here. The first time takes a while, mostly waiting for downloads.

## 1. Install the tools

| Tool             | Why                              | Where                                                   |
| ---------------- | -------------------------------- | ------------------------------------------------------- |
| Git              | Copies the code to your computer | [git-scm.com](https://git-scm.com/downloads)            |
| Node.js 24       | Runs the site                    | [nodejs.org](https://nodejs.org/)                       |
| Java 25 or newer | The pretend Firebase needs it    | [adoptium.net](https://adoptium.net/)                   |
| VS Code          | For reading and editing the code | [code.visualstudio.com](https://code.visualstudio.com/) |

Then open a terminal and install pnpm:

```sh
npm i -g pnpm@11
```

Check that everything is there. Each line should print a version number:

```sh
git --version
node --version
java -version
pnpm --version
```

## 2. Get the code

```sh
git clone https://github.com/Akerbalnerd/tsa-grouping-thing.git
cd tsa-grouping-thing
```

That's Ruzgar's copy. If the chapter has since moved the code, use the new address instead.

Now download the pieces the site depends on, and prepare the functions:

```sh
pnpm i
cd functions
pnpm i
pnpm build
cd ..
```

## 3. Switch on practice mode

In VS Code, make a new file called `.env` in the main folder, next to `package.json`. Put this one line in it:

```sh
PUBLIC_FIREBASE_EMULATORS=true
```

::: danger Don't skip this
Without that line, the site on your computer uses the **real** database. Anything you delete there is really gone.
:::

This file stays on your computer. Git is set to ignore it.

## 4. Start it

You need **two terminals**, both in the project folder. In the first one, start the pretend Firebase:

```sh
pnpm dlx firebase-tools emulators:start --project tsa-grouping-thing --import sample-emulator-data
```

Wait for "All emulators ready!" The warnings about not being signed in are fine. In the second one, start the site:

```sh
pnpm dev
```

Open [localhost:5173](http://localhost:5173). `localhost` means "this computer", so nobody else can see it.

**Check that you're in practice mode:** a bar at the bottom of the page should say "Running in emulator mode." If it's not there, stop and go back to step 3.

## 5. Sign in

1. Type any made-up address ending in `@lwsd.org`, such as `7654321@lwsd.org`, and ask for a link.
2. No email is sent. The link appears in the **first terminal**, on a line that starts with "To sign in as". Open it in the same browser.
3. Fill in the intake form with anything you like.

## 6. Make yourself an admin

1. Open [localhost:4000/firestore](http://localhost:4000/firestore). This is the control panel for the pretend Firebase.
2. Open `users`, then the email you made up.
3. Add a field called `admin`, with the type **boolean** and the value **true**.
4. Go back to the site and refresh. The Admin section appears in the sidebar.

The sample events are old and have no point values. To try anything that involves points, set them from the cog on each event on the admin Teams page.

## Stopping and starting again

Press `Ctrl+C` in each terminal to stop. Next time, you only need step 4. The pretend database goes back to the sample data every time.

## If it doesn't work

| What you see                                         | What to do                                                                                                       |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| "no longer supports Java version before 25"          | Install a newer Java, then open a new terminal                                                                   |
| `pnpm: command not found`                            | Do the pnpm step again, then open a new terminal                                                                 |
| "port taken" or "address already in use"             | It's already running in another terminal. Close that one.                                                        |
| Buttons fail with an "internal" or "not-found" error | The functions weren't prepared. Run `pnpm build` inside the `functions` folder, then restart the first terminal. |
| No "Running in emulator mode" bar                    | Check that the file is named exactly `.env`, then restart `pnpm dev`                                             |
