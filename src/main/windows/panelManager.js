const { screen, shell } = require('electron');
const { createPanelWindow, PANEL_SIZE, HANDLE_SIZE } = require('./panelWindow');
const { CHANNELS } = require('../ipc/channels');
const { APP_PROTOCOL } = require('../../shared/constants');
const { userPetsDir, spriteStudioFile } = require('../util/paths');
const { createLogger } = require('../util/logger');

const log = createLogger('panel');

const PANEL_URL = `${APP_PROTOCOL}://toon/panel/index.html`;

/**
 * Owns the control-panel window: showing it, collapsing it to its handle, and
 * keeping it filled with the current pets and settings.
 *
 * Collapsed state is persisted, so the panel comes back the way it was left.
 */
class PanelManager {
  /**
   * @param {object} deps
   * @param {import('../pets/petService').PetService} deps.pets
   * @param {import('../config/configService').ConfigService} deps.config
   */
  constructor({ pets, config, creator }) {
    this.pets = pets;
    this.config = config;
    this.creator = creator;
    this.window = null;
  }

  start() {
    if (this.config.get('panelVisible')) this.show();

    // Anything that changes what the panel displays refreshes it.
    this.config.on('change', () => this.sync());
    this.pets.registry.on('added', () => this.sync());
    this.pets.registry.on('removed', () => this.sync());
    screen.on('display-metrics-changed', () => this.reposition());
  }

  get collapsed() {
    return Boolean(this.config.get('panelCollapsed'));
  }

  show() {
    if (this.window && !this.window.isDestroyed()) {
      this.window.showInactive();
      return;
    }

    try {
      const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      this.window = createPanelWindow(display, this.collapsed);

      this.window.once('ready-to-show', () => this.window?.showInactive());
      this.window.on('closed', () => {
        this.window = null;
      });
      this.window.webContents.on('render-process-gone', () => {
        log.error('panel renderer gone; closing it');
        this.hide();
      });

      this.window.loadURL(PANEL_URL).catch((error) => {
        log.error('could not load the control panel:', error.message);
      });
      this.config.set({ panelVisible: true });
    } catch (error) {
      log.error('could not open the control panel:', error.message);
    }
  }

  hide() {
    if (this.window && !this.window.isDestroyed()) this.window.destroy();
    this.window = null;
    this.config.set({ panelVisible: false });
  }

  toggle() {
    if (this.window && !this.window.isDestroyed()) this.hide();
    else this.show();
  }

  get isOpen() {
    return Boolean(this.window && !this.window.isDestroyed());
  }

  /** Shrink the window to its handle, or grow it back. */
  setCollapsed(collapsed) {
    this.config.set({ panelCollapsed: Boolean(collapsed) });
    this.resizeTo(collapsed ? HANDLE_SIZE : PANEL_SIZE);
  }

  /**
   * Resize around the panel's bottom-right corner, so the handle appears
   * exactly where the card's corner was - including after the user has
   * dragged the panel somewhere else.
   */
  resizeTo(size) {
    if (!this.isOpen) return;

    const current = this.window.getBounds();
    const display = screen.getDisplayNearestPoint({
      x: current.x + Math.floor(current.width / 2),
      y: current.y + Math.floor(current.height / 2),
    });
    const area = display.workArea;

    let x = current.x + current.width - size.width;
    let y = current.y + current.height - size.height;
    // Never let it end up off the edge of the monitor.
    x = Math.min(Math.max(x, area.x), area.x + area.width - size.width);
    y = Math.min(Math.max(y, area.y), area.y + area.height - size.height);

    this.window.setBounds({ x, y, width: size.width, height: size.height });
  }

  /** Called when the work area changes, to pull the panel back on screen. */
  reposition() {
    this.resizeTo(this.collapsed ? HANDLE_SIZE : PANEL_SIZE);
  }

  /** Everything the panel needs to draw itself. */
  state() {
    const counts = new Map();
    for (const pet of this.pets.registry.list()) {
      counts.set(pet.packId, (counts.get(pet.packId) ?? 0) + 1);
    }

    return {
      settings: this.config.all(),
      packs: this.pets.catalog.list().map((pack) => ({ ...pack, count: counts.get(pack.id) ?? 0 })),
      // Every pet currently on screen, so the panel can target one of them.
      pets: this.pets.registry.list().map((pet) => ({
        instanceId: pet.instanceId,
        packId: pet.packId,
        name: this.pets.catalog.describe(pet.packId)?.name ?? pet.packId,
        displayId: pet.displayId,
      })),
      petCount: this.pets.registry.size,
    };
  }

  sync() {
    if (!this.isOpen) return;
    this.window.webContents.send(CHANNELS.PANEL_STATE, this.state());
  }

  /**
   * Handle one message from the panel.
   * @param {{type: string, [key: string]: unknown}} action
   */
  handle(action) {
    if (!action || typeof action.type !== 'string') return;

    try {
      switch (action.type) {
        case 'spawn':
          this.pets.spawn(String(action.packId));
          break;

        case 'remove-one':
          this.pets.removeOneOf(String(action.packId));
          break;

        case 'remove':
          this.pets.remove(String(action.instanceId));
          break;

        case 'remove-all':
          this.pets.clear();
          break;

        case 'fight':
          this.pets.startFight(String(action.a), String(action.b));
          break;

        case 'command':
          // No pet id means "every pet on every monitor".
          this.pets.command(String(action.command), action.instanceId ?? null);
          break;

        case 'setting':
          this.config.set({ [String(action.key)]: action.value });
          break;

        case 'collapse':
          this.setCollapsed(action.value);
          break;

        case 'close':
          this.hide();
          break;

        case 'create':
          this.creator.open();
          break;

        case 'open-studio':
          shell.openPath(spriteStudioFile()).then((error) => {
            if (error) log.error('could not open Sprite Studio:', error);
          });
          break;

        case 'open-folder':
          shell.openPath(userPetsDir()).then((error) => {
            if (error) log.error('could not open the pets folder:', error);
          });
          break;

        default:
          log.warn('unknown panel action:', action.type);
      }
    } catch (error) {
      log.error(`panel action "${action.type}" failed:`, error.message);
    }
  }

  destroy() {
    if (this.window && !this.window.isDestroyed()) this.window.destroy();
    this.window = null;
  }
}

module.exports = { PanelManager };
