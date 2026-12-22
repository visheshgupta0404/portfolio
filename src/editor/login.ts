import { startAuthentication } from '@simplewebauthn/browser';
import { h } from '../story/render';
import { api, ApiError } from './api';
import { ownerField, passwordField } from './password';
import { newSalt, stretch, weakness } from './stretch';
import './editor.css';

/** What the server wants after the first lock: the password, or (first time only) a new one. */
type Step = { step: 'password'; salt: string } | { step: 'new' };

async function openPanel(newDevice = false) {
  const { openEditor } = await import('./panel');
  await openEditor(newDevice);
}

/** The sign-in box. Returns a function that closes it. */
function box(title: string, sub: string, ...content: HTMLElement[]): () => void {
  document.querySelector('.ed-backdrop')?.remove();
  const close = h('button', { class: 'ed-x', type: 'button', 'aria-label': 'Close' }, '×');
  const dialog = h('div', { class: 'ed-login', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ed-login-title' },
    close, h('h2', { id: 'ed-login-title' }, title), h('p', { class: 'ed-sub' }, sub), ...content);
  const backdrop = h('div', { class: 'ed-backdrop' }, dialog);
  const prevFocus = document.activeElement as HTMLElement | null;
  document.body.append(backdrop);
  const done = () => { backdrop.remove(); prevFocus?.focus?.(); };
  close.addEventListener('click', done);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) done(); });
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
  return done;
}

/** Second lock: asks for the password, or lets the owner choose one the first time. */
function askPassword(next: Step, newDevice: boolean) {
  const fresh = next.step === 'new';
  const { el, input } = passwordField(fresh ? 'New password' : 'Password', fresh ? 'new-password' : 'current-password');
  const go = h('button', { class: 'btn primary', type: 'submit' }, fresh ? 'Save password' : 'Unlock') as HTMLButtonElement;
  const msg = h('p', { class: 'ed-msg', role: 'alert' });
  const form = h('form', { class: 'ed-pass' }, ownerField(), el, go, msg);
  const done = fresh
    ? box('Choose your password', 'You will need it every time, after your fingerprint. At least 10 characters.', form)
    : box('Enter your password', 'One more step and you’re in.', form);
  input.focus();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const weak = fresh ? weakness(input.value) : '';
    if (weak) { msg.textContent = weak; return; }
    msg.textContent = '';
    go.disabled = true;
    try {
      const salt = next.step === 'new' ? newSalt() : next.salt;
      const proof = await stretch(input.value, salt);
      await api(fresh ? '/api/auth/password/new' : '/api/auth/password', { method: 'POST', body: fresh ? { salt, proof } : { proof } });
      done();
      await openPanel(newDevice);
    } catch (err) {
      msg.textContent = err instanceof ApiError ? err.message : 'No connection. Check your internet and try again.';
      input.select();
    } finally {
      go.disabled = false;
    }
  });
}

/** Opens the editor from a one-time link: password next, then it offers to add this device's fingerprint. */
export async function openLink(token: string) {
  let next: Step;
  try {
    next = await api<Step>('/api/auth/link', { method: 'POST', body: { token } });
  } catch (e) {
    return openLogin(e instanceof ApiError ? e.message : 'No connection. Check your internet and try again.');
  }
  askPassword(next, true);
}

/** Fingerprint first (the prompt opens by itself), then the password. If already signed in, goes straight to the editor. */
export async function openLogin(problem = '') {
  if (document.querySelector('.ed-login')) return;
  const state = await api<{ admin: boolean } & Partial<Step>>('/api/auth/session');
  if (state.admin) return openPanel();
  if (state.step && !problem) return askPassword(state as Step, false);

  const msg = h('p', { class: 'ed-msg', role: 'alert' }, problem);
  const passBtn = h('button', { class: 'btn primary', type: 'button' }, 'Use my fingerprint') as HTMLButtonElement;
  box('Welcome back', 'Use your fingerprint, face or device PIN.', passBtn, msg);
  passBtn.focus();

  const signIn = async () => {
    msg.textContent = '';
    passBtn.disabled = true;
    try {
      const options = await api<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/api/auth/passkey/options', { method: 'POST', body: {} });
      const response = await startAuthentication({ optionsJSON: options });
      askPassword(await api<Step>('/api/auth/passkey/verify', { method: 'POST', body: { response } }), false);
    } catch (e) {
      msg.textContent = e instanceof ApiError ? e.message : 'Sign-in was cancelled. Press the button to try again.';
    } finally {
      passBtn.disabled = false;
    }
  };
  passBtn.addEventListener('click', signIn);
  if (!problem) void signIn();
}
