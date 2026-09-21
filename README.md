# Toon

Cute animated pets that live on your desktop. They walk around, sit, curl up
and sleep, fly, climb the sides of your screen, wander onto your other
monitors, and can be picked up, thrown, danced with, slapped, hammered and set
on each other.

Seven pets ship with it - one for every kind you can make yourself:

| | | |
| --- | --- | --- |
| **Cat**, **Dog** | animals | walk along the bottom |
| **Person** | humanoid | walks along the bottom |
| **Car** | vehicle | drives along the bottom |
| **Blob** | mascot | hops along the bottom |
| **Butterfly** | flying creature | drifts through the air |
| **Spider** | climbing creature | tours all four corners on a line of silk |

Making your own takes about five minutes: describe it, let an image model draw
it, drop the picture back in.

Runs on **Windows, macOS and Linux**. No window, no dock icon: a paw in your
tray and a small control panel in the corner.

![the cat sprite pack](assets/pets/cat/sprite.png)

## Quick start

```bash
npm install
npm run assets   # generates the placeholder sprites, cursors and app icons
npm start
```

Then look for the paw icon in your tray (Windows/Linux) or menu bar (macOS),
and the control panel in the bottom-right corner.

To build an installer for the machine you are on:

```bash
npm run make     # -> out/make/
```

Full instructions, including what each platform needs:
**[docs/installation.md](docs/installation.md)**.

## Playing with them

| Action | Result |
| --- | --- |
| Hover | the pet stops and looks at your cursor |
| Click | says hello, or wakes it up |
| Drag and release | picks it up and throws it - it bounces off the edges and stays on screen |
| Right-click | a menu for that pet |
| Control panel | cursor tools, commands, add/remove, fights, size and speed |

**Cursor tools.** Pick *Slap* or *Hammer* in the panel and your mouse pointer
becomes that tool while it is over a pet - then clicking one whacks it, dazed,
stars and all. *Hand* is the normal mode.

**Fights.** Choose two pets from the drop-downs and press *Start the fight*.
They square up, trade half a dozen hits, and the winner dances.

**They notice each other too.** Left alone, two pets that wander close will
say hello, dance together, or chase each other along the floor - and a flyer
will circle whoever it finds.

**The spider swings.** A climbing pet walks the whole edge of the screen -
floor, up the wall, across the ceiling, down the other side. Then it jumps,
shoots a web at the ceiling on the way down, and
swings: a real rope that sags and whips, a pendulum that it pumps at the bottom
of the arc and reels in on the way up, and a release at the top that throws it
into the next swing. Two to four swings and it lands somewhere and walks off.

## Making your own pet

Toon draws pets from **sprite packs**: a `sprite.png` grid plus a `pet.json`
describing it. You do not have to draw one.

1. Open **Make a pet** (tray menu, or the button in the control panel).
2. Describe the character - "a fluffy shiba inu puppy with a blue collar" -
   and pick what kind of thing it is. The prompt writes itself, and you can
   edit it before copying. The **space around each pose** slider tells the AI
   how much of every cell to leave empty, which is what stops tails and wings
   spilling into the next frame. Already have a picture of the character? Tick
   **I will upload a reference picture** and the prompt tells the AI to copy
   that character into every pose.
3. Paste it into any image model (Midjourney, DALL·E, Firefly, Stable
   Diffusion, Nano Banana…).
4. Drop the picture back into the window. The border is cut off, every pose is
   centred in its cell, and it is shown with **frame lines** over it - one box
   per cell, the animation's name on every row, and a dashed line where the
   feet should land. Drag the sliders underneath until the lines sit on what
   the model actually drew (and change their colour or thickness if they are
   hard to see against your art).
5. Name it, say whether it walks, climbs or flies, and press **Add this pet**.

That is it - the pack is installed and the pet appears on screen.

There is also **Sprite Studio**, the same thing as a standalone page in your
browser, and the terminal:

```bash
npm run prompt -- "a fluffy shiba inu puppy with a blue collar"
npm run pack   -- --image puppy.png --id puppy --name Puppy --install
```

Then: tray → *Reload sprite packs* → add it from the panel.

The prompt, the character kinds and every option are in
**[docs/ai-prompt.md](docs/ai-prompt.md)**; the sheet format is in
**[docs/sprite-sheets.md](docs/sprite-sheets.md)**.

The sheet is a plain 8 × 10 grid of 128 px cells - one row per animation:

| Row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | idle | walk | run | sit | sleep | grabbed | fall | greet | dance | hurt |

A pack also says **how it moves**: `ground` (walks), `climber` (climbs the
walls and ceiling) or `flyer` (drifts through the air).

## Light on the machine

Pets are redrawn as rarely as the scene allows - three times a second for a
sleeping pet, thirty while one is walking, sixty only while you are dragging -
and only the pixels that changed are repainted. An empty or paused screen
stops repainting altogether, and the frame rate drops a notch on battery.

## How it works

One transparent, always-on-top, click-through window per monitor, with every
pet drawn into a single canvas. The main process owns which pets exist and
which monitor each is on; the renderer owns where they are and what they are
doing. Hovering is driven by polling the cursor, because a click-through
window cannot be relied on to receive mouse events.

The design and its trade-offs are written up in
**[docs/architecture.md](docs/architecture.md)**.

## Project layout

```
src/        the app (main process, preload bridges, overlay, panel, creator)
assets/     the seven bundled sprite packs, cursors and icons
tools/      Sprite Studio, the prompt writer, the packer, the art generator
site/       the landing page people download it from (Next.js, on Vercel)
tests/      unit tests (node --test)
docs/       everything above, in detail
```

## Development

```bash
npm test                        # unit tests, no Electron needed
npm run assets                  # regenerate the placeholder art and icons
TOON_LOG_LEVEL=debug npm start  # verbose logging, including renderer output
```

See **[docs/](docs/README.md)** for the rest.

## The download page

`site/` is the landing page - a scrapbook of taped-down photos and sticky
notes, with the app's own sprite sheets walking across it. It is a Next.js
project of its own, deployed to Vercel with the root directory set to `site`.

```bash
cd site && npm install && npm run dev
```

Which installer each platform offers, and where those files are hosted, is one
file: `site/lib/downloads.js`. Everything else, including how to publish a
release the page can link to, is in **[site/README.md](site/README.md)**.

## Licence

MIT.
