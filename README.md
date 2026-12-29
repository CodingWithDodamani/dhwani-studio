# ಧ್ವನಿ Studio (Dhwani Studio)

> A free, 100% local in-browser voice cleanup, effects, and audio export studio inspired by tactile hardware consoles — no uploads, no accounts required.

*ಧ್ವನಿ (Dhwani / Dhvani) means "sound" or "voice" in Kannada. The app interface currently uses the romanized spelling **Dhvani Studio** alongside the Kannada script.*

<!-- Badges (replace bracketed placeholders with your repository values) -->
[![License](https://img.shields.io/badge/license-[LICENSE]-orange.svg)](./LICENSE)
[![Build Status](https://img.shields.io/badge/build-[PASSING%20|%20CI%20LINK]-brightgreen.svg)]([your-ci-workflow-url])
[![Live Demo](https://img.shields.io/badge/demo-[LIVE%20APP]-blue.svg)]([your-live-demo-url])
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-ff9d34.svg)](#contributing)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF.svg?logo=vite&logoColor=white)](https://vite.dev/)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Demo & Screenshots](#demo--screenshots)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [Optional Repository Extras](#optional-repository-extras)
  - [`CONTRIBUTING.md` Outline](#contributingmd-outline)
  - [Suggested `.gitignore`](#suggested-gitignore)
  - [Issue Template Note](#issue-template-note)
- [License](#license)
- [Acknowledgments](#acknowledgments)

---

## Overview

**ಧ್ವನಿ Studio (Dhwani Studio)** turns a standard web browser into a responsive voice processing desk for podcasters, narrators, YouTubers, educators, and creators. Open an audio or video file (WAV, MP3, M4A, MP4, MOV) or record straight from your microphone, clean up background noise and room imperfections, shape your vocal tone and creative effects, compare Before vs. After with level matching, and export finished WAV or MP3 files.

Every step runs **100% locally in your browser** using the Web Audio API and client-side encoding — recordings are never uploaded to a server.

---

## Key Features

- **Tactile Hardware Player & Metering**: Interactive Waveform / Spectrum LCD display with zoom/fit controls, trim handles, silence cutting, Before / After A/B comparison with level matching, Undo / Redo, microphone recording, analog VU meter, PPM readout, and live LUFS / peak display.
- **Basic Clean Mode**: One-knob noise removal with switch, 10 voice EQ presets (plus custom) via a compact preset stepper, Clicks / De-esser / Leveler toggles, loudness target selector (`−14 LUFS` YouTube/Reels or `−16 LUFS` Podcast), and one-click WAV download.
- **Advanced Clean Console (Folder-Tabbed)**:
  - **Cleanup**: Noise reduction with **Auto** and waveform drag-**Select** noise profile capture, plus hum notch control.
  - **Tone**: Vocal shaping, saturation, and Pro Tone controls with cream ceramic rotary knobs.
  - **EQ**: Interactive amber EQ curve LCD with draggable band nodes paired with 10 orange vertical graphic faders and custom preset saving.
- **Creative Effects & Throws**:
  - **Space & depth**: Reverb (9 presets via stepper), Delay, Choir, and a semicircular L–M–R stereo width gauge.
  - **Voice**: Character presets (9), Pitch, Auto-tune with a tactile 1-octave mini piano keyboard and horizontal Glide slider, plus Ending control.
  - **FX Throw Mode**: Drag-highlight a word on the waveform to apply whoosh-in and echo throws.
- **Flexible Export Page**: 6 encoding option groups — Format (`WAV` / `MP3`), Quality (`16-bit` / `24-bit`), Sample rate (`48 kHz` / `44.1 kHz`), Channels (`Stereo` / `Mono`), Loudness (`−14` / `−16 LUFS`), and Peak limit (`−1` / `−2 dB`) — with compact preview player.
- **Built-in User Guide, Themes & Responsive Nav**: 6-chapter in-app guide, persistent Light and Dark themes, contextual bottom dock (`Clean · Effects [N] · Export` with active FX count, `FX off`, and `Save my settings / Default`), and a mobile-friendly collapsible navigation menu with reduced-motion support.

---

## Demo & Screenshots

- **Live Demo**: `[your-live-demo-url]`

Add screenshots captured from your deployment under a `docs/` or `assets/` folder and replace the placeholders below:

| Desktop (Light Theme) | Effects / Voice Console | Mobile Navigation Drawer |
| :---: | :---: | :---: |
| `![Desktop Light]([path/to/desktop-light.png])` | `![Effects Voice]([path/to/effects-voice.png])` | `![Mobile Menu Dark]([path/to/mobile-menu-dark.png])` |

---

## Tech Stack

- **UI Framework**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite 8](https://vite.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) + custom CSS design tokens for Light/Dark hardware themes
- **Audio Engine**: Browser Web Audio API with pure TypeScript DSP & metering utilities
- **MP3 Encoding**: [`@breezystack/lamejs`](https://github.com/breezystack/lamejs) (client-side LAME encoder)
- **Icons & Motion**: [`lucide-react`](https://lucide.dev/), [`motion`](https://motion.dev/)
- **Testing**: Node.js built-in test runner (`node:test`) via [`tsx`](https://tsx.is/)

---

## Prerequisites

- **Node.js**: `v18+` recommended (required for Vite and `node:test`)
- **npm** (bundled with Node.js) or another compatible package manager
- **Modern Web Browser**: Chrome, Edge, Firefox, or Safari with Web Audio API support (microphone access requires `https://` or `http://localhost`)

---

## Installation

```bash
# 1. Clone the repository
git clone [your-repository-url]
cd [your-repository-folder]

# 2. Install dependencies
npm install
```

---

## Quick Start

Start the local development server on port `3000`:

```bash
npm run dev
```

Then open `http://localhost:3000` in your browser.

### Available Scripts

```bash
# Start development server (host 0.0.0.0, port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build production bundle
npm run build

# Preview production build locally
npm run preview

# Run pure DSP & audio engine unit tests
npx tsx --test src/utils/audioEngine.test.ts src/utils/dspPro.test.ts
```

### First-Use Workflow

1. Use the built-in voice demo, click **Open file** (or drag and drop a WAV/MP3/M4A/MP4/MOV file), or press **Rec** to record from your microphone.
2. Start on **Clean** (`Basic` mode) to adjust noise reduction, pick a voice preset, and choose a loudness target (`−14 LUFS` or `−16 LUFS`).
3. Switch to `Advanced` for Cleanup, Tone, and interactive 10-band EQ, or open **Effects** to add Reverb, Delay, Character, Choir, Pitch, and Auto-tune.
4. Click **Before / After** at any time to compare your processed audio against the original.
5. Open **Export** to choose format, bit depth, sample rate, channels, loudness, and peak limit, then download your finished audio file.

---

## Configuration

No API keys or backend services are required to run the core studio locally.

- **Environment variables**: Check `.env.example` if your hosting environment defines optional variables (never commit real secrets).
- **Browser permissions**: Microphone recording requests standard browser `microphone` permission on demand.
- **Local persistence**: Theme choice, saved studio settings (`Save my settings`), and custom EQ presets are stored directly in your browser's `localStorage`.

---

## Project Structure

```text
.
├── index.html                  # App entry point, title, and metadata
├── metadata.json               # App capabilities & microphone permission config
├── package.json                # Dependencies and npm scripts
├── vite.config.ts              # Vite build configuration
├── public/                     # Static public assets
└── src/
    ├── main.tsx                # React mount point
    ├── App.tsx                 # Top-level studio state, audio graph orchestration, routing
    ├── index.css               # Design tokens, hardware styling, responsive layout
    ├── components/             # Studio UI panels (Header, Player, Basic, Advanced, Effects, Export, Guide, etc.)
    └── utils/
        ├── audioEngine.ts      # Pure audio, metering, EQ curve math, and export helpers
        ├── audioEngine.test.ts # Unit tests for audioEngine helpers
        ├── dspPro.ts           # Pure client-side DSP processing helpers
        └── dspPro.test.ts      # Unit tests for dspPro helpers
```

---

## Contributing

Contributions, bug reports, and feature ideas are welcome!

1. **Fork** the repository and create a branch from `main` (e.g., `git checkout -b feat/improve-eq-presets`).
2. **Make focused changes** matching the existing TypeScript, React, and CSS token conventions.
3. **Verify locally** before opening a Pull Request:
   - Run `npm run lint`
   - Run `npm run build`
   - Run `npx tsx --test src/utils/audioEngine.test.ts src/utils/dspPro.test.ts`
4. **Open a Pull Request** describing what changed, why it helps, and screenshots for any UI updates.

For larger features or DSP changes, please open an issue first to discuss scope and design.

---

## Optional Repository Extras

These snippets are included here as optional starting points you can copy into standalone files when publishing your GitHub repository.

### `CONTRIBUTING.md` Outline

If you choose to split contribution docs into a separate `CONTRIBUTING.md`, consider covering:

1. **Welcome & Code of Conduct** — link to `[CODE_OF_CONDUCT.md]` or community expectations.
2. **Ways to Contribute** — bug reports, DSP/audio improvements, accessibility fixes, docs, localization (including Kannada UI improvements).
3. **Development Setup** — prerequisites, fork/clone steps, `npm install`, `npm run dev`.
4. **Quality Checks** — `npm run lint`, `npm run build`, unit test command, manual browser audio checks (Light/Dark + mobile width).
5. **Pull Request Guidelines** — branch naming, concise commit messages, before/after screenshots for UI changes, zero unnecessary dependencies.
6. **Licensing Notice** — confirm contributions are submitted under `[your-license-choice]`.

### Suggested `.gitignore`

If your repo does not yet have a `.gitignore`, here is a clean starting point for Vite + Node.js projects:

```gitignore
# Dependencies
node_modules/

# Build output
dist/
dist-ssr/

# Local env files
.env
.env.local
.env.*.local

# Logs & caches
npm-debug.log*
*.log
.eslintcache
.playwright-cli/

# OS & editor files
.DS_Store
Thumbs.db
.vscode/
.idea/
```

### Issue Template Note

To make bug reports actionable on GitHub, consider adding `.github/ISSUE_TEMPLATE/bug_report.md` and `.github/ISSUE_TEMPLATE/feature_request.md` asking reporters for:

- **Bug reports**: Steps to reproduce, expected vs. actual audio/UI behavior, browser & OS version, input file format/duration (never asking users to upload private audio files), and console errors if any.
- **Feature requests**: The creator problem being solved, suggested UX behavior, and whether it fits Clean, Effects, or Export.

---

## License

`[Choose and add a LICENSE file — e.g., MIT, Apache-2.0, or GPL-3.0. This project is not licensed until you confirm and commit a license.]`

> **Dependency note**: Client-side MP3 export relies on LAME via `@breezystack/lamejs`. Review the [LAME project license (LGPL)](https://lame.sourceforge.io) when selecting your repository license and redistribution terms.

---

## Acknowledgments

- Built with the browser [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) for private, zero-upload sound processing.
- MP3 export powered by [LAME](https://lame.sourceforge.io) (LGPL) via [`@breezystack/lamejs`](https://github.com/breezystack/lamejs).
- Typography support for Kannada script (`Noto Sans Kannada`) alongside `Open Sans`, `JetBrains Mono`, and `VT323`.
- Thanks to everyone who tests, reports issues, and contributes improvements to **ಧ್ವನಿ Studio (Dhwani Studio)**.
