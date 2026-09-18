# Sprite packs

A **sprite pack** is a folder with two files:

```
my-pet/
├── sprite.png   the sheet
└── pet.json     what is on the sheet
```

Toon loads packs from two places:

| Location | Purpose |
| --- | --- |
| `assets/pets/` inside the app | the four packs that ship with Toon |
| `<user data>/pets/` | your own packs (tray → *Open the sprite packs folder*) |

A pack in the user folder with the same `id` as a bundled one replaces it, so
you can swap out the default cat without touching the app.

## The sheet

`sprite.png` is a uniform grid. **One row = one animation**, read left to
right. The default geometry is:

* 8 columns × 10 rows
* 128 × 128 px per cell
* 1024 × 1280 px total
* transparent background

Rows, in order - this order is fixed:

| Row | Animation | Frames | FPS | Loops | What it shows |
| --- | --- | --- | --- | --- | --- |
| 1 | `idle` | 4 | 6 | yes | standing still, breathing, occasional blink |
| 2 | `walk` | 8 | 10 | yes | a full walk cycle, moving to the right |
| 3 | `run` | 6 | 14 | yes | a faster run cycle, moving to the right |
| 4 | `sit` | 4 | 5 | yes | sitting on its back legs, tail moving |
| 5 | `sleep` | 4 | 3 | yes | curled up asleep, slow breathing |
| 6 | `grabbed` | 2 | 6 | yes | dangling in mid-air while held, legs loose |
| 7 | `fall` | 2 | 8 | yes | falling, legs spread, startled face |
| 8 | `greet` | 6 | 10 | **no** | waves a front paw, then stops on the last frame |
| 9 | `dance` | 8 | 12 | yes | dancing on the spot, paws in the air |
| 10 | `hurt` | 4 | 12 | yes | dazed after being hit: squashed, stars overhead |

Cells beyond a row's frame count are ignored, so a 2-frame row can leave six
empty cells.

**Eight-row sheets still work.** If the sheet has no `dance` or `hurt` row,
those animations fall back to `greet` and `idle` respectively - so a pack made
before those rows existed keeps working, it just reacts more mildly.

Three rules matter more than the rest:

* **Keep each pose inside its cell.** Image models routinely let a tail or an
  ear cross the boundary, and it shows up in the app as a smear beside the pet.
  The prompt asks for an empty margin inside every cell (the *space around each
  pose* slider, `--padding`), and `npm run pack` trims a few pixels from every
  cell edge afterwards.
* **Straight columns matter more than pretty art.** A sheet whose poses drift
  across their cells animates as a pet that jitters. Both the creator and the
  packer straighten what they are given - the border is cut off and each pose
  is centred in its cell ([`tools/lib/grid-tidy.js`](../tools/lib/grid-tidy.js),
  `--no-tidy` to leave a sheet exactly as drawn).
* **Always face right.** Toon mirrors the sprite when a pet walks left. A pet
  drawn facing left will moonwalk.
* **Keep the feet at the same height in every frame** - 92% of the cell height
  by default. This is the `anchor` in `pet.json`; if the feet wander, the pet
  bobs up and down through the floor. The dashed feet line in *Make a pet*
  shows exactly where that height falls, and the *feet position* slider moves
  it.

## `pet.json`

Every field is optional except being valid JSON - anything missing falls back
to the table above.

```json
{
  "id": "cat",
  "name": "Cat",
  "author": "you",
  "sheet": "sprite.png",
  "frame": { "width": 128, "height": 128 },
  "grid": { "columns": 8, "rows": 10 },
  "scale": 1,
  "movement": "ground",
  "anchor": { "x": 0.5, "y": 0.92 },
  "hitbox": { "width": 0.62, "height": 0.68 },
  "pixelArt": false,
  "animations": {
    "idle":    { "row": 0, "frames": 4, "fps": 6,  "loop": true },
    "walk":    { "row": 1, "frames": 8, "fps": 10, "loop": true },
    "run":     { "row": 2, "frames": 6, "fps": 14, "loop": true },
    "sit":     { "row": 3, "frames": 4, "fps": 5,  "loop": true },
    "sleep":   { "row": 4, "frames": 4, "fps": 3,  "loop": true },
    "grabbed": { "row": 5, "frames": 2, "fps": 6,  "loop": true },
    "fall":    { "row": 6, "frames": 2, "fps": 8,  "loop": true },
    "greet":   { "row": 7, "frames": 6, "fps": 10, "loop": false },
    "dance":   { "row": 8, "frames": 8, "fps": 12, "loop": true },
    "hurt":    { "row": 9, "frames": 4, "fps": 12, "loop": true }
  }
}
```

| Field | Meaning |
| --- | --- |
| `id` | folder-safe name; also the pack's identity. Defaults to the folder name |
| `name` | what the tray menu shows |
| `sheet` | image file inside the pack folder |
| `frame` | size of one cell in the sheet |
| `grid` | how many cells the sheet has |
| `scale` | the pack's natural size, multiplied by the user's size setting |
| `movement` | `ground` (walks along the bottom), `climber` (also climbs the sides and crosses the ceiling) or `flyer` (drifts through the air, ignoring gravity) |
| `anchor` | where the pet stands inside its cell, as a 0-1 fraction. `y: 0.92` puts the feet at 92% of the cell height |
| `hitbox` | clickable area as a fraction of the drawn sprite, measured up from the feet |
| `pixelArt` | `true` turns off image smoothing, so pixel art stays crisp |
| `animations` | per-row overrides; `row` is 0-based |

Values outside a sensible range are clamped rather than rejected, and a pack
whose `pet.json` cannot be parsed is skipped with a message in the console -
the other packs still load.

## How a pack moves

`movement` changes the behaviour, not the artwork - the same ten rows are used
either way, they just mean slightly different things:

| Mode | Uses the floor | What `walk` / `run` show | Ships as |
| --- | --- | --- | --- |
| `ground` | yes | walking, driving or hopping | Cat, Dog, Person, Car, Blob |
| `climber` | and the walls and ceiling | crawling; the sprite is rotated to match the surface | Spider |
| `flyer` | only to perch | flying slowly / darting | Butterfly |

Every one of those packs is a worked example of a character kind from the
creator, so you can watch a car or a spider through all ten rows before
generating your own.

A climber walks off the end of the floor and carries straight on up the side
of the screen, round the top and back down the other side. A flyer ignores
gravity, drifts between points with a fluttering wander, and catches itself in
mid-air if you throw it.

A `climber` also laps the screen on a thread of silk and hangs off it, which
uses the `grabbed` row for the hanging pose - so it is worth drawing that row
properly for a climbing character.

When you generate art, match the kind to the mode: `--kind climber` with
`--movement climber`, `--kind flyer` with `--movement flyer`.

## Making one

1. **Describe it.** Sprite Studio (tray or control panel → *Make a pet*) turns
   a description into the prompt; so does `npm run prompt -- "..."`.
2. **Generate the art** with any image model.
3. **Clean it up**: drop the picture into Sprite Studio, line the frame lines
   up with the sliders, remove the background, check each row in the preview.
4. **Export** `sprite.png` and `pet.json` - or skip steps 3 and 4 entirely with
   `npm run pack -- --image <file> --id <name> --install`.
5. **Install**: control panel → *Pets folder*, make a folder named after your
   pack id, drop both files in.
6. **Reload**: tray → *Reload sprite packs*, then add it from the panel.

The whole walkthrough, with the options for each step, is in
[ai-prompt.md](ai-prompt.md).

Drawing by hand works just as well - any tool that exports a PNG grid will do.

## Different sizes

Nothing is hard-coded to 128 px. A pack can use 64 × 64 cells (pixel art) or
256 × 256 (high-DPI art); set `frame` and `grid` to match the sheet and Toon
slices it accordingly. `scale` then brings it back to a sensible on-screen
size: a 256 px sheet usually wants `"scale": 0.5`.

You can also add rows beyond the ten: set `grid.rows` higher and point an
animation's `row` at one of them. Extra rows Toon does not know about are
simply never drawn.
