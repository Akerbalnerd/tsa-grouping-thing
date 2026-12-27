# JHS TSA Teaming Site

This is the website the Juanita High School TSA chapter uses to form teams, run eliminations, and get ready for the State Conference. The live site is [teaming.jhstsa.org](https://teaming.jhstsa.org).

**Taking over the site?** Read [Start here](docs/maintainer/start-here.md) first. It assumes you know little or nothing about web development.

**Just using the site?** Read the guide at [docs.teaming.jhstsa.org](https://docs.teaming.jhstsa.org/).

## Before you run anything

> [!WARNING]
> `pnpm dev` on its own connects to the **real** database, with real students' information. Follow the [practice setup](docs/maintainer/setup.md) so that nothing you try can affect the live site.

## Quick start

For people who have done this before. Everyone else should use the [step-by-step version](docs/maintainer/setup.md).

You need Node.js 24, pnpm 11, and Java 25 or newer.

```sh
pnpm i
cd functions && pnpm i && pnpm build && cd ..
echo "PUBLIC_FIREBASE_EMULATORS=true" > .env
```

Then run these in two separate terminals:

```sh
pnpm dlx firebase-tools emulators:start --project tsa-grouping-thing --import sample-emulator-data
```

```sh
pnpm dev
```

## The guides in this repository

| Guide                                                       | What it answers                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| [Start here](docs/maintainer/start-here.md)                 | What am I taking over, and what do I need from the last maintainer? |
| [How the site works](docs/maintainer/how-it-works.md)       | What are the parts, and what do the words mean?                     |
| [Practice setup](docs/maintainer/setup.md)                  | How do I run it safely on my computer?                              |
| [Making changes](docs/maintainer/making-changes.md)         | How do I change something, and where is it?                         |
| [Going live](docs/maintainer/going-live.md)                 | How does a change reach the real site, and how do I undo it?        |
| [Where everything is](docs/maintainer/code-map.md)          | Which file does what?                                               |
| [The data](docs/maintainer/data.md)                         | What is stored, and who can see it?                                 |
| [When something breaks](docs/maintainer/troubleshooting.md) | What do I check first?                                              |
