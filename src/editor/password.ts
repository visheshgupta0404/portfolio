import { h } from '../story/render';

/** A labelled password box with a Show tick. */
export function passwordField(label: string, kind: 'current-password' | 'new-password'): { el: HTMLElement; input: HTMLInputElement } {
  const input = h('input', { type: 'password', name: kind, autocomplete: kind, maxlength: '200', required: '', autocapitalize: 'off', spellcheck: 'false' }) as HTMLInputElement;
  const show = h('input', { type: 'checkbox' }) as HTMLInputElement;
  show.addEventListener('change', () => { input.type = show.checked ? 'text' : 'password'; });
  return { el: h('div', { class: 'ed-field' }, h('label', {}, label, input), h('label', { class: 'ed-show' }, show, 'Show')), input };
}

/** Hidden name, so the browser's password manager saves the password under one entry. */
export const ownerField = () => h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'owner', hidden: '', tabindex: '-1' });
