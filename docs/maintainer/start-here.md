# Start here

You're taking over the website your TSA chapter relies on. You don't need to be a web developer to look after it. Most of the job is done by clicking around the site, and small text changes are easier than they look.

## What the job is

| How often                         | What you do                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Through the year                  | Help board members with the site, following the [year timeline](../admin/timeline.md)                                |
| Every couple of weeks in the fall | [Download a backup](../admin/backups.md)                                                                             |
| Now and then                      | Fix wording, change a setting, or look into a problem                                                                |
| Every summer                      | [Reset the site](../admin/resetting.md) and do the [yearly updates](./making-changes.md#things-to-update-every-year) |

## Three rules that keep you out of trouble

1. **Practice on a copy.** Follow the [practice setup](./setup.md) before you run the code. Without it, your computer talks to the real database.
2. **Download a backup before anything big.** That includes resetting, graduating, or deleting an event. There is no button to load a backup back in, so be careful even with one.
3. **Never put passwords or student information in the code.** The code is public on GitHub, and old versions stay visible after you delete them.

## Fill this in during the handover

::: warning The blanks matter
These couldn't be confirmed when this guide was written. The outgoing maintainer should fill them in while they are still easy to reach. Write names and roles only, **never passwords**. This page is public.
:::

| Account                                  | What it's for                                           | Who controls it                                                      |
| ---------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------- |
| GitHub, `HarryAllen1/tsa-grouping-thing` | The code the live site is built from                    | Harry Allen's account. People who can approve changes: **[FILL IN]** |
| GitHub, `Akerbalnerd/tsa-grouping-thing` | Ruzgar's copy (a "fork"), where newer changes were made | Ruzgar's account                                                     |
| Firebase, project `tsa-grouping-thing`   | Sign-in, the database, uploaded files, and emails       | **[FILL IN]**                                                        |
| Cloudflare                               | Shows the website to visitors                           | **[FILL IN]**                                                        |
| The `jhstsa.org` address                 | The web address and the `noreply@jhstsa.org` emails     | **[FILL IN]**                                                        |
| Sentry, `harry-allen/tsa-grouping-thing` | Collects error reports from the live site               | **[FILL IN]**                                                        |
| Whoever pays any bills for these         | Keeping the site running                                | **[FILL IN]**                                                        |

**Who to ask for help:** **[FILL IN]**

### Handover checklist

- [ ] You can sign in to the site, and you're an admin on it.
- [ ] You can open the Firebase project at [console.firebase.google.com](https://console.firebase.google.com/).
- [ ] You can open the Cloudflare account.
- [ ] You can get changes into the GitHub repository the live site is built from.
- [ ] At least two people can get into every account, so nobody is a single point of failure.
- [ ] The accounts belong to a chapter or advisor email, not to a student who is graduating.
- [ ] The blanks above are filled in.
- [ ] You did the [practice setup](./setup.md) once while the last maintainer could still help.
- [ ] You know which newer features are live. See [Which version is live?](./going-live.md#which-version-is-live)

::: danger School emails stop working
Students lose their `@lwsd.org` address after they graduate. Move any account that depends on one before then.
:::

## Your first week

1. Use the site as a member would. Look at every page in the sidebar.
2. Read [How the site works](./how-it-works.md). It takes about ten minutes.
3. Do the [practice setup](./setup.md) and break things on purpose. Nothing there is real.
4. Make one tiny change, such as a word on a page, by following [Making changes](./making-changes.md).
5. Skim [Weird quirks](../admin/quirks.md), so that they don't surprise you later.

## Using an AI assistant

Much of the recent work on this site was done with Claude. If you use an AI assistant, point it at this `docs` folder first, tell it to work on the practice copy, and ask it to explain each change in plain words. You're still the one who decides what goes live.
