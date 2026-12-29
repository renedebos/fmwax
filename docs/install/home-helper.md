# The home helper

The home helper is optional. You can add it any time, or never.

It is a small program on a computer at home. It lets your house see and do what it can't from the internet:

- the names of the presets saved on each WiiM's buttons 1 to 12;
- radio and other music on the bar at the bottom of your house's app, not only Spotify;
- pressing any preset from the app;
- pause, play and skip for anything (radio stations have no songs to skip);
- the volume buttons for your WiiMs in the app, and for a Denon or Marantz receiver behind one, if your house names it;
- Spotify Lossless when the app starts the music (see below).

**Lossless, with and without the helper.** A WiiM that has sat idle for some hours plays what the app starts at 320 kbps, even with Spotify Lossless switched on for that speaker. Pressing one of the WiiM's own presets makes that speaker lossless, and it stays so for everything the app starts afterwards, until it has sat idle for hours again. With the helper, the house makes that press for you when it starts a playlist that is on one of the speaker's presets. Without it, press a preset on the WiiM's remote or in WiiM Home first.

Without it, your house can't see what a WiiM has saved, so the setup page's preset steps show a **?**. Those are yours to check, by pressing the preset.

## What you need

A computer at home, on the same Wi-Fi as your WiiMs: a Mac, a Windows PC, a Linux computer or Raspberry Pi, or a Chromebook with Linux turned on. It needs **Node.js**, installed as in [Install from a terminal](terminal.md#what-you-need).

The helper starts when you sign in to that computer, and works while the computer is awake. It doesn't need to stay on: while it is off, your house simply does without it. A Raspberry Pi or other Linux computer can run it from the moment it starts.

## Set it up

On the setup page, open **Set up the home helper**. It has the steps:

1. Put your house's code on that computer: a ZIP from GitHub (from your own copy if you used the Deploy button, or as in [Install from a terminal](terminal.md#1-get-the-code)).
2. Click **Copy the command** on the setup page.
3. Open a terminal in the code's `mcp` folder, and paste the command. (In Windows' PowerShell, paste with a **right-click**.) It looks like this:

   ```
   node install/helper.js --house <your house's address> --pair <a code>
   ```

The code in the command gets the helper its key from your house, so you paste nothing else. The code works for an hour; after that, the setup page gives you a new one.

The command finds your WiiMs by itself (on a Chromebook this can take two minutes). If their names differ from the ones on the setup page, it asks which is which. Then it starts itself.

**On a Mac,** a box then asks *Allow "node" to find devices on local networks?* Click **Allow**. It only asks once, and without it the helper can't reach your WiiMs.

## Update it, or after you replace a WiiM

The helper is its own program on that computer, so **an update of your house does not update it**. To bring it up to date, do the three steps of *Set it up* again: download your house's code again (the new version), copy the command from the setup page, and run it. It replaces the old helper and starts the new one.

Do the same when you **replace a WiiM with a new one**. The helper knows each WiiM by its own id, and never takes a different WiiM for one of your rooms by itself. Running the command again is how you tell it.

## Remove it

- On the setup page, click **Remove the home helper**, while the helper is connected.
- Or, on its computer:
  - **Windows:** Settings, Apps, **fmwax home helper**, Uninstall.
  - **Mac or Linux:** in a terminal, `node ~/.fmwax-helper/remove.mjs`.

You don't need to download anything for either.
