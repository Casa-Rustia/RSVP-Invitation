const storageKey = 'celebrations-guests-' + document.body.dataset.event;
const storageMessage = 'Browser storage is unavailable. Changes will last until you leave this page.';
const sampleResponses = [
  { name: 'Maya Santos', seats: [1, 1], attending: true },
  { name: 'Alex Reyes', seats: [2], attending: true },
  { name: 'Jamie Cruz', seats: [0, 0], attending: true },
  { name: 'Sam Rivera', seats: [], attending: false }
];

function readResponses() {
  const saved = localStorage.getItem(storageKey);
  let entries;
  try {
    entries = JSON.parse(saved);
  } catch {
    // Use the demo list when the saved value cannot be read as JSON.
  }
  if (!Array.isArray(entries)) {
    return sampleResponses.map(entry => ({ ...entry, seats: [...entry.seats] }));
  }
  return entries.filter(entry => typeof entry?.name === 'string' && entry.name.trim() &&
    typeof entry.attending === 'boolean' && Array.isArray(entry.seats) &&
    (!entry.attending || entry.seats.length > 0)
  ).map(entry => ({
    ...entry,
    seats: entry.attending
      ? entry.seats.map(table => Number.isSafeInteger(table) && table >= 0 ? table : 0)
      : []
  }));
}

function reportStorageError() {
  document.querySelector('#organiser-status')?.replaceChildren(storageMessage);
}

let responses = [];
let unsavedResponses = false;

function refreshResponses() {
  if (unsavedResponses) return;
  try {
    responses = readResponses();
  } catch {
    if (!responses.length) {
      responses = sampleResponses.map(entry => ({ ...entry, seats: [...entry.seats] }));
    }
    reportStorageError();
  }
}

refreshResponses();

async function updateResponses(change, keepUnsaved = false) {
  let started = false;
  function update() {
    started = true;
    refreshResponses();
    const next = responses.map(entry => ({ ...entry, seats: [...entry.seats] }));
    if (!change(next)) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      responses = next;
      unsavedResponses = false;
      return true;
    } catch {
      if (keepUnsaved) {
        responses = next;
        unsavedResponses = true;
      }
      reportStorageError();
      return false;
    }
  }

  if (!navigator.locks) return update();
  try {
    return await navigator.locks.request(storageKey, update);
  } catch (error) {
    if (started) throw error;
    // Browsers can expose Web Locks while denying access for local files.
    return update();
  }
}
