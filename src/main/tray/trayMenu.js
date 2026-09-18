const { Tray, Menu, shell, app } = require('electron');
const { loadTrayIcon } = require('./trayIcon');
const { SIZE_PRESETS, SPEED_PRESETS } = require('../../shared/constants');
const { userPetsDir, spriteStudioFile } = require('../util/paths');
const { createLogger } = require('../util/logger');

const log = createLogger('tray');

/**
 * The app has no main window, so the tray icon is the entire UI.
 * The menu is rebuilt whenever the pet roster, the settings or the sprite-pack
 * list changes - cheap, and it keeps checkmarks and counts honest.
 */
class TrayMenu {
  constructor({ pets, config, panel, creator, onReloadPacks, onQuit }) {
    this.pets = pets;
    this.config = config;
    this.panel = panel;
    this.creator = creator;
    this.onReloadPacks = onReloadPacks;
    this.onQuit = onQuit;
    this.tray = null;
  }

  start() {
    this.tray = new Tray(loadTrayIcon());
    this.tray.setToolTip('Toon - desktop pets');
    this.rebuild();

    // Windows/macOS: a left click on the icon opens the menu too. On Linux the
    // menu is owned by the desktop's indicator service and click never fires.
    if (process.platform !== 'linux') {
      this.tray.on('click', () => this.tray?.popUpContextMenu());
    }

    this.config.on('change', () => this.rebuild());
    this.pets.registry.on('added', () => this.rebuild());
    this.pets.registry.on('removed', () => this.rebuild());
  }

  rebuild() {
    if (!this.tray || this.tray.isDestroyed()) return;
    try {
      this.tray.setContextMenu(Menu.buildFromTemplate(this.#template()));
    } catch (error) {
      log.error('could not build the tray menu:', error.message);
    }
  }

  #template() {
    const settings = this.config.all();
    const packs = this.pets.catalog.list();
    const live = this.pets.registry.list();

    const counts = new Map();
    for (const pet of live) counts.set(pet.packId, (counts.get(pet.packId) ?? 0) + 1);

    return [
      { label: live.length === 1 ? '1 pet on screen' : `${live.length} pets on screen`, enabled: false },
      { type: 'separator' },
      {
        label: 'Add a pet',
        submenu: packs.length
          ? packs.map((pack) => ({
              label: pack.name,
              click: () => this.pets.spawn(pack.id),
            }))
          : [{ label: 'No sprite packs found', enabled: false }],
      },
      {
        label: 'Send a pet away',
        enabled: live.length > 0,
        submenu: [
          ...[...counts.entries()].map(([packId, count]) => ({
            label: `${this.pets.catalog.describe(packId)?.name ?? packId} (${count})`,
            click: () => this.pets.removeOneOf(packId),
          })),
          { type: 'separator' },
          { label: 'All of them', click: () => this.pets.clear() },
        ],
      },
      { type: 'separator' },
      {
        label: 'Pause',
        type: 'checkbox',
        checked: settings.paused,
        click: (item) => this.config.set({ paused: item.checked }),
      },
      {
        label: 'Size',
        submenu: SIZE_PRESETS.map((preset) => ({
          label: preset.label,
          type: 'radio',
          checked: Math.abs(settings.scale - preset.value) < 0.01,
          click: () => this.config.set({ scale: preset.value }),
        })),
      },
      {
        label: 'Energy',
        submenu: SPEED_PRESETS.map((preset) => ({
          label: preset.label,
          type: 'radio',
          checked: Math.abs(settings.speed - preset.value) < 0.01,
          click: () => this.config.set({ speed: preset.value }),
        })),
      },
      {
        label: 'Can be picked up and thrown',
        type: 'checkbox',
        checked: settings.throwEnabled,
        click: (item) => this.config.set({ throwEnabled: item.checked }),
      },
      {
        label: 'Can walk onto other monitors',
        type: 'checkbox',
        checked: settings.crossDisplays,
        click: (item) => this.config.set({ crossDisplays: item.checked }),
      },
      { type: 'separator' },
      {
        label: 'Control panel',
        type: 'checkbox',
        checked: this.panel.isOpen,
        click: () => this.panel.toggle(),
      },
      { label: 'Make a pet...', click: () => this.creator.open() },
      { label: 'Sprite Studio (in your browser)', click: () => this.#openSpriteStudio() },
      { label: 'Open the sprite packs folder', click: () => this.#openPetsFolder() },
      { label: 'Reload sprite packs', click: () => this.onReloadPacks() },
      { type: 'separator' },
      // Electron has no login-item API on Linux (see docs/installation.md).
      ...(process.platform === 'linux'
        ? []
        : [
            {
              label: 'Start Toon at login',
              type: 'checkbox',
              checked: settings.launchAtLogin,
              click: (item) => this.config.set({ launchAtLogin: item.checked }),
            },
          ]),
      { label: `Version ${app.getVersion()}`, enabled: false },
      { label: 'Quit Toon', click: () => this.onQuit() },
    ];
  }

  async #openPetsFolder() {
    const error = await shell.openPath(userPetsDir());
    if (error) log.error('could not open the pets folder:', error);
  }

  async #openSpriteStudio() {
    // Handed to the OS rather than shown in a BrowserWindow on purpose:
    // Sprite Studio is a plain HTML tool and works better with the browser's
    // own file picker and downloads folder.
    const error = await shell.openPath(spriteStudioFile());
    if (error) log.error('could not open Sprite Studio:', error);
  }

  destroy() {
    if (this.tray && !this.tray.isDestroyed()) this.tray.destroy();
    this.tray = null;
  }
}

module.exports = { TrayMenu };
