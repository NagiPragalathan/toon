# Making a pet with AI

The whole loop is: **describe it → get a prompt → generate the picture →
hand the file back → it becomes a pet.**

Three ways to do it, all using the same prompt underneath:

| | Where | Best for |
| --- | --- | --- |
| **Sprite Studio** | tray menu or control panel → *Make a pet* | normal use - a form, a reference-image slot, and the clean-up tools |
| **`npm run prompt`** | terminal | scripting, or asking someone else to generate the art |
| **This page** | here | reading, and copying the prompt by hand |

---

## 1. Describe the character

In Sprite Studio, type what you want and pick what kind of thing it is. From
the terminal:

```bash
npm run prompt -- "a fluffy shiba inu puppy with a blue collar"
npm run prompt -- --kind vehicle "a little red sports car with big eyes"
npm run prompt -- --kind flyer --colours "electric blue wings" "a morpho butterfly"
```

The **kind** matters more than anything else you can change. It rewrites the
row descriptions so they make sense for the character - a cat sits on its back
legs, a person sits cross-legged, a car settles on its suspension:

| Kind | For | Also sets |
| --- | --- | --- |
| `creature` | animals, monsters, anything with legs | the default |
| `human` | people, robots, anything humanoid | |
| `vehicle` | cars, trains, planes | |
| `flyer` | butterflies, birds, fairies | pair with `--movement flyer` |
| `climber` | spiders, geckos, ninjas | pair with `--movement climber` |
| `object` | food, mascots, blobs | |

### Space around each pose

The **Space around each pose** slider (`--padding`, 0-25%, default 8%) decides
how much of every cell the model is told to leave empty around the character.
It is in the prompt, so it costs nothing to raise:

```
- Padding: leave at least 15% of every cell empty as a margin on all four
  sides - about 19 px of clear space inside each 128 px cell.
- Nothing may enter that margin or touch a cell edge: no tail, ear, wing,
  antenna, paw, hat, shadow, speed line or motion blur...
```

Raise it when the last sheet came back with tails or wings crossing into the
neighbouring frame - the thing that shows up in the app as a smear beside the
pet. 8% is enough for a compact character; a long-tailed cat or a wide
butterfly is happier at 15-20%.

Padding also moves two other numbers in the prompt, so they stay consistent:
the ground line the feet stand on (100% - padding) and how much of the cell
the character fills (100% - twice the padding). In *Make a pet*, the feet line
over the picture follows it too, until you move that slider yourself.

Other options: `--colours`, `--style`, `--notes`, `--transparent`,
`--pixel-art`, `--reference`, and `--row <name>` for one row at a time.

## 2. Generate the picture

Paste the prompt into any image model - Midjourney, DALL·E, Firefly, Stable
Diffusion, Nano Banana.

**Drawing a character you already have?** Tick **I will upload a reference
picture of the character** in step 1 (`--reference` on the command line). It is
off by default, and ticking it adds a block at the top of the prompt:

```text
REFERENCE IMAGE (attached with this prompt):
- The attached picture shows the character. Copy it exactly: same colours, same
  markings, same proportions, same style, same outfit.
- Redraw that same character in every pose below. Do not invent a different one,
  and do not change its design between frames.
- Take only the character from it. Ignore its background, its pose, its framing
  and its size - the layout is set by the grid rules in this prompt.
```

Then attach that same picture in your image tool, next to the prompt. The slot
in the window is there to keep it in front of you - Toon never uploads it
anywhere. Left unticked, the prompt draws purely from your description.

The prompt asks for a **1024 × 1280 sheet, 8 columns × 10 rows of 128 px
cells**, on flat magenta, with the character facing right in every cell.

Most of it is about the grid, on purpose. A model that draws a lovely puppy
but lets the cells drift by twenty pixels produces a pack that is unusable,
so the prompt tells it who is cutting the sheet up, gives the exact pixel each
column and row starts at, and ends with a check to run before it answers:

```text
This sheet is cut up by a program, not by a person. It slices the picture into
8 x 10 equal squares and uses each square as one frame of animation, so the
grid has to be exact. Getting the grid right matters more than the drawing.

THE GRID (follow to the pixel):
- Canvas: exactly 1024 x 1280 pixels. Do not resize it, crop it, rotate it or add a border.
- Layout: a strict uniform grid of 8 columns x 10 rows, each cell exactly 128 x 128 px. Every cell is the same size.
- The columns start at x = 0, 128, 256, 384, 512, 640, 768, 896.
- The rows start at y = 0, 128, 256, 384, 512, 640, 768, 896, 1024, 1152.
- The grid starts at the very first pixel and ends at the very last one: no outer
  margin, no frame around the sheet, no gutters or gaps between the cells...
- Exactly one pose per cell, drawn inside that one cell and centred left to right in it.
- Padding: leave at least 8% of every cell empty as a margin on all four sides...
- Every pose is the same size and sits at the same place in its cell, so the
  characters line up in straight rows and straight columns across the sheet.
- CHECK BEFORE YOU FINISH: cut the finished picture into 128 px squares. You must
  get 80 squares, and each one holds either a single complete pose or nothing but
  background. If any square catches a piece of the pose beside it, or a pose is
  split across two squares, the sheet is wrong - redraw it smaller inside its cells.

BACKGROUND:
- Solid flat magenta #FF00FF everywhere, with no shadows and no gradient.
- Do not draw the grid itself: no grid lines, guide lines, boxes, borders...

THE CHARACTER:
- Drawn from a SIDE VIEW, facing RIGHT, in every single cell.
- Identical in every cell: same colours, same proportions, same line weight, same size.
- The feet (or wheels) touch an invisible ground line at 92% of the cell height...
- It fills about 84% of the cell height, centred left to right in its cell.

ROWS (top to bottom, each row is one animation read left to right):
Row 1 - IDLE, 4 frames: ...
Row 2 - WALK, 8 frames: ...
...
Row 10 - HURT, 4 frames: ...
A row with fewer frames than 8 still has all 8 cells: fill the frames from the
left and leave the unused cells on the right as plain magenta background.

STYLE: adorable, friendly, simple shapes...

IMPORTANT: please make sure it has proper grid sizes, because I am going to
split this image using the grid - so please make it a proper one. You must
follow this while creating the image.
```

That last line is there because the closing instruction is the one a model is
most likely to still be holding on to when it starts drawing - so it is the
grid, said once more in plain words.

Run `npm run prompt -- "..."` to see the whole thing, filled in for your
character.

Even so, models drift. That is what the frame lines in *Make a pet* are for:
drop the picture in and you can see immediately whether the grid landed where
the prompt asked, and the sliders line it up when it did not.

### Straightening a crooked sheet

Drifting columns are common enough that both the creator and the packer fix
them on the way in. **Straighten the grid** (on by default in step 3,
`--no-tidy` to turn it off in `npm run pack`) does two things:

* **Cuts off the border.** A margin around the artwork shifts every column
  along once the sheet is scaled onto the grid, so it is measured and removed
  first.
* **Centres each pose in its own cell**, and throws away the slivers that
  leaked in from the frame next door. Nothing is scaled or redrawn - a frame is
  only moved inside the cell it was already in - so it can straighten the
  columns but never change the drawing.

The status line says what it did: *"34 poses straightened, 6 stray bits
removed"*. If a sheet was drawn perfectly, it says nothing, because there was
nothing to do.

### Why magenta and not transparency

Most image models cannot produce an alpha channel, and the ones that claim to
leave a pale fringe around the artwork. Flat `#FF00FF` is never a colour the
character uses, so it keys out cleanly - and both Sprite Studio and the packer
remove it for you. If your model does do transparency properly, add
`--transparent`.

### If the model cannot hold the grid

Most models drift: cells misalign, the character changes colour halfway down,
a row comes back with the wrong number of frames. Generating **one row per
image** is far more reliable:

```bash
npm run prompt -- --row walk "a fluffy shiba inu puppy"
```

Do that for all ten rows (idle, walk, run, sit, sleep, grabbed, fall, greet,
dance, hurt), then drop **all ten strips together** into Sprite Studio - it
stacks them in the order you select them. Use your model's character-reference
feature (`--cref` in Midjourney, a fixed seed, "edit this image") so the
character stays the same across strips.

## 3. Turn the picture into a pet

Drop the image in and it appears with the **frame lines** drawn over it: one
box per cell, the name of the animation on each row, and a dashed line where
the feet are meant to land. Anything crossing a line is a frame that will smear
beside the pet in the app.

The sliders underneath move those lines:

| Slider | For |
| --- | --- |
| **Frames across** / **Rows down** | the model drew a different grid to the one asked for |
| **Frame size** | the sheet is a different size to 128 px cells |
| **Background removal** | some of the background survives, or too much of the pet went with it |
| **Trim between frames** | a tail or an ear spills into the next cell |
| **Feet position** | the pet floats above the floor or sinks into it |

Drag one and the lines follow immediately; the picture is re-sliced a moment
later. The tick boxes above the picture turn the lines, the row names and the
feet line on and off, and the colour swatch and thickness slider beside them
keep the lines visible against pale artwork. They are guides only - they are
drawn over the preview and never become part of the pet you save.

Then remove any leftover background (click a background pixel), check each row
in the little player, and either press **Add this pet** (in the app) or
*Download sprite.png* and *pet.json* into a new folder inside the sprite-packs
folder (in the browser).

**Or one command:**

```bash
npm run pack -- --image puppy.png --id puppy --name "Puppy" --install
```

That rescales the sheet onto the grid, removes the background, clears the soft
halo models like to add, trims any spill between cells, writes `sprite.png` and
`pet.json`, and installs it. Then: tray → *Reload sprite packs* → *Add a pet*.

Useful flags:

| Flag | For |
| --- | --- |
| `--movement flyer` | it should fly around instead of walking |
| `--movement climber` | it should climb the sides of the screen |
| `--key #FF00FF` | force a background colour instead of detecting one |
| `--tolerance 80` | the background is patchy and some of it survives |
| `--padding 15` | (on `npm run prompt`) the poses come back crowding their cells |
| `--cell-trim 6` | the frames bleed into each other (a smear beside the pet) |
| `--scale 0.7` | the art is drawn large in its cells |
| `--rows 8` | an older eight-row sheet with no dance/hurt rows |
| `--pixel-art` | keep hard pixel edges |

`npm run pack -- --help` lists them all.

## 4. What if it comes out wrong

| What you see | What to change |
| --- | --- |
| A smear or sliver beside the pet | the frames overlap in the sheet: `--cell-trim 6` now, and more *space around each pose* (`--padding 15`) next time you generate |
| A coloured halo around it | `--tolerance 80`, or `--alpha-threshold 40` |
| It moonwalks | the sheet faces left; ask the model again for "facing RIGHT" |
| It floats or sinks | the feet are not at 92% of the cell: `--anchor 0.85` |
| Frames from the wrong animation | the model reordered the rows - regenerate, or fix `row` numbers in `pet.json` |
| The frame lines do not line up with the poses | the model ignored the grid: nudge *frames across* / *rows down* / *frame size* until they do, or regenerate - the prompt tells it the exact pixel each column and row starts at |
| The columns lean or drift to the right | leave *Straighten the grid* ticked: the border is cut off and every pose is centred in its cell |
| Too big or too small | `--scale` |

The sheet format itself is in [sprite-sheets.md](sprite-sheets.md).
