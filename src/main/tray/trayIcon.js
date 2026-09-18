const path = require('node:path');
const { nativeImage } = require('electron');
const { iconsDir } = require('../util/paths');
const { createLogger } = require('../util/logger');

const log = createLogger('tray');

/**
 * Loads the menu-bar / notification-area icon.
 *
 * macOS gets a template image (black + alpha) so it inverts automatically with
 * the menu bar; Windows and Linux get the colour version, which has to stay
 * readable on both light and dark taskbars.
 */
function loadTrayIcon() {
  const file = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
  const fullPath = path.join(iconsDir(), file);
  const image = nativeImage.createFromPath(fullPath);

  if (image.isEmpty()) {
    log.warn(`tray icon missing at ${fullPath}; run "npm run assets"`);
    return nativeImage.createEmpty();
  }
  if (process.platform === 'darwin') image.setTemplateImage(true);
  return image;
}

module.exports = { loadTrayIcon };
