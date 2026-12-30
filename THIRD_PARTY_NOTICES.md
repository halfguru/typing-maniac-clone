# Third-Party Notices & Asset Provenance

This repository is a non-commercial, fan-made recreation of **Typing Maniac** (originally developed by Metro Games and published by MindJolt).

## Original Game & Assets

- The original Typing Maniac name, artwork, audio, fonts, word dictionary, and decompiled ActionScript are the property of their respective rights holders (Metro Games / MindJolt and their licensors).
- The SWF reference material under `reference/` is **not** distributed in this repository (it is git-ignored).
- Curated original sprites, sounds, fonts, data, and reverse-engineered constants under `public/assets/original/` and `docs/ORIGINAL_SPEC.md` are included solely to preserve and study the original game's behavior in a non-commercial fan project.
- The project's [CC BY-NC 4.0](LICENSE) license applies to the original code written for this recreation; it does not grant any rights to the original game's assets or trademarks.
- If you are a rights holder and would like content removed or adjusted, please open an issue or contact the repository owner.

## Open-Source Software

This project uses open-source dependencies; see `package-lock.json` for the complete dependency tree and their respective licenses:

- [Phaser](https://phaser.io/) — MIT
- [Vite](https://vite.dev/) — MIT
- [TypeScript](https://www.typescriptlang.org/) — Apache-2.0
- [Vitest](https://vitest.dev/) — MIT
- [Playwright](https://playwright.dev/) — Apache-2.0
- [ESLint](https://eslint.org/) — MIT
- [Prettier](https://prettier.io/) — MIT

## Tools Used for Reverse Engineering

- [JPEXS Free Flash Decompiler (FFDec)](https://github.com/jindrapetrik/jpexs-decompiler) — LGPL-3.0 (used offline for analysis/asset extraction; not bundled)
- [Ruffle](https://ruffle.rs/) — MIT/Apache-2.0 (used for reference verification; not bundled)
- [Pillow](https://python-pillow.org/) — HPND (used by the asset-cleaning script; not bundled)
