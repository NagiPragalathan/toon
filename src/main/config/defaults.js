/**
 * Default settings. Anything the user can change lives here first, is merged
 * with <userData>/settings.json on start, and can be overridden for a single
 * run through environment variables (see configService).
 *
 * There are no secrets in this app; if one is ever added it belongs in a .env
 * file read by this layer, never inline in the source.
 */
const DEFAULT_SETTINGS = Object.freeze({
  /** Pet packs spawned on launch, e.g. ["cat", "dog"]. */
  pets: ['cat'],
  /** Multiplier applied to the sprite's natural size. */
  scale: 0.75,
  /** Multiplier applied to walk/run speeds and idle timers. */
  speed: 1,
  /** Pets can be flung across the screen when released mid-drag. */
  throwEnabled: true,
  /** Pets keep walking onto a neighbouring monitor instead of turning back. */
  crossDisplays: true,
  /** Freeze every pet (tray toggle). */
  paused: false,
  /** Launch the app when the user logs in. */
  launchAtLogin: false,
  /** Which cursor tool is selected: hand, slap or hammer. */
  tool: 'hand',
  /** Show the floating control panel. */
  panelVisible: true,
  /** Panel is shrunk to its arrow handle. */
  panelCollapsed: false,
});

module.exports = { DEFAULT_SETTINGS };
