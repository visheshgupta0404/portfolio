/** The address to share. The `front` folder passes it on to the same site. */
export const HOME = 'https://visheshgupta.pages.dev';
/** The first address. It still works everywhere, and the private editor opens only here (its fingerprints and remembered browsers belong to this address). */
export const FIRST = 'https://portfolio.visheshg990.workers.dev';
/** The address to show to people and search engines: always the short one on the live site, the current one anywhere else (tests, this computer). */
export const shown = (origin: string): string => (origin === FIRST ? HOME : origin);
