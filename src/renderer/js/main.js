import { World } from './core/world.js';
import { Input } from './core/input.js';
import { Loop } from './core/loop.js';
import { clearSheetCache } from './core/spriteSheet.js';

/**
 * Overlay entry point: one instance of this runs per monitor.
 *
 * It asks the main process who it is, restores the pets that already belong to
 * this monitor, and then does nothing but pump the loop - every decision about
 * which pets exist is made in the main process.
 */
const api = window.toon;

async function boot() {
  if (!api) {
    console.error('[toon] preload bridge missing; the overlay cannot start');
    return;
  }

  const canvas = document.getElementById('stage');
  const world = new World(canvas, api);

  const loop = new Loop({
    step: (dt) => world.update(dt),
    render: () => {
      // Hover is re-checked here too: a pet can walk out from under a cursor
      // that never moved, and the window must go click-through again.
      input.refreshHover();
      world.render();
    },
    targetFps: () => world.targetFps(),
  });

  // Anything the user does wakes the loop immediately, so a slow heartbeat
  // never shows up as lag.
  const input = new Input(world, api, () => loop.wake());
  input.attach();

  wireEvents(world, input, loop);

  let session;
  try {
    session = await api.ready();
  } catch (error) {
    console.error('[toon] handshake with the main process failed:', error);
    return;
  }
  if (!session) return;

  world.applySettings(session.settings);
  applyTool(world);
  world.setPowerState({ onBattery: session.onBattery });
  for (const payload of session.pets) {
    await world.addPet(payload);
  }

  loop.start();
}

function wireEvents(world, input, loop) {
  api.onPetAdd((payload) => {
    world
      .addPet(payload)
      .then(() => loop.wake())
      .catch((error) => console.error('[toon] could not add a pet:', error));
  });

  api.onPetRemove(({ instanceId }) => {
    world.removePet(instanceId);
    input.refreshHover();
    loop.wake();
  });

  api.onPetClear(() => {
    world.clear();
    // Packs may have been edited on disk; force the next load to re-read them.
    clearSheetCache();
    input.refreshHover();
    loop.wake();
  });

  api.onPetCommand(({ instanceId, command }) => {
    world.command(instanceId, command);
    loop.wake();
  });

  api.onPetFight(({ a, b }) => {
    if (!world.startFight(a, b)) console.warn('[toon] could not start that fight');
    loop.wake();
  });

  api.onSettingsChanged((settings) => {
    world.applySettings(settings);
    applyTool(world);
    loop.wake();
  });

  api.onPowerChanged((state) => world.setPowerState(state));

  // Both the OS (resolution change) and the main process (work-area change)
  // can resize us.
  api.onResized(() => {
    world.resize();
    loop.wake();
  });
  window.addEventListener('resize', () => {
    world.resize();
    loop.wake();
  });
}

/** The stylesheet picks the cursor image from this attribute. */
function applyTool(world) {
  document.body.dataset.tool = world.tool;
}

boot().catch((error) => console.error('[toon] fatal:', error));
