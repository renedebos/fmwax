# fmwax

**Radio-style DJs for your WiiM speaker's preset buttons, curated by Claude or ChatGPT.**

Ask for music on your phone, in Claude or ChatGPT, and later in the fmwax app too: *"Vibe, play me 20 minutes for a quiet morning."* A few minutes later a newly created playlist starts on your WiiM. The set also stays on a preset button, so a press on the WiiM remote plays it again. Some of the DJs play endlessly, adding new songs while you listen. Two of the DJs write program notes to read with their sets.

Your house comes with **an app of its own for your phone** (iPhone and Android): a web app you add to your home screen, with no app store. It shows what's playing, your speakers and presets, and the DJs. [Start here](START-HERE.md#step-4-follow-the-setup-page) has the steps. On a tablet it can show [the TV's screens, by touch](docs/install/tv.md#on-a-tablet) instead.

It runs on your own free Cloudflare account. Nothing is shared with the author: everything is on your own accounts. [What your house keeps, and who sees it](docs/install/privacy.md) says it in full.

## What you get, level by level

You install Level 1 first, in about an hour. Everything after it is added later from your house's setup page, when you want it. **You can stop at any level and it works.**

| Level | What you get | What it needs | Time |
|---|---|---|---|
| **Level 1 · Ask a DJ** | Ask any of the twelve DJs for a set, in Claude or ChatGPT. It plays on your WiiM and stays on one preset button, Requests. Your house's own app on your phone. | Spotify Premium. Free Cloudflare and GitHub accounts. Claude or ChatGPT (a free ChatGPT account worked in our test). | about an hour |
| **Level 2 · DJ presets** | A DJ on a preset button of their own, with an hour of their songs on it from the start. For new songs, ask that DJ for a set. | Nothing more. | a few minutes per added preset |
| **Level 3 · Endless** | Your DJ presets add songs by themselves while you listen. A guest DJ preset for any DJ. Ask from the DJ pages in your house's app. | A paid plan: Claude Pro or ChatGPT Plus (or higher). | 30 to 45 minutes |
| **Extra · Home helper** | A small program on a computer at home. While it runs, your house sees what is saved on each WiiM preset, and can press them for you. | A computer at home (Mac, Windows or Linux). It helps whenever that computer is on; it need not stay on. | 15 minutes |
| **Extra · Talk** | Ask by voice in your house's app: a DJ, a preset, "more like this". | Your own OpenAI API key, paid by the minute (about 5 cents). Not part of ChatGPT Plus. | 10 to 15 minutes |
| **Extra · On your TV** | Your house as one screen on the TV, worked with its remote: presets, what's playing, the DJs, the Shelf, and About this song. Ask by voice too. | A Google TV or Android TV, with the fmwax TV app (a download) or the free TV Bro browser. Nothing to install on the house. | 15 minutes |
| **Extra · On a tablet** | The TV's screens by touch, on an iPad or an Android tablet: presets, what's playing with its cover large, the DJs with a box to type your ask, the Shelf, and volume buttons. | Nothing more. Sign the tablet in as you would a phone, then choose the tablet look. | 2 minutes |

The extras can be added at any level.

## Install it

Read **[Start here](START-HERE.md)** first. It takes about an hour, nearly all of it in your browser (the last step is in the Spotify and WiiM Home apps). Then begin at the start page, which makes your house's setup key and has the Deploy button:

**[Open the start page](https://renedebos.github.io/fmwax/)**

No GitHub account? [Install from a terminal](docs/install/terminal.md) instead.

## Help

- **Stuck while installing?** See [If something goes wrong](docs/install/troubleshooting.md), or tell us with the **Install problem** form under [Issues](https://github.com/renedebos/fmwax/issues/new/choose). You can also send a message, as [the tester note](docs/install/tester-note.md) says.
- **Had enough?** [Remove your house](docs/install/remove.md) takes it all away again, step by step.
- **A security problem?** Please report it privately, as [SECURITY.md](.github/SECURITY.md) says, never in a public issue.

## For developers

What is in this repository:

- `mcp/`: the house, a Cloudflare Worker with its pages, its connector for Claude and ChatGPT, and the install command (`mcp/install/door.js`).
- `helper/`: the optional home helper, a small program for a computer at home that reads the WiiMs.
- `docs/install/`: the install pages, the curator's notes, the secrets, and the note for testers.
- `docs/house-rules.md`: the source of the app's House rules page. Read the rules in your house's app (the **Speakers** tab, then **House rules**), where each house sees its own; this file carries marks the app fills in, and notes on the author's own house.
- `art/covers/`: the DJs' faces.
- `tools/tv/shell/`: the fmwax TV app's code.
- `docs/index.html`: the start page.
- `wrangler.jsonc`, `package.json`, `.dev.vars.example`: what the Deploy button reads.

fmwax is a hobby project. It is not an official WiiM product, and it is not made, endorsed or supported by WiiM, Spotify, Anthropic or OpenAI.

This repository is a copy, made by a script from the author's own repository. A change made here directly is not kept: please suggest it in an issue instead.

MIT licence: [LICENSE](LICENSE).

**Album reviews from Irie Ites.** The New Arrivals DJ reads the review feed of [Irie Ites](https://www.irieites.de), a German reggae magazine, once a week. Its terms allow private, non-commercial use. The MIT licence covers this code, not their site: to run fmwax commercially, ask Irie Ites first, or take the `reggae` source out of `mcp/arrivals-more.js`.
