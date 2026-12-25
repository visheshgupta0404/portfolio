/**
 * English numbers and dates, put together by hand. The browser can do it too, but the first time it does, it loads all its
 * language data: a third of a second on a laptop, over a second on a phone, while the front door is waiting.
 */
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** 1141 → "1,141" */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
/** "December 25, 2026" (UTC) */
export const longDate = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
/** The day it is where the visitor is. */
export const today = (d = new Date()) => longDate(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
