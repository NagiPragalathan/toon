/**
 * Every IPC channel name, in one place.
 *
 * The preload script is sandboxed, so it cannot require this file and repeats
 * these strings as literals. `tests/unit/channels.test.js` asserts the two
 * lists stay in sync.
 */
const CHANNELS = Object.freeze({
  // renderer -> main (invoke, returns a value)
  OVERLAY_READY: 'overlay:ready',
  PET_HANDOFF: 'pet:handoff',
  PET_CONTEXT_MENU: 'pet:context-menu',

  // renderer -> main (fire and forget)
  OVERLAY_SET_INTERACTIVE: 'overlay:set-interactive',
  PANEL_ACTION: 'panel:action',

  // control panel
  PANEL_READY: 'panel:ready',
  PANEL_STATE: 'panel:state',

  // "make a pet" window
  CREATOR_READY: 'creator:ready',
  CREATOR_SAVE: 'creator:save',
  CREATOR_CLOSE: 'creator:close',

  // main -> renderer
  PET_ADD: 'pet:add',
  PET_REMOVE: 'pet:remove',
  PET_CLEAR: 'pet:clear',
  PET_COMMAND: 'pet:command',
  PET_FIGHT: 'pet:fight',
  SETTINGS_CHANGED: 'settings:changed',
  OVERLAY_RESIZED: 'overlay:resized',
  POINTER_MOVED: 'pointer:moved',
  POWER_CHANGED: 'power:changed',
});

module.exports = { CHANNELS };
