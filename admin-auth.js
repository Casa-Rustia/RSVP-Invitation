(() => {
  const sessionKey = 'celebrations-admin-demo';
  const events = ['wedding', 'debut'];
  const form = document.querySelector('#admin-login-form');

  if (form) {
    const status = document.querySelector('#login-status');
    const eventField = form.elements.event;
    const requestedEvent = new URLSearchParams(window.location.search).get('event');
    if (events.includes(requestedEvent)) eventField.value = requestedEvent;
    form.querySelector('button[type="submit"]').disabled = false;
    form.addEventListener('input', () => { status.textContent = ''; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (!form.elements.password.value.trim()) {
        status.textContent = 'Enter any password with at least one non-space character to try the demo.';
        form.elements.password.focus();
        return;
      }
      if (!events.includes(eventField.value)) return;
      try {
        sessionStorage.setItem(sessionKey, 'signed-in');
      } catch {
        status.textContent = 'Allow browser session storage to sign in to this demo.';
        return;
      }
      form.elements.password.value = '';
      window.location.assign('../' + eventField.value + '-organiser/');
    });
    return;
  }

  const event = document.body.dataset.event;
  if (!events.includes(event)) return;
  const loginUrl = '../admin-login/?event=' + event;

  function checkSession() {
    document.documentElement.classList.add('admin-locked');
    try {
      if (sessionStorage.getItem(sessionKey) === 'signed-in') {
        document.documentElement.classList.remove('admin-locked');
        return;
      }
    } catch {
      // The login page explains how to enable session storage.
    }
    window.location.replace(loginUrl);
  }

  checkSession();
  window.addEventListener('pageshow', checkSession);
  document.querySelector('#admin-logout').addEventListener('click', () => {
    try {
      sessionStorage.removeItem(sessionKey);
    } catch {
      document.querySelector('#organiser-status').textContent = 'Sign-out could not finish. Close this tab to end the demo session.';
      return;
    }
    document.documentElement.classList.add('admin-locked');
    window.location.replace(loginUrl);
  });
})();
