const summary = document.querySelector('#attendance-summary');
const organiserStatus = document.querySelector('#organiser-status');
const seating = document.querySelector('#seating');
const unseatGuest = document.querySelector('#unseat-guest');
let selectedGuest;
let draggedGuest;
let assigningGuest = false;

function renderSeating() {
  const counts = Array(layout.length).fill(0);
  let declines = 0;
  for (const response of responses) {
    if (!response.attending) {
      declines++;
      continue;
    }
    for (const table of response.seats) counts[table < layout.length ? table : 0]++;
  }
  const total = counts.reduce((sum, count) => sum + count, 0);
  summary.textContent = `${total} attending · ${total - counts[0]} seated · ${counts[0]} unassigned · ${declines} declined RSVPs`;
  updateTableOccupancy(counts);
  seating.replaceChildren();

  for (const [responseIndex, response] of responses.entries()) {
    if (!response.attending) continue;
    response.seats.forEach((table, seatIndex) => {
      const guest = { responseIndex, seatIndex, name: response.name };
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'guest-card';
      button.draggable = true;
      button.textContent = seatIndex === 0 ? response.name : `Guest of ${response.name}`;
      const placement = document.createElement('span');
      placement.textContent = table && table < layout.length ? `Table ${table}` : 'Unassigned';
      button.append(placement);
      const isSelected = selectedGuest?.responseIndex === responseIndex && selectedGuest.seatIndex === seatIndex;
      button.setAttribute('aria-pressed', String(isSelected));
      button.addEventListener('click', () => {
        selectedGuest = isSelected ? undefined : guest;
        renderSeating();
        seating.children[guestIndex].focus();
      });
      button.addEventListener('dragstart', event => {
        draggedGuest = guest;
        event.dataTransfer.setData('text/plain', button.textContent);
        event.dataTransfer.effectAllowed = 'move';
      });
      button.addEventListener('dragend', () => {
        draggedGuest = undefined;
        floor.querySelector('.drop-target')?.classList.remove('drop-target');
      });
      const guestIndex = seating.children.length;
      seating.append(button);
    });
  }
  const selectedTable = selectedGuest && responses[selectedGuest.responseIndex]?.seats[selectedGuest.seatIndex];
  unseatGuest.disabled = !(selectedTable > 0 && selectedTable < layout.length);
}

async function assignGuest(guest, table) {
  if (assigningGuest) return;
  assigningGuest = true;
  const { responseIndex, seatIndex } = guest;
  let problem;
  try {
    const saved = await updateResponses(entries => {
      const response = entries[responseIndex];
      if (!response?.attending || response.name !== guest.name || seatIndex >= response.seats.length) {
        problem = 'The guest list changed. Select the guest again.';
        selectedGuest = undefined;
        return false;
      }
      const occupied = entries.reduce((total, entry) =>
        total + entry.seats.filter(seat => seat === table).length, 0);
      if (table && response.seats[seatIndex] !== table && occupied >= layout[table].capacity) {
        problem = `Table ${table} is full. Choose another table.`;
        return false;
      }
      response.seats[seatIndex] = table;
      selectedGuest = undefined;
      return true;
    }, true);
    const name = seatIndex === 0 ? guest.name : `Guest of ${guest.name}`;
    if (problem) organiserStatus.textContent = problem;
    if (saved) {
      organiserStatus.textContent = table ? `${name} seated at Table ${table}.` : `${name} unassigned.`;
    }
    renderSeating();
  } finally {
    assigningGuest = false;
  }
}

unseatGuest.addEventListener('click', async () => {
  if (selectedGuest) await assignGuest(selectedGuest, 0);
  seating.querySelector('button')?.focus();
});

const floor = document.querySelector('#floor-plan');
const itemPicker = document.querySelector('#floor-item');
const shapeField = document.querySelector('#floor-shape-field');
const shapePicker = document.querySelector('#floor-shape');
const xField = document.querySelector('#floor-x');
const yField = document.querySelector('#floor-y');
const layoutKey = storageKey + '-layout';
const sizeKey = layoutKey + '-size';
document.querySelector('#reset-demo').addEventListener('click', () => {
  if (!window.confirm('Reset this event’s demo? Your added RSVPs, seating assignments, and floor changes will be removed.')) return;
  try {
    for (const key of [storageKey, layoutKey, sizeKey]) localStorage.removeItem(key);
  } catch {
    organiserStatus.textContent = 'The reset could not finish because browser storage is unavailable. Please try again.';
    return;
  }
  window.location.reload();
});
const orientationButtons = document.querySelectorAll('[data-angle]');
const sizeFields = {
  width: document.querySelector('#floor-width'),
  height: document.querySelector('#floor-depth')
};
const floorSize = {};

const floorViewport = floor.parentElement;
let floorScale = 1;

function applyFloorSize() {
  const width = floorSize.width ?? Math.max(620, floorViewport.clientWidth);
  const height = floorSize.height ?? Math.min(860, Math.max(540, Math.round(window.innerHeight * .72)));
  floorScale = Math.min(1, Math.max(1, floorViewport.clientWidth) / width,
    Math.max(1, window.innerHeight * .76) / height);
  floor.style.width = width + 'px';
  floor.style.height = height + 'px';
  floor.style.zoom = floorScale;
  floor.style.setProperty('--handle-scale', 1 / floorScale);
  for (const [axis, field] of Object.entries(sizeFields)) {
    field.value = floorSize[axis] ?? '';
    field.placeholder = axis === 'width' ? width : height;
  }
}

function saveFloorSize() {
  try {
    localStorage.setItem(sizeKey, JSON.stringify(floorSize));
    organiserStatus.textContent = '';
  } catch {
    organiserStatus.textContent = 'Browser storage is unavailable. Changes will last until you leave this page.';
  }
}
const chairField = document.querySelector('#floor-chair-field');
const chairInput = document.querySelector('#floor-chair-count');
const addTable = document.querySelector('#add-table');
const defaultCapacity = 6;
const tableShapes = ['round', 'square', 'rectangle'];
const layout = [
  { shape: 'stage', x: 50, y: 6 },
  ...Array.from({ length: 4 }, (_, index) => ({
    shape: 'round',
    capacity: defaultCapacity,
    x: index % 2 ? 77 : 23,
    y: index < 2 ? 39 : 78
  }))
];

function percent(value) {
  return Math.round(Math.min(100, Math.max(0, value)));
}

try {
  const savedLayout = JSON.parse(localStorage.getItem(layoutKey));
  if (Array.isArray(savedLayout)) {
    while (layout.length < savedLayout.length) {
      layout.push({ shape: 'round', capacity: defaultCapacity, x: 50, y: 50 });
    }
  }
  layout.forEach((item, index) => {
    const saved = savedLayout?.[index];
    if (!Number.isFinite(saved?.x) || !Number.isFinite(saved?.y)) return;
    item.x = percent(saved.x);
    item.y = percent(saved.y);
    if (Number.isFinite(saved.rotation)) item.rotation = saved.rotation;
    if (index && tableShapes.includes(saved.shape)) item.shape = saved.shape;
    if (index && Number.isInteger(saved.capacity) && saved.capacity >= 1 && saved.capacity <= 20) {
      item.capacity = saved.capacity;
    }
  });
} catch {
  organiserStatus.textContent = 'Browser storage is unavailable. Changes will last until you leave this page.';
}

try {
  const savedSize = JSON.parse(localStorage.getItem(sizeKey));
  for (const [axis, field] of Object.entries(sizeFields)) {
    field.value = savedSize?.[axis] ?? '';
    if (field.value && field.validity.valid) floorSize[axis] = field.valueAsNumber;
  }
} catch {
  organiserStatus.textContent = 'Browser storage is unavailable. Changes will last until you leave this page.';
}

function saveLayout() {
  try {
    localStorage.setItem(layoutKey, JSON.stringify(layout));
    organiserStatus.textContent = '';
  } catch {
    organiserStatus.textContent = 'Browser storage is unavailable. Changes will last until you leave this page.';
  }
}

function positionPiece(piece, item) {
  piece.dataset.shape = item.shape;
  if (item.capacity) {
    const columns = Math.ceil(item.capacity / 2);
    const chairs = piece.querySelectorAll('.floor-chair');
    piece.style.setProperty('--table-width', Math.max(item.shape === 'rectangle' ? 106 : 80, columns * 16 + 18) + 'px');
    for (const [seat, chair] of chairs.entries()) {
      if (item.shape === 'round') {
        const angle = 2 * Math.PI * seat / item.capacity - Math.PI / 2;
        chair.style.left = (50 + 44 * Math.cos(angle)) + '%';
        chair.style.top = (50 + 44 * Math.sin(angle)) + '%';
      } else {
        chair.style.left = ((seat % columns + 1) * 100 / (columns + 1)) + '%';
        chair.style.top = seat < columns ? '7px' : 'calc(100% - 7px)';
      }
    }
  }
  piece.style.transform = `rotate(${item.rotation ?? 0}deg)`;
  const boxSize = piece.getBoundingClientRect();
  const bounds = { width: boxSize.width / floorScale, height: boxSize.height / floorScale };
  piece.style.left = ((floor.clientWidth - bounds.width) * item.x / 100 + (bounds.width - piece.offsetWidth) / 2) + 'px';
  piece.style.top = ((floor.clientHeight - bounds.height) * item.y / 100 + (bounds.height - piece.offsetHeight) / 2) + 'px';
}

function selectPiece(index) {
  const item = layout[index];
  itemPicker.value = index;
  shapeField.hidden = index === 0;
  chairField.hidden = index === 0;
  chairInput.value = item.capacity ?? '';
  shapePicker.value = item.shape;
  for (const button of orientationButtons) {
    button.setAttribute('aria-pressed', String((item.rotation ?? 0) % 180 === Number(button.dataset.angle)));
  }
  xField.value = item.x;
  yField.value = item.y;
  pieces.forEach((piece, pieceIndex) => {
    piece.setAttribute('aria-pressed', String(pieceIndex === index));
  });
}

function createPiece(item, index) {
  const label = index ? `Table ${index}` : 'Stage';
  itemPicker.add(new Option(label, index));
  const piece = document.createElement('button');
  piece.type = 'button';
  piece.className = 'floor-piece';
  const surface = document.createElement('span');
  surface.className = 'floor-surface';
  surface.textContent = label;
  piece.append(surface);
  if (index) {
    const count = document.createElement('span');
    count.className = 'floor-count';
    surface.append(count);

  }
  floor.append(piece);
  let moved = false;
  piece.addEventListener('click', event => {
    if (moved && event.detail) return;
    selectPiece(index);
    if (index && selectedGuest) assignGuest(selectedGuest, index);
  });
  if (index) {
    piece.addEventListener('dragover', event => {
      if (!draggedGuest) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      piece.classList.add('drop-target');
    });
    piece.addEventListener('dragleave', event => {
      if (!piece.contains(event.relatedTarget)) piece.classList.remove('drop-target');
    });
    piece.addEventListener('drop', event => {
      event.preventDefault();
      piece.classList.remove('drop-target');
      const guest = draggedGuest;
      draggedGuest = undefined;
      if (guest) assignGuest(guest, index);
    });
  }

  let drag;
  piece.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    const box = piece.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - box.left, y: event.clientY - box.top,
      startX: event.clientX, startY: event.clientY };
    piece.setPointerCapture(event.pointerId);
    selectPiece(index);
  });
  piece.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
    const box = floor.getBoundingClientRect();
    const boxSize = piece.getBoundingClientRect();
    const bounds = { width: boxSize.width / floorScale, height: boxSize.height / floorScale };
    moved = true;
    item.x = percent(((event.clientX - box.left - drag.x) / floorScale - floor.clientLeft) * 100 / Math.max(1, floor.clientWidth - bounds.width));
    item.y = percent(((event.clientY - box.top - drag.y) / floorScale - floor.clientTop) * 100 / Math.max(1, floor.clientHeight - bounds.height));
    positionPiece(piece, item);
    selectPiece(index);
  });
  piece.addEventListener('lostpointercapture', () => {
    drag = undefined;
    if (moved) saveLayout();
  });
  return piece;
}

const pieces = layout.map(createPiece);

function updateTableOccupancy(counts) {
  pieces.slice(1).forEach((piece, index) => {
    const occupied = counts[index + 1];
    const { capacity } = layout[index + 1];
    piece.querySelector('.floor-count').textContent = occupied + ' / ' + capacity;
    piece.setAttribute('aria-label', 'Table ' + (index + 1) + ', ' + occupied + ' of ' + capacity + ' seats occupied');
    const existing = [...piece.querySelectorAll('.floor-chair')];
    existing.slice(capacity).forEach(chair => chair.remove());
    for (let seat = 0; seat < capacity; seat++) {
      const chair = existing[seat] ?? document.createElement('span');
      if (!existing[seat]) {
        chair.className = 'floor-chair';
        chair.setAttribute('aria-hidden', 'true');
        piece.append(chair);
      }
      chair.classList.toggle('occupied', seat < occupied);
    }
    positionPiece(piece, layout[index + 1]);
  });
}

itemPicker.addEventListener('change', () => selectPiece(Number(itemPicker.value)));
shapePicker.addEventListener('change', () => {
  const index = Number(itemPicker.value);
  if (!index) return;
  layout[index].shape = shapePicker.value;
  positionPiece(pieces[index], layout[index]);
  saveLayout();
});

for (const [field, axis] of [[xField, 'x'], [yField, 'y']]) {
  field.addEventListener('change', () => {
    const index = Number(itemPicker.value);
    const item = layout[index];
    if (Number.isFinite(field.valueAsNumber)) item[axis] = percent(field.valueAsNumber);
    field.value = item[axis];
    positionPiece(pieces[index], item);
    saveLayout();
  });
}

chairInput.addEventListener('change', () => {
  const index = Number(itemPicker.value);
  if (!index) return;
  const item = layout[index];
  const occupied = responses.reduce((total, response) =>
    total + response.seats.filter(table => table === index).length, 0);
  const capacity = chairInput.valueAsNumber;
  if (!chairInput.validity.valid || !Number.isInteger(capacity) || capacity < occupied) {
    organiserStatus.textContent = 'Choose 1 to 20 chairs and keep enough seats for the guests already assigned.';
    chairInput.value = item.capacity;
    return;
  }
  item.capacity = capacity;
  saveLayout();
  renderSeating();
});

addTable.addEventListener('click', () => {
  const index = layout.length;
  const item = { shape: 'round', capacity: defaultCapacity, x: 10 + (index * 17) % 80, y: 25 + (index * 19) % 65 };
  layout.push(item);
  pieces.push(createPiece(item, index));
  saveLayout();
  renderSeating();
  selectPiece(index);
  pieces[index].focus();
});

for (const button of orientationButtons) {
  button.addEventListener('click', () => {
    const index = Number(itemPicker.value);
    const item = layout[index];
    item.rotation = Number(button.dataset.angle);
    positionPiece(pieces[index], item);
    selectPiece(index);
    saveLayout();
  });
}

for (const handle of floor.querySelectorAll('[data-resize]')) {
  const axes = handle.dataset.resize === 'both' ? ['width', 'height'] : [handle.dataset.resize];
  let resize;
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    resize = {
      id: event.pointerId,
      width: floor.offsetWidth,
      height: floor.offsetHeight,
      x: event.clientX,
      y: event.clientY,
      scale: floorScale,
      changed: false
    };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (resize?.id !== event.pointerId) return;
    const delta = { width: event.clientX - resize.x, height: event.clientY - resize.y };
    for (const axis of axes) {
      const { min, max } = sizeFields[axis];
      floorSize[axis] = Math.round(Math.max(Number(min), Math.min(Number(max), resize[axis] + delta[axis] / resize.scale)));
    }
    resize.changed = true;
    fitFloor();
  });
  handle.addEventListener('lostpointercapture', () => {
    if (resize?.changed) saveFloorSize();
    resize = undefined;
  });
}

for (const [axis, field] of Object.entries(sizeFields)) {
  field.addEventListener('change', () => {
    if (!field.validity.valid) {
      organiserStatus.textContent = 'Enter a floor dimension between 360 and 3,000 pixels.';
      fitFloor();
      return;
    }
    if (field.value) floorSize[axis] = field.valueAsNumber;
    else delete floorSize[axis];
    fitFloor();
    saveFloorSize();
  });
}

document.querySelector('#floor-reset').addEventListener('click', () => {
  delete floorSize.width;
  delete floorSize.height;
  fitFloor();
  saveFloorSize();
});

fitFloor();
selectPiece(0);
renderSeating();

function refreshSeating() {
  if (assigningGuest || unsavedResponses) return;
  refreshResponses();
  const selected = selectedGuest && responses[selectedGuest.responseIndex];
  if (selectedGuest && (!selected?.attending || selected.name !== selectedGuest.name ||
      selectedGuest.seatIndex >= selected.seats.length)) {
    selectedGuest = undefined;
  }
  renderSeating();
}

window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) refreshSeating();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshSeating();
});
function fitFloor() {
  applyFloorSize();
  pieces.forEach((piece, index) => positionPiece(piece, layout[index]));
}

new ResizeObserver(() => {
  pieces.forEach((piece, index) => positionPiece(piece, layout[index]));
}).observe(floor);

new ResizeObserver(fitFloor).observe(floorViewport.parentElement);
window.addEventListener('resize', fitFloor);

// Keep one row per person so parties split across tables retain their placements.
function guestListRows() {
  return responses.flatMap(response => {
    const partySize = response.attending ? response.seats.length : 0;
    if (!response.attending) return [[response.name, response.name, 'Declined', 0, '']];
    return response.seats.map((table, index) => [
      index === 0 ? response.name : `Guest ${index + 1} of ${response.name}`,
      response.name,
      'Attending',
      partySize,
      table > 0 && table < layout.length ? table : 'Unassigned'
    ]);
  });
}

function csvCell(value) {
  let text = String(value);
  // Spreadsheet programs can interpret user-entered names as formulas.
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

document.querySelector('#export-guests').addEventListener('click', () => {
  if (assigningGuest) {
    organiserStatus.textContent = 'Please wait for the seating change to finish, then export.';
    return;
  }
  refreshSeating();
  const rows = [['Guest name', 'Party / RSVP name', 'RSVP status', 'Party size', 'Assigned table'], ...guestListRows()];
  const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = document.body.dataset.event + '-guest-list.csv';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const seatingPrint = document.createElement('section');
seatingPrint.id = 'seating-print';
seatingPrint.hidden = true;
document.querySelector('main').append(seatingPrint);

function buildSeatingPrint() {
  refreshSeating();
  seatingPrint.replaceChildren();
  const heading = document.createElement('h1');
  heading.textContent = document.querySelector('#organiser-title').textContent;
  const totals = document.createElement('p');
  totals.textContent = summary.textContent;
  seatingPrint.append(heading, totals);
  const attendees = guestListRows().filter(row => row[2] === 'Attending');
  const groups = new Map();
  for (const row of attendees) {
    const table = row[4];
    if (!groups.has(table)) groups.set(table, []);
    groups.get(table).push(row);
  }
  const tables = [...groups.keys()].sort((a, b) => {
    if (a === 'Unassigned') return 1;
    if (b === 'Unassigned') return -1;
    return a - b;
  });
  for (const table of tables) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    const guests = groups.get(table);
    title.textContent = (table === 'Unassigned' ? table : `Table ${table}`) + ` · ${guests.length} attending`;
    const list = document.createElement('ul');
    for (const row of guests) {
      const item = document.createElement('li');
      item.textContent = row[0];
      list.append(item);
    }
    section.append(title, list);
    seatingPrint.append(section);
  }
  if (!attendees.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No attending guests yet.';
    seatingPrint.append(empty);
  }
}

document.querySelector('#print-seating').addEventListener('click', () => {
  if (assigningGuest) {
    organiserStatus.textContent = 'Please wait for the seating change to finish, then print.';
    return;
  }
  buildSeatingPrint();
  window.print();
});
window.addEventListener('beforeprint', buildSeatingPrint);
