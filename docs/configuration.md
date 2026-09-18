# Using Toon

Everything is controlled from two places: the **control panel** (the floating
card, or its arrow handle in the corner) and the **tray icon**. This page is
what each thing does, and where it ends up on disk.

## Playing with the pets

| Action | Result |
| --- | --- |
| Click a pet | says hello, or wakes a sleeping one |
| Double-click | waves |
| Drag and release | picks it up and throws it - it falls, bounces, and never leaves the screen |
| Right-click | a menu for that one pet |
| Hover | the pet stops what it is doing and looks at your cursor, so it is easy to grab |
| Leave them alone | pets that wander near each other say hello, dance, chase, or (for a flyer) circle the other one - every half-minute or so, not constantly |
| Add several | they spread out: each starts off in its own direction, heads back towards the middle when it reaches a side, and steps around anyone in its way rather than through them |
| Let one reach the side | it stops with all of itself still on screen, looks over the edge, then turns round - or walks onto your next monitor if there is one |
| Watch a climber | it laps the screen corner by corner, then jumps, webs the ceiling and swings across on a rope that really sags and swings - the web is only there while it is being used |

## The control panel

Open or hide it from the tray menu (*Control panel*). The **›** button folds
it down to a small arrow handle in the corner; clicking the handle opens it
again. Drag it by its header to move it.

### Your cursor

Three tools. The chosen one changes what your mouse pointer becomes while it
is over a pet, and what a click does:

| Tool | Pointer | Click on a pet |
| --- | --- | --- |
| **Hand** | grab cursor | pick up, drag, throw; click to say hello |
| **Slap** | an open hand | smacks the pet sideways - it slides off dazed |
| **Hammer** | a mallet | flattens it into the floor with a squash |

The pointer only changes while it is over a pet: everywhere else the desktop
keeps its own cursor and your clicks go straight through.

### Make them

**Dance**, **Wave**, **Sit** and **Sleep** are instant commands. They apply to
whichever pet is selected in *On screen* below - or to all of them.

### Add or remove, and On screen

The first list adds and removes pets by kind. The second lists the pets
actually on screen: click one to aim the buttons above at it, or **×** to send
that one away.

### Make a pet

Opens the creator window: describe a character, copy the prompt into an image
model, drop the picture back in, and it is installed and on screen. Tick **I
will upload a reference picture of the character** (off by default) when you
are drawing a character you already have, and the prompt tells the model to
copy it rather than invent one. The **space
around each pose** slider in step 1 sets how much of each cell the AI must
leave empty around the character, and is written into the prompt.

The dropped picture is straightened - the border cut off, each pose centred in
its cell - and shown with the frame lines over it. Six sliders (frames across,
rows down, frame size, background removal, trim between frames and feet
position) move the lines and re-slice the sheet as you drag, and the bar above
the picture turns the lines off or changes their colour and thickness. Full
walkthrough in [ai-prompt.md](ai-prompt.md).

### Fight

Pick two pets from the drop-downs and press **Start the fight**. They walk up
to each other, trade half a dozen hits - the one being hit is flung back,
squashed and dazed - and the winner finishes with a dance. Picking either of
them up, or sending one away, calls it off. If the two are on different
monitors, the second is brought across first.

### Settings

Size, energy, pause, whether pets can be thrown, and whether they may walk onto
your other monitors.

## The tray menu

Everything in the panel, plus: adding and removing pets, *Make a pet...*,
*Reload sprite packs* after you have added one by hand, *Sprite Studio* (the
same creator as a page in your browser), the sprite-packs folder, *Start Toon
at login* (Windows and macOS), and *Quit*.

## Where things live

| Platform | User data folder |
| --- | --- |
| Windows | `%APPDATA%\Toon\` |
| macOS | `~/Library/Application Support/Toon/` |
| Linux | `~/.config/Toon/` |

Inside it:

```
settings.json   your settings
pets/           your own sprite packs
```

## settings.json

```json
{
  "pets": ["cat"],
  "scale": 0.75,
  "speed": 1,
  "tool": "hand",
  "throwEnabled": true,
  "crossDisplays": true,
  "paused": false,
  "launchAtLogin": false,
  "panelVisible": true,
  "panelCollapsed": false
}
```

| Key | Default | What it does |
| --- | --- | --- |
| `pets` | `["cat"]` | which packs are on screen; saved whenever a pet is added or removed, so they come back after a restart |
| `scale` | `0.75` | size multiplier, `0.25`-`3` |
| `speed` | `1` | how fast pets move and how quickly they get bored, `0.2`-`4` |
| `tool` | `"hand"` | the cursor tool: `hand`, `slap` or `hammer` |
| `throwEnabled` | `true` | released pets keep the velocity you flung them with |
| `crossDisplays` | `true` | pets walk onto neighbouring monitors instead of turning back |
| `paused` | `false` | freeze everything (dragging still works) |
| `launchAtLogin` | `false` | Windows and macOS only - see [installation.md](installation.md) for the Linux equivalent |
| `panelVisible` | `true` | show the control panel |
| `panelCollapsed` | `false` | the panel is folded down to its arrow handle |

The file is written a fraction of a second after a change, and again on quit.
It is safe to edit by hand while the app is **not** running. Out-of-range
values are clamped and nonsense values fall back to the default, so a bad edit
can never stop the app from starting.

## Environment variables

Useful for testing without disturbing your saved settings. They apply to one
run and are not written back.

| Variable | Example | Effect |
| --- | --- | --- |
| `TOON_PETS` | `TOON_PETS=dog,butterfly` | start with these packs |
| `TOON_SCALE` | `TOON_SCALE=1.5` | override the size |
| `TOON_SPEED` | `TOON_SPEED=2` | override the energy |
| `TOON_LOG_LEVEL` | `TOON_LOG_LEVEL=debug` | `error`, `warn`, `info` (default) or `debug` |

```bash
TOON_PETS=butterfly TOON_SCALE=1.5 TOON_LOG_LEVEL=debug npm start
```

## Battery and CPU

Toon is built to sit on a laptop all day. Pets are redrawn as rarely as the
scene allows - three times a second for a sleeping pet, thirty while one is
walking, sixty only while you are dragging - and only the pixels that changed
are repainted. An empty or paused screen stops repainting altogether, and the
frame rate drops a notch while the machine is on battery.

## Secrets

Toon has no accounts, no network calls and no secrets to configure. If you add
a feature that needs one, put it in a `.env` file and read it through
[`configService`](../src/main/config/configService.js) rather than inline in
the source.
