/**
 * Electron entry point. Deliberately thin: it owns process-level concerns
 * (single instance, squirrel install hooks, lifecycle events) and delegates
 * everything else to ToonApp.
 */
const { app } = require('electron');
const { ToonApp } = require('./main/app');
const { createLogger } = require('./main/util/logger');

const log = createLogger('main');

// Windows installer (Squirrel) fires the app during install/update just to
// create shortcuts; quit immediately in that case.
if (require('electron-squirrel-startup')) {
  app.quit();
} else {
  bootstrap();
}

function bootstrap() {
  // A second copy would spawn a duplicate set of overlays on top of the first.
  if (!app.requestSingleInstanceLock()) {
    log.warn('another copy of Toon is already running; exiting');
    app.quit();
    return;
  }

  ToonApp.prepare();
  const toon = new ToonApp();

  app.on('second-instance', () => log.info('Toon is already running (tray icon)'));

  app.whenReady().then(() => {
    toon.start().catch((error) => {
      log.error('startup failed:', error);
      app.quit();
    });
  });

  // Overlays close when monitors disappear; that must never end the app.
  app.on('window-all-closed', () => {});

  app.on('before-quit', () => toon.shutdown());

  process.on('uncaughtException', (error) => log.error('uncaught exception:', error));
  process.on('unhandledRejection', (reason) => log.error('unhandled rejection:', reason));
}
