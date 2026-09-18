const { Menu } = require('electron');
const { CHANNELS } = require('../ipc/channels');

/**
 * Context menu shown when a pet is right-clicked.
 * Kept separate from the tray menu: this one always acts on one specific pet.
 *
 * @param {object} deps
 * @param {import('../pets/petService').PetService} deps.pets
 * @param {import('../config/configService').ConfigService} deps.config
 * @param {import('../windows/overlayManager').OverlayManager} deps.overlays
 * @param {() => void} deps.onQuit
 */
function showPetContextMenu({ pets, config, overlays, onQuit }, { instanceId, displayId, window }) {
  const pet = pets.registry.get(instanceId);
  if (!pet) return;

  const pack = pets.catalog.describe(pet.packId);
  const command = (name) => overlays.send(displayId, CHANNELS.PET_COMMAND, { instanceId, command: name });

  const menu = Menu.buildFromTemplate([
    { label: pack?.name ?? pet.packId, enabled: false },
    { type: 'separator' },
    { label: 'Say hi', click: () => command('greet') },
    { label: 'Sit down', click: () => command('sit') },
    { label: 'Go to sleep', click: () => command('sleep') },
    { label: 'Wake up', click: () => command('wake') },
    { type: 'separator' },
    { label: `Add another ${pack?.name ?? 'pet'}`, click: () => pets.spawn(pet.packId, { displayId }) },
    { label: 'Send this one away', click: () => pets.remove(instanceId) },
    { type: 'separator' },
    {
      label: 'Pause all pets',
      type: 'checkbox',
      checked: config.get('paused'),
      click: (item) => config.set({ paused: item.checked }),
    },
    { label: 'Quit Toon', click: onQuit },
  ]);

  menu.popup({ window });
}

module.exports = { showPetContextMenu };
