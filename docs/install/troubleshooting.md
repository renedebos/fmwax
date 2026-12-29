# If something goes wrong

Can't find your problem here? Please report it with [the Install problem form](https://github.com/renedebos/fmwax/issues/new/choose) on GitHub. Say which step you were on and what the screen said. Leave out your house's address, your setup key and your recovery code.

## Installing

- **GitHub's sign-up page says "Too many requests".** That's GitHub's own limit, not something you did. Wait 15 minutes, or sign up on your phone with its Wi-Fi turned off.
- **GitHub shows a settings page with a grey Save button, not Install.** Cloudflare is already connected to that GitHub account. Change nothing there. Press the Deploy button again, click the **Git account** box on the form, and choose your GitHub name. If your name is not in that list, the GitHub account is connected to *another* Cloudflare account, and one GitHub account can only be connected to one: make a new GitHub account for your house.
- **The form shows only a Git account box, or seems to end there.** First click that box (it may say "Select…") and choose your GitHub name: the rest of the form appears then. Then scroll down *inside* the form: it scrolls within its own box, apart from the page.
- **Cloudflare's page says "No URLs enabled" or "workers.dev: Disabled".** Your house's address works all the same: it is the `https://…workers.dev` line near the end of the build log.
- **Cloudflare shows "Select a repository".** That's a detour, not your house's form. Don't pick anything there. Press the Deploy button in [Start here](../../START-HERE.md#step-2-press-the-deploy-button) again: the form opens once more. Click its **Git account** box and choose your GitHub name.
- **The build failed.** Cloudflare's page shows which step failed, with its log. Copy the log into the Install problem form (link above).
  - One known cause: the two **Name your KV namespace** boxes had the same name. They must be different, for example `fmwax-house-tokens` and `fmwax-house-programs` (any two different names work). Never choose a name already in the list, even when Cloudflare fills one in for you: it belongs to something else on your Cloudflare account, and the two would mix.
- **The install command stopped** (the terminal way). Run it again. It picks up what is already done.

## Claiming your house

- **The setup key is refused, or the page says it is too short.** In Cloudflare, open **Workers & Pages**, your house, **Settings**, **Variables and Secrets**. Edit **SETUP_KEY**, paste a new password of 24 characters or more, and click **Deploy** (or **Save**, whichever it shows). The [start page](https://renedebos.github.io/fmwax/)'s **Make a new key** makes one: copy it into your note first. Then claim your house again.
  - **Installed from a terminal?** Don't change the key in Cloudflare: your computer keeps the old one, and the next update would put it back. Run `node install/door.js --new-key` instead (add `--name` if you gave your house a name).
- **The phone says the code "has been used" or is "more than five minutes old".** The square code on the setup page signs in one phone, once, within five minutes. On the computer, click **Make a new code** and point the camera at the new one.
- **The phone's camera doesn't react to the code.** Hold the phone a little further from the screen, and turn the screen's brightness up. Or use the other way, on the same page: *No camera, or the code won't read*.
- **Lost the recovery code, but still signed in somewhere:** on the setup page, click **Make a new recovery code**.
- **Lost the recovery code and every signed-in browser:** your Cloudflare account is the way back. Old sign-ins and the old code then stop working.
  - **A house from the Deploy button:** set **SETUP_KEY** again in Cloudflare (as above). On the setup page, open **Claim it again with a new setup key**, paste it, and click **Claim this house**.
  - **A house from the terminal:** run `node install/door.js --new-key` (add `--name` if you gave your house a name). It makes a new setup key and opens the page with **Claim it again with a new setup key** filled in: click **Claim this house**.

## Using it

- **Something seems off in Claude or ChatGPT.** Start a new chat. An old chat may not have your house's tools.
- **A set didn't land on your preset.** If Claude's own Spotify connector, or ChatGPT's Spotify app, is turned on, turn it off in chats with your house. Otherwise the assistant may make the playlist in the wrong place.
- **A page says the curator "last checked in" some time ago and nothing is making your set, or the setup page says "waiting over 20 minutes".** Usually your Claude or ChatGPT plan's limit has run out for now. The curator carries on when the limit resets. The setup page's **Curator** row says when it last checked in.
- **Your house misbehaves in some other way.** On the setup page, click **Check the house**.
