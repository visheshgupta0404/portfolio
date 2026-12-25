# His voice

The figure can speak with Vishesh's own recordings. The feature is built, and **off until there are recordings**: with the
list in [src/data/voice.ts](../src/data/voice.ts) empty, nothing is loaded and nothing changes. No voice is generated or cloned.

## How it behaves

- One recording per room. It plays once, when a visitor arrives there with the sound on.
- It is fetched only then, or while the visitor is walking to that room.
- The mouth moves with the real sound, the music steps back, and the captions show what is said.
- The sound button silences it, and so does leaving the room. The self-playing tour waits until he has finished.

## Adding a recording

1. Record one file per room: your own voice, a quiet place, 10 to 25 seconds. Save it as MP3, mono, 96 kbit/s (under 300 KB)
   in `public/voice/`. The repository is public, so the recording is too.
2. Add it to the list, with its captions and the second each one starts:

   ```ts
   export const VOICE = {
     gaming: { file: 'about.mp3', lines: [[0, "Hey, I'm Vishesh."], [2.1, 'Come on in, I will show you around.']] },
   };
   ```

   The rooms are `gaming` (About me), `study` (tech stack), `lab` (projects), `trophy` (leadership), `server` (GitHub) and
   `living` (contact).
3. Run `npm test`. It checks that every file is there and every recording has captions in the right order.
