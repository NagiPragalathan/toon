# Installing and building

Toon runs on **Windows 10/11, macOS 11+ and Linux**. There is no window and no
dock icon: once it starts, the pets appear and everything is controlled from
the tray / menu-bar icon (a paw).

## Running from source

```bash
npm install     # once
npm run assets  # once - generates the placeholder sprites and icons
npm start
```

`npm run assets` regenerates `assets/pets/{cat,dog}` and `assets/icons/`. They
are committed, so you only need this after changing the generator in
`tools/`.

Useful during development:

```bash
npm test                        # unit tests
TOON_LOG_LEVEL=debug npm start  # verbose logging
TOON_PETS=dog,dog npm start     # start with two dogs, ignoring saved settings
```

## Building installers

`npm run make` builds for **the machine it runs on**. Electron apps cannot be
cross-built reliably (each platform needs its own binaries and signing tools),
so run it once per platform. Output lands in `out/make/`.

Once a build is uploaded to wherever the downloads are hosted, the landing
page needs to know about it: the file names, sizes and which platforms are
actually published live in `site/lib/downloads.js` - see
**[site/README.md](../site/README.md)**.

### Windows

```bash
npm run make
```

Produces `out/make/squirrel.windows/x64/Toon-Setup.exe`. Running it installs
Toon under `%LOCALAPPDATA%\toon` and starts it. There is no UAC prompt - it is
a per-user install.

Windows SmartScreen will warn about an unsigned app. To remove the warning,
sign the installer with a code-signing certificate by adding
`certificateFile` / `certificatePassword` to the Squirrel maker config in
`forge.config.js`.

### macOS

```bash
npm run make
```

Produces `out/make/zip/darwin/<arch>/Toon-darwin-<arch>-1.0.0.zip`. Unzip it
and drag **Toon.app** to `/Applications`.

On an Apple Silicon Mac this builds an arm64 app; add `--arch=x64` for Intel,
or `--arch=universal` for both.

macOS will refuse to open an unsigned app downloaded from the internet
("Toon is damaged"). Either:

* right-click the app → *Open* → *Open* on the first launch, or
* sign and notarise it (`osxSign` / `osxNotarize` in `packagerConfig`).

**Permissions:** the first time Toon runs, macOS may ask for *Screen
Recording* access. Toon does not record anything - the prompt comes from the
window level the overlay uses to stay above full-screen apps. Denying it is
fine; pets simply hide behind full-screen windows.

To produce a `.dmg` instead of a zip (macOS only):

```bash
npm install --save-dev @electron-forge/maker-dmg
```

then add to `makers` in `forge.config.js`:

```js
{ name: '@electron-forge/maker-dmg', config: { icon: 'assets/icons/icon.icns' }, platforms: ['darwin'] }
```

### Linux

```bash
npm run make
```

Produces three things, and skips any whose tooling is missing:

| Output | Needs installed | Install with |
| --- | --- | --- |
| `out/make/deb/x64/toon_1.0.0_amd64.deb` | `dpkg`, `fakeroot` | `sudo apt install dpkg fakeroot` |
| `out/make/rpm/x64/toon-1.0.0-1.x86_64.rpm` | `rpmbuild` | `sudo dnf install rpm-build` |
| `out/make/zip/linux/x64/Toon-linux-x64-1.0.0.zip` | nothing | always built |

Install with `sudo apt install ./toon_1.0.0_amd64.deb` or
`sudo dnf install ./toon-1.0.0-1.x86_64.rpm`. The zip is portable: unpack it
anywhere and run `./toon`.

**Linux requirements:**

* **A compositing window manager.** Transparent windows need one. GNOME, KDE
  Plasma, Xfce with compositing enabled, and most modern desktops are fine. On
  a bare window manager with no compositor the overlay shows up as a grey
  rectangle.
* **A tray / app-indicator.** GNOME needs the *AppIndicator and KStatusNotifier
  Item Support* extension, or the paw icon will not appear and you will have no
  way to control the app.
* **X11 is recommended.** Under Wayland, always-on-top and click-through
  behaviour depend on the compositor and may not work; most distributions let
  you pick an X11 session at login.
* *Start at login* is not offered on Linux (Electron has no API for it). Add a
  `.desktop` file to `~/.config/autostart/` instead:

  ```ini
  [Desktop Entry]
  Type=Application
  Name=Toon
  Exec=/opt/Toon/toon
  X-GNOME-Autostart-enabled=true
  ```

## Uninstalling

| Platform | How |
| --- | --- |
| Windows | Settings → Apps → *Toon* → Uninstall |
| macOS | drag `Toon.app` to the Bin |
| Linux | `sudo apt remove toon` / `sudo dnf remove toon`, or delete the unpacked folder |

Settings and your own sprite packs live in the user-data folder and are left
behind on purpose - delete it by hand if you want a clean slate. See
[configuration.md](configuration.md) for its location.
