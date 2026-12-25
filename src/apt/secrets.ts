export interface Secret { name: string; icon: string; riddle: string }
/** Three things hidden in the home, and a riddle for each. */
export const SECRETS: readonly Secret[] = [
  { name: 'Cat Whisperer', icon: '🐈', riddle: 'Someone furry sleeps above the tech stack. Say hello, five times.' },
  { name: 'Fridge Raider', icon: '🥤', riddle: 'The About me room hides a small fridge under the shelf. Empty it.' },
  { name: 'Konami Kid', icon: '🎮', riddle: 'The most famous cheat code of all still works here. No arrow keys? Type uuddlrlrba into my terminal.' },
];
/** The code for people without arrow keys, as the riddle gives it. */
export const CHEAT = 'uuddlrlrba';

const KEY = 'secrets';
/** What has been found. Kept for this visit only, on this device only, and nothing about the visitor. */
export function createSecrets(store: Pick<Storage, 'getItem' | 'setItem'> | null) {
  const names = SECRETS.map((s) => s.name);
  let before: unknown = null; try { before = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* storage is blocked, or holds something else */ }
  const found = new Set<string>(Array.isArray(before) ? names.filter((n) => before.includes(n)) : []);
  return {
    found,
    get all() { return found.size === names.length; },
    /** Returns whether it is new. */
    add(name: string): boolean {
      if (!names.includes(name) || found.has(name)) return false;
      found.add(name); try { store?.setItem(KEY, JSON.stringify([...found])); } catch { /* storage is blocked: it counts until the page is closed */ }
      return true;
    },
  };
}
