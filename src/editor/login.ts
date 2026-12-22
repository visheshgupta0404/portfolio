import { startAuthentication } from '@simplewebauthn/browser';
import { h } from '../story/render';
import { api, ApiError } from './api';
import './editor.css';

async function openPanel() {
  const { openEditor } = await import('./panel');
  await openEditor();
}

/** Sign-in dialog. If already signed in, goes straight to the editor. */
export async function openLogin() {
  const { admin } = await api<{ admin: boolean }>('/api/auth/session');
  if (admin) return openPanel();
  if (document.querySelector('.ed-login')) return;

  const msg = h('p', { class: 'ed-msg', role: 'alert' });
  const passBtn = h('button', { class: 'btn primary', type: 'button' }, 'Sign in with passkey') as HTMLButtonElement;
  const setup = h('input', { type: 'password', autocomplete: 'current-password', 'aria-label': 'Setup code', placeholder: 'Setup code', maxlength: '128' }) as HTMLInputElement;
  const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', 'aria-label': '6-digit code from your authenticator app', placeholder: '6-digit code', maxlength: '6', pattern: '[0-9]{6}' }) as HTMLInputElement;
  const backupForm = h('form', { class: 'ed-backup', hidden: '' },
    h('label', {}, 'Setup code', setup), h('label', {}, 'Authenticator code', code),
    h('button', { class: 'btn', type: 'submit' }, 'Sign in'));
  const toggle = h('button', { class: 'ed-link', type: 'button' }, 'First time here, or lost your device?');
  const close = h('button', { class: 'ed-x', type: 'button', 'aria-label': 'Close' }, '×');
  const dialog = h('div', { class: 'ed-login', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ed-login-title' },
    close, h('h2', { id: 'ed-login-title' }, 'Editor sign-in'),
    h('p', { class: 'ed-sub' }, 'Use your fingerprint, face or device PIN.'),
    passBtn, toggle, backupForm, msg);
  const backdrop = h('div', { class: 'ed-backdrop' }, dialog);
  document.body.append(backdrop);
  const prevFocus = document.activeElement as HTMLElement | null;
  passBtn.focus();

  const done = () => { backdrop.remove(); prevFocus?.focus?.(); };
  const fail = (e: unknown) => {
    msg.textContent = e instanceof ApiError ? (e.status === 503 ? 'The editor is not set up yet. On your computer, run: npm run setup-editor' : e.message) : 'Sign-in was cancelled or failed.';
  };
  close.addEventListener('click', done);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) done(); });
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
  toggle.addEventListener('click', () => { backupForm.hidden = !backupForm.hidden; if (!backupForm.hidden) setup.focus(); });

  passBtn.addEventListener('click', async () => {
    msg.textContent = '';
    passBtn.disabled = true;
    try {
      const options = await api<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/api/auth/passkey/options', { method: 'POST', body: {} });
      const response = await startAuthentication({ optionsJSON: options });
      await api('/api/auth/passkey/verify', { method: 'POST', body: { response } });
      done();
      await openPanel();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { backupForm.hidden = false; setup.focus(); }
      fail(e);
    } finally {
      passBtn.disabled = false;
    }
  });

  backupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    try {
      await api('/api/auth/backup', { method: 'POST', body: { setupCode: setup.value, code: code.value.trim() } });
      setup.value = ''; code.value = '';
      done();
      await openPanel();
    } catch (err) {
      code.value = '';
      fail(err);
    }
  });
}
