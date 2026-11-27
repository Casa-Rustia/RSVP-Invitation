const form = document.querySelector('form');
const { attendance, guests, name: guestName, email, message } = form.elements;
const guestFields = document.querySelector('#guest-fields');
const result = document.querySelector('#result');
const saveSample = document.querySelector('#save-sample');
let preview;

function updateGuestFields() {
  const attending = attendance.value === 'yes';
  guestFields.hidden = !attending;
  guests.disabled = !attending;
}

updateGuestFields();
window.addEventListener('pageshow', updateGuestFields);
form.querySelector('button[type="submit"]').disabled = false;

form.addEventListener('input', () => {
  guestName.setCustomValidity('');
  updateGuestFields();
  preview = undefined;
  saveSample.hidden = true;
  result.classList.remove('success');
  result.textContent = '';
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const name = guestName.value.trim();
  if (!name) {
    guestName.setCustomValidity('Enter your name to preview your RSVP.');
    guestName.reportValidity();
    return;
  }

  const attending = attendance.value === 'yes';
  const guestCount = Number(guests.value);
  if (attending && (!Number.isSafeInteger(guestCount) || guestCount < 1 || guestCount > 2)) {
    result.textContent = 'Select one or two guests, including yourself.';
    return;
  }
  preview = {
    name,
    email: email.value.trim(),
    message: message.value.trim(),
    attending,
    seats: Array(attending ? guestCount : 0).fill(0)
  };
  const response = attending
    ? `Attending with ${guestCount} ${guestCount === 1 ? 'guest' : 'guests'} total, including you.`
    : 'Unable to attend.';
  result.classList.add('success');
  result.textContent = `Thanks, ${name}! ${response} You can add this sample RSVP to the organiser’s guest list below.`;
  saveSample.hidden = false;
});

saveSample.addEventListener('click', async () => {
  if (!preview || saveSample.disabled) return;
  const entry = preview;
  saveSample.disabled = true;
  let saved = false;
  try {
    saved = await updateResponses(entries => entries.push(entry));
  } catch {
    // Keep the preview available so the guest can retry a failed save.
  } finally {
    saveSample.disabled = false;
  }
  if (preview !== entry) return;
  if (saved) preview = undefined;
  saveSample.hidden = saved;
  result.classList.toggle('success', saved);
  result.textContent = saved
    ? 'Sample RSVP added to the organiser guest list in this browser.'
    : 'The sample RSVP could not be saved. Try again or check your browser storage settings.';
});
