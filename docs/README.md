# Toon documentation

Start here. The root [README](../README.md) has the short version.

## For using it

* **[Installing and building](installation.md)** - running from source, and
  building installers for Windows, macOS and Linux.
* **[Using Toon](configuration.md)** - the control panel, the cursor tools,
  fights, every setting, and where the files live.
* **[Troubleshooting](troubleshooting.md)** - a grey rectangle, a pack that
  will not load, a pet that moonwalks.

## For making pets

* **[Making a pet with AI](ai-prompt.md)** - describe a character, get the
  prompt, and turn the picture that comes back into a pet.
* **[Sprite packs](sprite-sheets.md)** - the sheet format, every `pet.json`
  field, and how to install a pack.

The same prompt is built into **Sprite Studio** (tray menu, or the control
panel's *Make a pet*), which also removes the background and exports a
ready-made pack. From a terminal: `npm run prompt` and `npm run pack`.

## For working on it

* **[How Toon works](architecture.md)** - the overlay-per-monitor design,
  click-through, the state machine, and how to add a behaviour.
* **[The landing page](../site/README.md)** - the Next.js site in `site/`:
  how it plays the real sprite sheets, where the download links come from,
  and how to deploy it to Vercel.

## Quick map

| I want to... | Go to |
| --- | --- |
| Install it on another machine | [installation.md](installation.md) |
| Make my own pet with AI | [ai-prompt.md](ai-prompt.md) |
| Understand `pet.json` | [sprite-sheets.md](sprite-sheets.md) |
| Change the default size or speed | [configuration.md](configuration.md) |
| Make two pets fight | [configuration.md](configuration.md) |
| Make a pet that flies or climbs | [sprite-sheets.md](sprite-sheets.md) |
| Fix a pack that will not load | [troubleshooting.md](troubleshooting.md) |
| Add a new animation or behaviour | [architecture.md](architecture.md) |
| Change the download links on the website | [../site/README.md](../site/README.md) |
