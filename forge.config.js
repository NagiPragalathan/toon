const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

/**
 * Packaging configuration for Windows, macOS and Linux.
 *
 * `npm run make` always builds for the machine it runs on - Electron apps
 * cannot be cross-built reliably - so each platform's installer is produced on
 * that platform. See docs/installation.md.
 */
module.exports = {
  packagerConfig: {
    asar: true,
    name: 'Toon',
    executableName: process.platform === 'linux' ? 'toon' : 'Toon',
    // Forge appends .ico on Windows and .icns on macOS.
    icon: 'assets/icons/icon',
    appBundleId: 'com.toon.desktoppets',
    appCategoryType: 'public.app-category.entertainment',
    extendInfo: {
      // macOS: a menu-bar app with no Dock icon and no main window.
      LSUIElement: 1,
    },
    // Sprite Studio is opened in the user's browser, so it has to sit next to
    // the app rather than inside the asar archive.
    extraResource: ['tools'],
    // Keep development-only files out of the shipped bundle. Anything not
    // named here is packaged, so a new top-level folder that is not part of
    // the app - the landing page, say - has to be added.
    ignore: [
      /^\/\.git/,
      /^\/docs/,
      /^\/tests/,
      /^\/out/,
      // The landing page is its own project and brings its own node_modules;
      // packaged it added a quarter of a gigabyte to the installer.
      /^\/site/,
      /^\/\.playwright-mcp/,
      /^\/note\.txt$/,
      /\.md$/,
    ],
  },
  rebuildConfig: {},
  makers: [
    {
      // Windows: .exe installer plus an auto-update feed.
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'toon',
        setupIcon: 'assets/icons/icon.ico',
        setupExe: 'Toon-Setup.exe',
      },
    },
    {
      // macOS: a .zip holding Toon.app, which the user drags to Applications.
      // A .dmg can be produced on a Mac - see docs/installation.md.
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      // Linux fallback that needs no packaging tools installed.
      name: '@electron-forge/maker-zip',
      platforms: ['linux'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          name: 'toon',
          productName: 'Toon',
          genericName: 'Desktop Pets',
          description: 'Cute animated desktop pets that wander around your screens.',
          categories: ['Utility', 'Amusement'],
          icon: 'assets/icons/icon.png',
        },
      },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {
        options: {
          name: 'toon',
          productName: 'Toon',
          description: 'Cute animated desktop pets that wander around your screens.',
          categories: ['Utility', 'Amusement'],
          icon: 'assets/icons/icon.png',
        },
      },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
