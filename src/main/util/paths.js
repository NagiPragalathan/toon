const path = require('node:path');
const { app } = require('electron');

/**
 * Every filesystem location the app cares about, resolved once so that the
 * dev tree and a packaged (asar) build behave identically.
 */

/** Project root in dev, or the app root inside the asar when packaged. */
function appRoot() {
  return app.getAppPath();
}

/** Bundled sprite packs that ship with the app. */
function builtinPetsDir() {
  return path.join(appRoot(), 'assets', 'pets');
}

function iconsDir() {
  return path.join(appRoot(), 'assets', 'icons');
}

/** Writable folder where users drop their own packs: <userData>/pets/<id>/ */
function userPetsDir() {
  return path.join(app.getPath('userData'), 'pets');
}

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

/**
 * Sprite Studio ships as a plain HTML file opened in the user's browser.
 * `tools/` is copied next to the app as an extra resource when packaged.
 */
function spriteStudioFile() {
  const packaged = path.join(process.resourcesPath || '', 'tools', 'sprite-studio.html');
  return app.isPackaged ? packaged : path.join(appRoot(), 'tools', 'sprite-studio.html');
}

module.exports = {
  appRoot,
  builtinPetsDir,
  iconsDir,
  userPetsDir,
  settingsFile,
  spriteStudioFile,
};
