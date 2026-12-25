The owner's character (general look only), used by the tour (`src/apt/me.ts`). Built by `scripts/avatar/`; do not edit by hand.
`me.bin` holds the shapes, colours and skeleton (gzip). It is sculpted from scratch: no photo is used.
If the file is missing, the tour falls back to the simple figure.
`light.bin` is the soft light of the rooms, made by `scripts/light/bake.mjs` (`src/intro/light.bin`: the same for the opening film).
The build gives these files a name that depends on what is in them, so browsers can keep them for a year.
`me.bin` is packed by `scripts/avatar/squeeze.py` and opened by `src/apt/unpack.ts`: 612 KB instead of 2,006 KB, with a face that is the same to 0.03 mm.
