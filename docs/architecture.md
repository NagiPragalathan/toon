# How Toon works

```
src/
├── index.js              entry point: single instance, lifecycle wiring
├── main/                 Electron main process
│   ├── app.js            builds the services and wires them together
│   ├── config/           settings.json + defaults + env overrides
│   ├── pets/             sprite-pack catalog, live pet registry, pet service
│   ├── windows/          overlays, the control panel, the cursor tracker
│   ├── protocol/         app:// and pet:// custom schemes
│   ├── ipc/              channel names and handlers
│   ├── tray/             the tray icon and its menu
│   ├── menus/            the right-click menu for one pet
│   └── util/             logger, paths, path-traversal guard
├── preload/              one bridge each: overlay, control panel, creator
├── renderer/
│   ├── js/               the overlay: canvas, simulation, input
│   │   ├── core/         world, loop, sprite sheet, animator, input
│   │   ├── pet/          entity, behaviour, states, physics, surfaces, silk, fight
│   │   └── util/
│   ├── panel/            the control panel's own page
│   └── creator/          the "make a pet" window: prompt, clean-up, guides
└── shared/               constants used by both processes

tools/                    Sprite Studio, the prompt writer, the packer,
                          and the generator for the placeholder art
    lib/prompt-data.js    the prompt, shared by the CLI, Studio and creator
    lib/grid-tidy.js      straightening a sheet, shared by the packer and
                          the creator
```

## The big decision: one overlay per monitor

Most desktop-pet apps give each pet its own small window and move that window
around the screen. Toon does not: it creates **one transparent, always-on-top
window covering each monitor's work area**, and draws every pet on that
monitor into a single canvas.

Why: moving an OS window 60 times a second is expensive and visibly janky,
especially with several pets. Redrawing a canvas is not. It also makes
pet-to-pet interaction, draw order and dragging trivial.

The cost is that the overlay covers the whole screen, so it must not eat the
user's clicks.

## Click-through, and where the cursor is

The overlay starts click-through (`setIgnoreMouseEvents(true)`), so every
click goes to whatever is underneath. It becomes interactive only while the
cursor is over a pet.

Knowing when that is turns out to be the interesting part. Electron can only
forward mouse-move events through a click-through window on Windows and macOS,
and even there the forwarded stream is not dependable enough to hit-test
against - which is what decides whether a pet can be picked up at all. So
hovering is driven by the **main process polling the cursor** every 50 ms
([`cursorTracker.js`](../src/main/windows/cursorTracker.js)): one cheap OS call
that behaves identically on all three platforms, and stops entirely when there
are no pets. Once the window *is* interactive, real DOM events take over and
drive the drag at full frame rate.

Two details make grabbing a pet feel right:

* the hover test runs **every frame**, not just on pointer updates - a pet can
  walk out from under a cursor that never moved;
* a pet that notices the cursor **stops and looks at it**, and keeps the hover
  within a small grace margin, so you are not chasing a moving target.

## Frame rate and battery

A window that is not being repainted costs the desktop compositor nothing, so
the only real cost is how often Toon draws. Two mechanisms keep that down:

* **A frame-rate governor.** [`loop.js`](../src/renderer/js/core/loop.js) asks
  the scene how many frames per second it actually needs - 3 for a sleeping
  pet, 30 for a walking one, 60 while dragging or during a fast throw - and
  schedules the next tick with `setTimeout` accordingly, instead of running
  flat out on `requestAnimationFrame`. An empty or paused screen falls back to
  a one-second heartbeat, and anything the user does wakes the loop at once.
* **Dirty rectangles.** Clearing a full-screen canvas is two million pixels of
  work for a cat the size of a postage stamp. Each pet reports the rectangle it
  painted last time and the one it needs now; only those are cleared and
  redrawn, clipped so nothing is painted twice, and when nothing changed the
  frame is skipped entirely.

The simulation still advances in fixed 1/60 s steps, so pets move at the same
speed on a 60 Hz and a 240 Hz monitor. The frame rate drops another notch while
the machine is on battery, which the main process reports with `powerMonitor`.

## Who owns what

| Process | Owns |
| --- | --- |
| Main | which pets exist, which monitor each is on, settings, the tray, the panel, writing sprite packs to disk |
| Renderer | where a pet is on its monitor, what it is doing, how it is drawn |

So the main process can answer "how many cats are there?" without asking a
window, and a renderer crash loses nothing: the overlay reloads, asks
`overlay:ready`, and is handed its pets back.

## Walking between monitors

1. The pet reaches the edge of its overlay - **half its own width short of it**,
   because its position is the point it stands on, and walking to the last
   pixel would leave half the animal off the screen. It stops there, in the
   `edge` state, and the renderer calls `world.requestExit()`.
2. The main process converts the position to global screen coordinates -
   pushed past the edge by that same half width - and looks for a monitor whose
   work area contains that point.
3. If there is one, the pet is removed from the old overlay and added to the
   new one with `entry: "handoff"` - same velocity, same facing, same state.
4. If there is not, the request is refused. The pet is already standing at the
   edge looking over it; after a moment it turns round and walks back.

The waiting matters: the answer takes a frame or two to come back, and a pet
that kept walking in the meantime would visibly slide off the screen before
snapping back. A flying pet has no edge state - it banks away instead
(`keepInside`), because an insect pressed flat against the side of the screen
looks like one against a window.

## The simulation

Each pet is a small state machine:

```
        ┌──────── grabbed ◄──── (mouse down)
        │              │
        ▼              ▼ (release)
 idle ─► walk ─► ... ─► fall ─► idle
   │  ╲  run                     ▲
   │   ╲ sit ──► sleep ──────────┘
   ├────► greet / dance ─────────┘
   └────► hurt  (slapped or hammered)
```

States live in [`states.js`](../src/renderer/js/pet/states.js) as one object
each: an animation name, an optional `enter`, and an `update` that returns the
next state's name or nothing. Adding a behaviour means adding one object and
one transition.

Physics ([`physics.js`](../src/renderer/js/pet/physics.js)) is separate from
behaviour on purpose: "how a pet falls" and "what a pet decides to do" change
for different reasons. It also keeps a thrown pet on the screen, bouncing it
off the sides and the ceiling.

### Climbing, without a special case

A climbing pet is not a branch through the behaviour code: it is an ordinary
walking pet whose floor happens to be the left edge of the screen.
[`surfaces.js`](../src/renderer/js/pet/surfaces.js) gives each surface an angle
and a forward direction, the pet is drawn and hit-tested in its own rotated
frame, and walking off the end of one surface moves it onto the next -
floor → right wall → ceiling → left wall → floor.

"Walked off the end" has to be read from the surface, not from which way the
pet is facing: forward is *up* the right-hand wall and *leftwards* across the
ceiling, and both of those count down in screen coordinates. `pastEnd()` takes
the sign from the surface's own tangent, which is what lets a climber find the
corner at the top of a wall instead of carrying on past it.

The `patrol` state turns that into a lap: it keeps the pet going round corner
after corner - refusing the usual invitation to wander onto another monitor
while it does - with a beat at each one.

### The thread, and swinging on it

[`silk.js`](../src/renderer/js/pet/silk.js) has two kinds of silk. The
**dragline** is a path of points ending at the pet: a climber pays one out
whenever it is off the floor and pins it to each corner it turns. It is trimmed
to a couple of hundred pixels on purpose - the renderer repaints only the
rectangles that changed, and a thread running right round the screen would mean
repainting the whole screen every frame.

The **rope** ([`rope.js`](../src/renderer/js/pet/rope.js)) is simulated rather
than drawn: twelve points, Verlet integration, distance constraints solved five
times a frame, both ends pinned. It sags under its own weight, whips when the
spider changes direction and settles on its own, which is the difference
between a rope and a line between two points.

The pet hanging off it is a second, separate simulation: gravity, then a
constraint that says it may be anywhere inside the rope but never outside. That
one constraint gives a pendulum for free. On top of it:

* a **pump** along the arc, strongest at the bottom, the way a child works a
  swing - without it a swing dies out instead of building;
* the web is **reeled in** while rising, which lifts the arc into the next one;
* it **lets go** near the top of the forward arc and keeps its speed, so the
  release throws it onwards rather than dropping it.

`leap` and `swing` alternate: jump, web out on the way down, swing, release,
web out again - two to four times before it lands and walks off. A web is only
shot at something within reach above (`webAnchor`), because a rope as long as
the screen is a fall, not a swing; that is why a spider climbs a wall before it
starts slinging.

### Flying

A flyer ignores gravity and steers towards a nearby point. Straight-line
steering looks like a cursor sliding between waypoints, so three things are
layered on top: the velocity is eased rather than set, so turns curve; a
sideways wave at the wing-beat rate is added; and the speed itself rises and
falls. Targets are short hops rather than trips across the screen.

### Not all walking the same way

Three small rules keep a screenful of pets from collecting in one corner:

* which way a new pet faces is a coin toss - every pet starting out facing
  right was enough to drift the whole lot to the right-hand edge;
* `chooseDirection()` heads back towards the middle when a pet sets off from
  near an end, and otherwise mostly carries on;
* `crowdedAhead()` looks for another pet on the same surface within about a
  body's width in front, and turns rather than walking through it.

### Meeting each other

[`encounter.js`](../src/renderer/js/pet/encounter.js) does the same for
friendly moments, which start on their own every ten to twenty-five seconds
when two pets happen to be near each other and are not busy. The routine is
chosen from how the pair move: two walkers chase each other, a flyer circles a
walker, two flyers dance. A butterfly cannot chase a cat along the floor, so
it never tries.

### Fights

[`fight.js`](../src/renderer/js/pet/fight.js) takes over both pets - their own
behaviour is suspended by a `frozen` flag - and scripts the whole thing:
approach, wind up, lunge, land a hit, recover, swap roles, and finish with the
winner dancing. Driving both from one place is what keeps them in step.

## Security

The renderer is sandboxed, with context isolation on and node integration off.
It reaches the main process through exactly the verbs in
[`preload.js`](../src/preload/preload.js) - never `ipcRenderer` itself. The
control panel has its own, separate bridge with its own small vocabulary.

Two custom schemes replace `file://`:

* `app://toon/...` serves the overlay, the panel, the creator, the bundled art
  (the cursor images) and tools/ (the shared prompt data). A real origin means ES modules load and a strict CSP
  applies (`default-src 'none'`).
* `pet://<pack-id>/<file>` serves sprite sheets. The pack id is resolved
  through the catalog, and [`safePath.js`](../src/main/util/safePath.js)
  rejects anything that resolves outside that pack's folder.

Every IPC handler checks that the sender is one of our own windows.

## Adding a new behaviour

1. Add the animation to `ANIMATION_ORDER` and `ANIMATION_DEFAULTS` in
   [`src/shared/animations.js`](../src/shared/animations.js), and the matching
   row description to [`tools/lib/prompt-data.js`](../tools/lib/prompt-data.js)
   for every character kind.
2. Add a state object in `states.js`.
3. Point a transition at it - from `NEXT_ACTIVITY` for something a bored pet
   might do, or from `Behaviour.command()` for a button.
4. Add the button to the control panel, or the item to
   [`petContextMenu.js`](../src/main/menus/petContextMenu.js).
5. Draw the row in `tools/lib/` so the placeholder packs have it too.

`tests/unit/contract.test.js` fails if the sheet format, the preload channels,
the shared constants and the prompt data drift apart.
