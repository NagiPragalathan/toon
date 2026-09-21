/**
 * What the download section offers, and where the files live.
 *
 * ---------------------------------------------------------------------------
 * TO PUBLISH A BUILD
 *   1. Upload the installers somewhere that serves 150 MB files over plain
 *      HTTPS without asking the visitor to sign in. Vercel will not host them
 *      - its deployment limit is far below an Electron installer - and the
 *      source is private, so a GitHub release is no use either. Cloudflare
 *      R2, Backblaze B2 and S3 all work. A Google Drive or Dropbox share does
 *      not: those hand back a preview page rather than the file.
 *   2. Set NEXT_PUBLIC_RELEASE_BASE to the folder the files sit in, in the
 *      Vercel project's environment variables (and in `.env.local` to see it
 *      locally).
 *   3. Set `built: true` on a platform once its installer is really up there.
 *
 * Until both of those are true a platform shows "on the way" rather than a
 * button, so the page can never offer a link that goes nowhere.
 * ---------------------------------------------------------------------------
 */

export const VERSION = '1.0.0';

/** Where the installers are served from. Empty means "not published yet". */
export const RELEASE_BASE = (process.env.NEXT_PUBLIC_RELEASE_BASE || '').replace(/\/+$/, '');

/** Is there anywhere to download from at all? */
export const PUBLISHED = RELEASE_BASE !== '';

/** A file on the release, as a link - or null while there is nowhere to link. */
function file(name) {
  return PUBLISHED ? `${RELEASE_BASE}/${name}` : null;
}

/** 'ready' only when the file exists *and* there is somewhere serving it. */
function status(built) {
  return built && PUBLISHED ? 'ready' : 'soon';
}

export const PLATFORMS = [
  {
    id: 'windows',
    name: 'Windows',
    tag: 'Windows 10 and 11 · 64-bit',
    // The Windows installer is built; the others are not, yet.
    built: true,
    status: status(true),
    primary: {
      label: 'Download the installer',
      name: `Toon-${VERSION}-Setup.exe`,
      size: '148 MB',
      href: file(`Toon-${VERSION}-Setup.exe`),
    },
    extras: [
      {
        label: 'Portable .zip',
        name: `Toon-${VERSION}-portable.zip`,
        size: '153 MB',
        href: file(`Toon-${VERSION}-portable.zip`),
        hint: 'unzip it anywhere and run Toon.exe',
      },
    ],
    note: 'Installs for you only, so there is no admin prompt. It is not code-signed yet, so SmartScreen asks first: More info → Run anyway.',
  },
  {
    id: 'macos',
    name: 'macOS',
    tag: 'macOS 11+ · Apple silicon and Intel',
    built: false,
    status: status(false),
    primary: {
      label: 'Download the app',
      name: `Toon-${VERSION}-darwin-arm64.zip`,
      size: '~150 MB',
      href: file(`Toon-${VERSION}-darwin-arm64.zip`),
    },
    extras: [
      {
        label: 'Intel build',
        name: `Toon-${VERSION}-darwin-x64.zip`,
        size: '~150 MB',
        href: file(`Toon-${VERSION}-darwin-x64.zip`),
        hint: 'for Macs from before 2020',
      },
    ],
    note: 'Unzip and drag Toon.app to Applications. It has no Dock icon - look in the menu bar.',
  },
  {
    id: 'linux',
    name: 'Linux',
    tag: 'Debian, Ubuntu, Fedora, Arch…',
    built: false,
    status: status(false),
    primary: {
      label: 'Download .deb',
      name: `toon_${VERSION}_amd64.deb`,
      size: '~150 MB',
      href: file(`toon_${VERSION}_amd64.deb`),
    },
    extras: [
      {
        label: '.rpm package',
        name: `toon-${VERSION}-1.x86_64.rpm`,
        size: '~150 MB',
        href: file(`toon-${VERSION}-1.x86_64.rpm`),
        hint: 'Fedora, openSUSE',
      },
      {
        label: 'Plain .zip',
        name: `Toon-${VERSION}-linux-x64.zip`,
        size: '~150 MB',
        href: file(`Toon-${VERSION}-linux-x64.zip`),
        hint: 'any distribution, nothing to install',
      },
    ],
    note: 'Needs a compositing window manager for the transparent overlay - X11 or a Wayland session with XWayland.',
  },
];

/** Shown under the cards while something is still missing. */
export const COMING_SOON = {
  heading: 'The other two are on the way',
  note: 'Every installer has to be built on the kind of machine it runs on, so the Mac and Linux builds follow the Windows one. Same pets, same panel, same everything else.',
};
