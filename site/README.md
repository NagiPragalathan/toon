# The Toon landing page

The page people land on before they download Toon: a scrapbook of taped-down
photos, sticky notes and torn paper, with the app's **real sprite sheets**
walking across it.

Built with Next.js (App Router, plain JavaScript, no CSS framework) and meant
for Vercel.

```bash
cd site
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Where the download links come from

Everything the download section offers lives in one file:
**[`lib/downloads.js`](lib/downloads.js)**. Nothing is hard-coded into the
page, and nothing is offered until there is really a file behind it.

1. **Put the installers somewhere that serves 150 MB over plain HTTPS without
   a sign-in.** Vercel will not host them - its deployment limit is far below
   an Electron installer - and Toon's source repository is private, so a
   GitHub release is no use either. Cloudflare R2, Backblaze B2 and S3 all
   work. A Google Drive or Dropbox share does **not**: those return a preview
   page rather than the file.
2. **Set `NEXT_PUBLIC_RELEASE_BASE`** to the folder the files sit in - in the
   Vercel project's environment variables, and in a local `.env.local` if you
   want to see the buttons while developing. A trailing slash is fine.
3. **Set `built: true`** on a platform once its installer is really uploaded.

A platform is only offered as a download when *both* are true: the host is
configured and that platform is marked built. Otherwise its card says
**Coming soon** and there is nothing to click, so the page can never hand
somebody a dead link.

File names in that config are the ones `npm run make` produces, so renaming a
maker's output means renaming it here too. `tests/unit/site.test.js` (run from
the repository root with `npm test`) checks the version against the app's
`package.json`, that an unconfigured page offers nothing, and that a
configured one builds well-formed URLs.

## Deploying to Vercel

The repository holds the Electron app as well, so Vercel has to be told where
the web project is:

* **New Project → Import** the Toon repository.
* **Root Directory: `site`** - this is the only setting that matters.
* Framework preset: Next.js (detected). Build command and output: defaults.
* Add `NEXT_PUBLIC_RELEASE_BASE` (where the installers are hosted - without
  it the download buttons stay as *Coming soon*) and `NEXT_PUBLIC_SITE_URL`
  so the share previews use the real domain.

From a terminal instead: `npx vercel --cwd site`.

## How it is put together

```
app/
  layout.js        fonts, metadata, the top bar and ScrollFX
  page.js          the sections, in reading order
  globals.css      tokens, paper texture, buttons, and the motion systems
components/
  sections/        one file per band of the page
  scrapbook/       the paper props: tape, polaroids, sticky notes, torn edges,
                   cut-out letters, stamps, doodles, the tape marquee
  pets/            Sprite (plays a sheet), PetPortrait, Parade, Desktop
  download/        OsFrame - marks which platform you are reading on
  nav/, ui/        the top bar, the icon set and the paw mark
  fx/ScrollFX.jsx  the only client-side motion code on the page
lib/
  pets.js          the seven packs, with their captions
  sheet.js         the sprite-sheet contract, copied from the app
  downloads.js     releases, files and sizes
public/pets/       the app's sheets, copied from assets/pets/<id>/sprite.png
```

### The pets are not pictures

`components/pets/Sprite.jsx` sets a sheet as the element's background and
steps it along one row with a CSS animation, exactly as the app does - so the
cat on the page is the cat you install. Nothing about a pet needs JavaScript.

To change which pets appear, edit `lib/pets.js` and copy the pack's sheet into
`public/pets/`. The sheet contract itself is in `lib/sheet.js` and must match
`docs/sprite-sheets.md`.

### Motion

Sections are server-rendered and mark themselves up with data attributes;
`components/fx/ScrollFX.jsx` is the single client component that acts on them:

| Attribute | What it does |
| --- | --- |
| `data-reveal` | settles into place the first time it is seen |
| `data-draw` | an SVG whose lines draw themselves in |
| `data-parallax` | drifts while it crosses the screen (`--p` runs -1 → 1) |
| `data-progress` | how far through the element you are (`--p` runs 0 → 1) |
| `data-sprite` | pauses its animation while it is off screen |
| `data-topbar` | gains `.is-stuck` once the hero is behind you |

Only the elements currently on screen are measured, and the loop only runs
while the page is moving. `prefers-reduced-motion: reduce` turns all of it
off: the pets stand still, the paper stops tilting, nothing slides.
