/**
 * The control panel.
 *
 * It holds no state of its own: every click is sent to the main process, which
 * applies it and sends the whole state back. That way the panel, the tray menu
 * and the pets can never disagree about what is switched on.
 */
const api = window.toonPanel;

const $ = (id) => document.getElementById(id);

/** Arrow glyphs for the collapse control, so the direction always matches. */
const ARROW = { collapse: '❯', expand: '❮' };

/**
 * Which pet the action buttons act on. `null` means every pet on screen;
 * otherwise it is one pet's instance id.
 */
let target = null;

/** What each cursor tool does, shown under the tool row. */
const TOOL_HINTS = {
  hand: 'Drag them around, throw them, click to say hello.',
  slap: 'Click a pet to smack it sideways.',
  hammer: 'Click a pet to flatten it into the floor.',
};

function boot() {
  if (!api) {
    console.error('[toon] panel bridge missing');
    return;
  }

  wireActions();
  wireSettings();
  wireChrome();

  api.onState(render);
  api
    .ready()
    .then((state) => state && render(state))
    .catch((error) => console.error('[toon] panel handshake failed:', error));
}

/** Play buttons: every one of them is just a command for all pets. */
function wireActions() {
  for (const button of $('actions').querySelectorAll('button[data-command]')) {
    button.addEventListener('click', () => {
      api.send({ type: 'command', command: button.dataset.command, instanceId: target });
    });
  }

  // Tools change the mouse pointer itself, so they are a setting, not an
  // action: the choice sticks until it is changed again.
  for (const button of $('tools').querySelectorAll('button[data-tool]')) {
    button.addEventListener('click', () => {
      api.send({ type: 'setting', key: 'tool', value: button.dataset.tool });
    });
  }

  $('removeAll').addEventListener('click', () => api.send({ type: 'remove-all' }));

  $('startFight').addEventListener('click', () => {
    const a = $('fighterA').value;
    const b = $('fighterB').value;
    if (!a || !b || a === b) return;
    api.send({ type: 'fight', a, b });
  });

  for (const id of ['fighterA', 'fighterB']) {
    $(id).addEventListener('change', updateFightButton);
  }
  $('studio').addEventListener('click', () => api.send({ type: 'create' }));
  $('folder').addEventListener('click', () => api.send({ type: 'open-folder' }));
}

function wireSettings() {
  // Sliders fire continuously; the main process debounces the write to disk.
  for (const key of ['scale', 'speed']) {
    $(key).addEventListener('input', (event) => {
      const value = Number(event.target.value);
      $(`${key}Value`).textContent = format(key, value);
      api.send({ type: 'setting', key, value });
    });
  }

  for (const key of ['paused', 'throwEnabled', 'crossDisplays']) {
    $(key).addEventListener('change', (event) => {
      api.send({ type: 'setting', key, value: event.target.checked });
    });
  }
}

function wireChrome() {
  $('collapse').addEventListener('click', () => setCollapsed(true));
  $('handle').addEventListener('click', () => setCollapsed(false));
  $('close').addEventListener('click', () => api.send({ type: 'close' }));
}

function setCollapsed(collapsed) {
  applyCollapsed(collapsed);
  api.send({ type: 'collapse', value: collapsed });
}

/**
 * Swap between the card and the handle, and turn the arrow round so it always
 * points the way it will move the panel.
 */
function applyCollapsed(collapsed) {
  document.body.classList.toggle('collapsed', collapsed);
  $('collapseArrow').textContent = ARROW.collapse;
  $('handleArrow').textContent = ARROW.expand;
  $('handle').title = 'Open the Toon panel';
  $('collapse').title = 'Collapse to the corner';
}

function format(key, value) {
  if (key === 'scale') return `${Math.round(value * 100)}%`;
  return `${value.toFixed(1)}x`;
}

/** @param {{settings: object, packs: Array, pets: Array, petCount: number}} state */
function render(state) {
  const { settings, packs, petCount } = state;

  applyCollapsed(Boolean(settings.panelCollapsed));

  $('petCount').textContent = petCount === 1 ? '1 on screen' : `${petCount} on screen`;

  $('scale').value = String(settings.scale);
  $('scaleValue').textContent = format('scale', settings.scale);
  $('speed').value = String(settings.speed);
  $('speedValue').textContent = format('speed', settings.speed);
  $('paused').checked = Boolean(settings.paused);
  $('throwEnabled').checked = Boolean(settings.throwEnabled);
  $('crossDisplays').checked = Boolean(settings.crossDisplays);

  const tool = settings.tool ?? 'hand';
  for (const button of $('tools').querySelectorAll('button[data-tool]')) {
    button.classList.toggle('selected', button.dataset.tool === tool);
  }
  $('toolHint').textContent = TOOL_HINTS[tool] ?? '';

  // Play buttons do nothing without a pet to play with.
  for (const button of $('actions').querySelectorAll('button')) {
    button.disabled = petCount === 0;
  }
  $('removeAll').disabled = petCount === 0;

  renderPacks(packs);
  renderLivePets(state.pets ?? []);
  renderFighters(state.pets ?? []);
}

/**
 * The two drop-downs that choose who fights whom. Selections are kept across
 * refreshes so the list re-rendering does not reset what the user picked.
 */
function renderFighters(pets) {
  const labels = labelPets(pets);

  for (const [index, id] of ['fighterA', 'fighterB'].entries()) {
    const select = $(id);
    const previous = select.value;
    select.textContent = '';

    for (const pet of labels) {
      const option = document.createElement('option');
      option.value = pet.instanceId;
      option.textContent = pet.label;
      select.appendChild(option);
    }

    const stillThere = labels.some((pet) => pet.instanceId === previous);
    if (stillThere) select.value = previous;
    else if (labels[index]) select.value = labels[index].instanceId;
  }

  updateFightButton();
}

/** "Cat 1", "Cat 2", "Puppy 1" - stable names for the lists. */
function labelPets(pets) {
  const seen = new Map();
  return pets.map((pet) => {
    const index = (seen.get(pet.packId) ?? 0) + 1;
    seen.set(pet.packId, index);
    return { ...pet, label: `${pet.name} ${index}` };
  });
}

function updateFightButton() {
  const a = $('fighterA').value;
  const b = $('fighterB').value;
  const ready = Boolean(a) && Boolean(b) && a !== b;

  $('startFight').disabled = !ready;
  $('fightHint').textContent = ready
    ? 'They will walk up to each other and trade a few hits.'
    : 'Add a second pet to start a fight.';
}

/**
 * The pets currently on screen. Clicking one aims the buttons above at it;
 * the X sends that one away.
 */
function renderLivePets(pets) {
  const container = $('live');
  container.textContent = '';

  // A pet may have been sent away since it was picked.
  if (target && !pets.some((pet) => pet.instanceId === target)) target = null;

  if (!pets.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '0 0 8px';
    empty.textContent = 'Nothing on screen yet - add one above.';
    container.appendChild(empty);
    return;
  }

  container.appendChild(livePetRow({ label: `All of them (${pets.length})`, id: null }));

  const seen = new Map();
  for (const pet of pets) {
    const index = (seen.get(pet.packId) ?? 0) + 1;
    seen.set(pet.packId, index);
    container.appendChild(
      livePetRow({ label: `${pet.name} ${index}`, id: pet.instanceId, removable: true }),
    );
  }
}

function livePetRow({ label, id, removable = false }) {
  const row = document.createElement('div');
  row.className = 'live-row';

  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'live-pick' + (target === id ? ' selected' : '');
  pick.textContent = label;
  pick.addEventListener('click', () => {
    target = id;
    // Repaint straight away rather than waiting for the main process.
    for (const other of $('live').querySelectorAll('.live-pick')) {
      other.classList.remove('selected');
    }
    pick.classList.add('selected');
  });
  row.appendChild(pick);

  if (removable) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'step';
    remove.textContent = '×';
    remove.title = `Send ${label} away`;
    remove.addEventListener('click', () => api.send({ type: 'remove', instanceId: id }));
    row.appendChild(remove);
  }

  return row;
}

function renderPacks(packs) {
  const container = $('packs');
  container.textContent = '';

  if (!packs.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.textContent = 'No sprite packs found. Use "Make a pet" to add one.';
    container.appendChild(empty);
    return;
  }

  for (const pack of packs) {
    const row = document.createElement('div');
    row.className = 'pack';

    const name = document.createElement('span');
    name.className = 'pack-name';
    name.textContent = pack.name;

    const minus = document.createElement('button');
    minus.className = 'step';
    minus.type = 'button';
    minus.textContent = '−';
    minus.title = `Send a ${pack.name} away`;
    minus.disabled = pack.count === 0;
    minus.addEventListener('click', () => api.send({ type: 'remove-one', packId: pack.id }));

    const count = document.createElement('span');
    count.className = 'pack-count';
    count.textContent = String(pack.count);

    const plus = document.createElement('button');
    plus.className = 'step';
    plus.type = 'button';
    plus.textContent = '+';
    plus.title = `Add a ${pack.name}`;
    plus.addEventListener('click', () => api.send({ type: 'spawn', packId: pack.id }));

    row.append(name, minus, count, plus);
    container.appendChild(row);
  }
}

boot();
