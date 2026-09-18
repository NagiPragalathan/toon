const { app, BrowserWindow, powerMonitor } = require('electron');
const { ConfigService } = require('./config/configService');
const { PetCatalog } = require('./pets/petCatalog');
const { PetRegistry } = require('./pets/petRegistry');
const { PetService } = require('./pets/petService');
const { OverlayManager } = require('./windows/overlayManager');
const { CursorTracker } = require('./windows/cursorTracker');
const { PanelManager } = require('./windows/panelManager');
const { CreatorManager } = require('./windows/creatorManager');
const { TrayMenu } = require('./tray/trayMenu');
const { registerPrivilegedSchemes, registerProtocolHandlers } = require('./protocol');
const { registerIpcHandlers, unregisterIpcHandlers, isOnBattery } = require('./ipc/registerHandlers');
const { CHANNELS } = require('./ipc/channels');
const { createLogger } = require('./util/logger');

const log = createLogger('app');

/**
 * Application lifecycle: builds the services, wires them together and tears
 * them down again. Everything it needs to know about how pets, windows or
 * settings actually work lives in the modules it composes.
 */
class ToonApp {
  constructor() {
    this.config = new ConfigService();
    this.catalog = new PetCatalog();
    this.registry = new PetRegistry();
    this.overlays = new OverlayManager();
    this.pets = new PetService({
      catalog: this.catalog,
      registry: this.registry,
      overlays: this.overlays,
      config: this.config,
    });
    this.cursor = new CursorTracker(this.overlays, this.registry);
    this.creator = new CreatorManager({
      pets: this.pets,
      onReloadPacks: () => this.reloadPacks(),
    });
    this.panel = new PanelManager({
      pets: this.pets,
      config: this.config,
      creator: this.creator,
    });
    this.tray = new TrayMenu({
      pets: this.pets,
      config: this.config,
      panel: this.panel,
      creator: this.creator,
      onReloadPacks: () => this.reloadPacks(),
      onQuit: () => this.quit(),
    });
    this.quitting = false;
  }

  /** Called before `app.whenReady()`; both of these must happen that early. */
  static prepare() {
    registerPrivilegedSchemes();

    // Linux: transparent windows only work when the GPU stack is told to keep
    // an alpha channel, and only under a compositing window manager.
    if (process.platform === 'linux') {
      app.commandLine.appendSwitch('enable-transparent-visuals');
    }
  }

  async start() {
    this.config.load();
    this.catalog.refresh();

    registerProtocolHandlers(this.catalog);
    registerIpcHandlers({
      overlays: this.overlays,
      pets: this.pets,
      config: this.config,
      panel: this.panel,
      creator: this.creator,
      onQuit: () => this.quit(),
    });

    // A desktop pet has no window and no dock presence - it lives in the tray.
    if (process.platform === 'darwin') app.dock?.hide();

    this.overlays.start();
    this.tray.start();
    this.panel.start();
    this.pets.restore();

    // Hovering is driven by the polled cursor position, which only needs to
    // run while at least one pet is on screen.
    this.registry.on('added', () => this.cursor.sync());
    this.registry.on('removed', () => this.cursor.sync());
    this.cursor.sync();

    this.config.on('change', (settings) => {
      this.overlays.broadcast(CHANNELS.SETTINGS_CHANGED, settings);
      this.#applyLoginItem(settings.launchAtLogin);
    });
    this.#applyLoginItem(this.config.get('launchAtLogin'));

    // Pets redraw a little less often on battery; the overlays need to know
    // when that changes.
    const announcePower = () => {
      this.overlays.broadcast(CHANNELS.POWER_CHANGED, { onBattery: isOnBattery() });
    };
    powerMonitor.on('on-battery', announcePower);
    powerMonitor.on('on-ac', announcePower);

    // Every overlay asks for its own pets on boot, so a renderer crash or a
    // monitor being plugged in recovers on its own.
    this.overlays.on('overlay-ready', (displayId) => log.debug('overlay ready:', displayId));

    // macOS: clicking the app in Finder/Spotlight while it is already running.
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) this.overlays.sync();
    });

    log.info('Toon is running - look for the paw icon in your tray or menu bar');
  }

  /** Re-scan sprite packs from disk and redraw every live pet. */
  reloadPacks() {
    this.catalog.refresh();
    this.pets.refreshAll();
    this.tray.rebuild();
  }

  #applyLoginItem(enabled) {
    // Electron only implements login items on Windows and macOS; on Linux the
    // tray hides the option and the user adds a .desktop autostart entry.
    if (process.platform === 'linux') return;
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled), openAsHidden: true });
    } catch (error) {
      log.warn('could not update the login item:', error.message);
    }
  }

  quit() {
    if (this.quitting) return;
    this.quitting = true;
    app.quit();
  }

  /** Runs on `before-quit`: persist settings and release OS resources. */
  shutdown() {
    this.quitting = true;
    this.config.flush();
    this.cursor.stop();
    unregisterIpcHandlers();
    this.tray.destroy();
    this.panel.destroy();
    this.creator.destroy();
    this.overlays.destroyAll();
    log.info('bye');
  }
}

module.exports = { ToonApp };
