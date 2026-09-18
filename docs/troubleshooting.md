# Troubleshooting

Run `TOON_LOG_LEVEL=debug npm start` first - most problems print a line saying
exactly what was skipped and why.

## Nothing appears

**No pets, no paw icon.** The app quit on startup. Check the console:

* `another copy of Toon is already running` - it is, look for the paw icon, or
  end the `Toon` / `electron` process and start again.
* On Linux: you need a tray/app-indicator. GNOME requires the *AppIndicator
  and KStatusNotifier Item Support* extension.

**Paw icon, but no pets.** Open the tray menu:

* If *Add a pet* says "No sprite packs found", the bundled packs are missing -
  run `npm run assets` from source, or reinstall.
* If a pet count is shown but you cannot see anything, the pets may be on
  another monitor. *Send a pet away* → *All of them*, then *Add a pet*: new
  pets appear on the monitor your cursor is on.

## A grey or black rectangle covers the screen

Transparency is not working.

* **Linux:** you need a compositing window manager. Enable compositing (Xfce:
  Settings → Window Manager Tweaks → Compositor) or use a desktop that
  composites by default, like GNOME or KDE Plasma.
* **Windows:** make sure transparency effects are on (Settings →
  Personalisation → Colours → Transparency effects).
* If it happens only after a driver update, start with `--disable-gpu` to
  confirm it is the GPU stack:
  `npx electron-forge start -- --disable-gpu`.

## I cannot click my desktop any more

The overlay is stuck holding the mouse. It should release within a frame of
the cursor leaving a pet; if it does not, it is a bug - please note what you
were doing. To get out of it immediately: quit Toon from the tray menu, or end
the `Toon` process.

Pausing (tray → *Pause*) does **not** release the mouse, because you can still
drag a paused pet. *Send a pet away* → *All of them* does.

## My sprite pack does not show up

The console prints one line per skipped pack.

| Message | Fix |
| --- | --- |
| `skipping sprite pack ...: ENOENT` | the folder has no `pet.json`, or `sheet` points at a file that is not there |
| `pet.json must contain a JSON object` | the file is not valid JSON - a trailing comma is the usual culprit |
| `invalid pack id "..."` | use letters, digits, `-` and `_` only |
| `invalid sheet path "..."` | `sheet` must be a file inside the pack folder |

After fixing it, tray → *Reload sprite packs*. If the pack loads but nothing
is drawn, check `unknown sprite pack requested` in the console - that means the
`id` in `pet.json` does not match what is registered.

## A smear or sliver beside a custom pet

The frames in the sheet overlap: the model let a tail or an ear cross into the
next cell, so Toon draws a slice of the neighbouring frame too. Re-import with
a bigger trim:

```bash
npm run pack -- --image sheet.png --id mypet --cell-trim 6 --install
```

## A coloured halo around a custom pet

Image models often add a soft glow that is invisible in the sheet and obvious
on a desktop. Raise the clean-up:

```bash
npm run pack -- --image sheet.png --id mypet --tolerance 80 --alpha-threshold 40 --install
```

In Sprite Studio, raise *Background tolerance* and click the halo colour.

## A flying or climbing pet just walks

`movement` is missing from its `pet.json`. Either re-import with
`--movement flyer` / `--movement climber`, or add the line by hand:

```json
"movement": "flyer"
```

## The fight button does nothing

It needs two different pets chosen in the two drop-downs. If one of them is
picked up or sent away the fight is called off, and if the two are on
different monitors the second is brought across first.

## The pet looks wrong

| Symptom | Cause |
| --- | --- |
| Walks backwards / moonwalks | the sheet is drawn facing left. Toon expects every frame to face **right** |
| Sinks into the floor or floats | `anchor.y` does not match where the feet are in the cell (default `0.92`) |
| Bobs up and down while walking | the feet are at different heights in different frames |
| Blurry | pixel art with `"pixelArt": false`. Set it to `true` |
| Frames from the wrong animation | `row` numbers in `pet.json` do not match the sheet; rows are 0-based |
| No dance, or no reaction to the hammer | the sheet has only eight rows; those animations fall back to `greet` and `idle` |
| Jumps between cells | `frame.width` / `frame.height` do not match the real cell size |
| Magenta fringe around the edges | raise the tolerance in Sprite Studio and key the background out again |

## Pets do not cross to my second monitor

* Check tray → *Can walk onto other monitors* is ticked.
* The monitors must be adjacent in the OS layout. Toon looks for a monitor
  whose work area contains the point just past the edge the pet walked off, so
  a gap or an offset in the arrangement blocks the handoff, and the pet turns
  around.

## macOS asks for Screen Recording permission

Toon records nothing. The prompt comes from the window level the overlay uses
to float above full-screen apps. Denying it is fine - pets will simply hide
behind full-screen windows.

## macOS says the app is damaged

An unsigned app downloaded from the internet. Right-click **Toon.app** →
*Open* → *Open*. See [installation.md](installation.md) for signing.

## A pet is hard to click

Pets stop and look at you when the cursor is over them, and the hover keeps
hold of a pet within a small grace margin, so this should be rare. If it still
happens, the pack's clickable area is too small for its artwork: `hitbox` in
`pet.json` is a fraction of the drawn sprite, measured up from the feet, so
raise `hitbox.width` and `hitbox.height` towards `1`.

## Pets stop moving when I am using another app

They should not - background throttling is disabled for the overlays. If you
see it, note your platform and GPU; it usually means the window was treated as
occluded.
