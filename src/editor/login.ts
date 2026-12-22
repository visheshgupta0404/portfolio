import { startAuthentication } from '@simplewebauthn/browser';
import { h } from '../story/render';
import { api, ApiError } from './api';
import './editor.css';

async function openPanel(newDevice = false) {
  const { openEditor } = await import('./panel');
  await openEditor(newDevice);
}

/** Opens the editor from a one-time link, then offers to add this device's fingerprint. */
export async function openLink(token: string) {
  try {
    await api('/api/auth/link', { method: 'POST', body: { token } });
  } catch (e) {
    return openLogin(e instanceof ApiError ? e.message : 'No connection. Check your internet and try again.');
  }
  await openPanel(true);
}

/** Sign-in box: one button, and the fingerprint prompt opens by itself. If already signed in, goes straight to the editor. */
export async function openLogin(problem = '') {
  const { admin } = await api<{ admin: boolean }>('/api/auth/session');
  if (admin) return openPanel();
  if (document.querySelector('.ed-login')) return;

  const msg = h('p', { class: 'ed-msg', role: 'alert' }, problem);
  const passBtn = h('button', { class: 'btn primary', type: 'button' }, 'Use my fingerprint') as HTMLButtonElement;
  const close = h('button', { class: 'ed-x', type: 'button', 'aria-label': 'Close' }, '×');
  const dialog = h('div', { class: 'ed-login', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ed-login-title' },
    close, h('h2', { id: 'ed-login-title' }, 'Welcome back'),
    h('p', { class: 'ed-sub' }, 'Use your fingerprint, face or device PIN.'), passBtn, msg);
  const backdrop = h('div', { class: 'ed-backdrop' }, dialog);
  document.body.append(backdrop);
  const prevFocus = document.activeElement as HTMLElement | null;
  passBtn.focus();

  const done = () => { backdrop.remove(); prevFocus?.focus?.(); };
  close.addEventListener('click', done);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) done(); });
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });

  const signIn = async () => {
    msg.textContent = '';
    passBtn.disabled = true;
    try {
      const options = await api<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/api/auth/passkey/options', { method: 'POST', body: {} });
      const response = await startAuthentication({ optionsJSON: options });
      await api('/api/auth/passkey/verify', { method: 'POST', body: { response } });
      done();
      await openPanel();
    } catch (e) {
      msg.textContent = e instanceof ApiError ? e.message : 'Sign-in was cancelled. Press the button to try again.';
    } finally {
      passBtn.disabled = false;
    }
  };
  passBtn.addEventListener('click', signIn);
  if (!problem) void signIn();
}
