import { h } from './dom.js';

const login = document.getElementById('login');
const password = document.getElementById('password');
const status = document.getElementById('status');
const list = document.getElementById('messages');

async function api(url, body, method = 'GET') {
  const res = await fetch(url, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  } : { method });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status });
  return data;
}

const showCount = () => { status.textContent = list.children.length ? '' : 'No messages.'; };

// The first click asks, the second deletes.
async function remove(message, button) {
  if (!button.dataset.sure) {
    button.dataset.sure = 'yes';
    button.textContent = 'Delete for good?';
    return;
  }
  button.disabled = true;
  try {
    await api(`/api/messages?id=${message.id}`, null, 'DELETE');
    button.closest('li').remove();
    showCount();
  } catch (e) {
    button.disabled = false;
    status.textContent = e.message;
  }
}

const row = message => h('li', { class: 'message' },
  h('p', { class: 'message-from' }, `${message.email || 'No email given'}, ${new Date(message.createdAt).toLocaleString()}`),
  h('p', { class: 'message-text' }, message.message),
  h('div', { class: 'message-actions' },
    message.email && h('a', { class: 'btn btn-quiet', href: `mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent('German Word Maker')}` }, 'Reply'),
    h('button', { class: 'btn btn-quiet', type: 'button', onClick: e => remove(message, e.currentTarget) }, 'Delete')
  )
);

async function load() {
  try {
    const { messages } = await api('/api/messages');
    login.hidden = true;
    list.replaceChildren(...messages.map(row));
    showCount();
  } catch (e) {
    status.textContent = e.status === 401 ? '' : e.message;
    if (e.status === 401) {
      login.hidden = false;
      password.focus();
    }
  }
}

login.addEventListener('submit', async e => {
  e.preventDefault();
  status.textContent = '';
  try {
    await api('/api/approvals', { password: password.value });
    password.value = '';
    await load();
  } catch (err) {
    status.textContent = err.message;
  }
});

load();
