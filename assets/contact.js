const form = document.getElementById('contact');
const button = form.querySelector('button');
const error = document.getElementById('form-error');
const done = document.getElementById('sent');

form.addEventListener('submit', async e => {
  e.preventDefault();
  error.textContent = '';
  button.disabled = true;
  try {
    let res;
    try {
      res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
    } catch {
      throw new Error('Couldn’t reach the server. Check your connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Your message wasn’t sent. Try again in a moment.');
    form.hidden = true;
    done.hidden = false;
    done.focus();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});
