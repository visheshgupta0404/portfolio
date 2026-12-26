/** Where the owner types or signs in. The page behind it must not react to what happens there. */
const EDITOR = '.ed-panel, .ed-backdrop';
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/** Everything that lies over the room and handles its own clicks. */
export const OVER_ROOM = `button, a, dialog, label, .g-card, .a-map, .a-panel, .a-route, ${FIELD}, ${EDITOR}`;

const within = (t: EventTarget | null, what: string) => t instanceof Element && !!t.closest(what);

/** Someone is writing, or using the editor: single keys mean text here, not shortcuts. */
export const typing = (e: Event) => within(e.target, `${FIELD}, ${EDITOR}`);

/** A key the page may use: nobody is writing, and it is not the browser's own shortcut (Ctrl+P prints, Alt+← goes back). */
export const ourKey = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e);
