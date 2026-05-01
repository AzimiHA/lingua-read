# LinguaRead

A desktop app for reading PDFs and learning languages through on-demand text-to-speech. Import a document, switch to the **Text** view to get a clean OCR'd version of the page, select any passage, and hear it read aloud — with each word highlighted as it's spoken.

Built with Electron + React + TypeScript. Windows-first, no Electron experience required to run.

---

## Screenshots

> _Coming SoonTM_

---

## Features

### Reading

- Import **PDF** and **EPUB** files or add web articles by URL
- PDF viewer with page navigation and reading position persistence
- **Split view** — see the original PDF and extracted text side by side
- **Text view** — clean OCR'd text you can select, edit, and read from

### Text-to-Speech

- Select any text → click **▶ Speak**
- Supports **OpenAI**, **Google Cloud TTS**, **Azure Cognitive Services**, and **Gemini**
- Configurable voice, speed, and pitch
- **Audio cache** — the same sentence is synthesised once and replayed instantly
- **Audio slicing** — subsets of cached audio are served without a new API call
- Pause / resume / stop controls with a progress bar and countdown timer
- Force re-synthesise any cached result with the **↺** button

### Word Highlighting

- Words highlight one by one in the text panel as the audio plays
- Native timing from **Azure** (`WordBoundary` events) and **Google Cloud TTS** (SSML marks)
- **Whisper alignment** (optional) — runs OpenAI Whisper on the generated audio to add word timestamps to _any_ TTS engine including Gemini; toggle in Settings

### OCR

- Four engines: **Tesseract** (local, free), **OpenAI GPT-4o Vision**, **Google Cloud Vision**, **Azure Computer Vision**
- Results cached per page

---

## Tech Stack

| Layer          | Library                                                                           |
| -------------- | --------------------------------------------------------------------------------- |
| Desktop shell  | Electron 41                                                                       |
| Build system   | vite-electron-builder                                                             |
| UI             | React 19 + TypeScript + React Router 7                                            |
| State          | Zustand                                                                           |
| PDF rendering  | react-pdf (PDF.js)                                                                |
| EPUB rendering | epub.js                                                                           |
| Database       | better-sqlite3 (SQLite)                                                           |
| TTS            | OpenAI / Google Cloud TTS / Azure Speech SDK / Gemini API                         |
| OCR            | Tesseract.js / OpenAI GPT-4o Vision / Google Cloud Vision / Azure Computer Vision |
| Alignment      | OpenAI Whisper API                                                                |

---

## Getting Started

### Prerequisites

- **Node.js** 18 or later
- **npm** 9 or later

### Install and run

```sh
git clone https://github.com/AzimiHA/lingua-read.git
cd lingua-read
npm install
npm run start
```

The app opens in a development window with hot-reload. The first launch creates the SQLite database and config directory automatically inside the OS user-data folder.

### Build a distributable

```sh
npm run build    # compile renderer + main
npm run compile  # package into an installer (electron-builder)
```

---

## API Keys

Keys are entered inside the app at **Settings → API Keys**. You only need keys for the engines you actually want to use — everything else can be left blank.

| Key                 | Used for                                              | Where to get it                                                                                                                                                                           |
| ------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OpenAI**          | TTS (OpenAI voices), Whisper alignment, GPT-4o OCR    | [platform.openai.com/api-keys](https://platform.openai.com/api-keys)                                                                                                                      |
| **Google / Gemini** | Gemini TTS, Google Cloud TTS, Google Cloud Vision OCR | [console.cloud.google.com](https://console.cloud.google.com) → APIs & Services → Credentials → Create API Key. Enable: **Cloud Text-to-Speech API**, **Cloud Vision API**, **Gemini API** |
| **Azure**           | Azure TTS, Azure Computer Vision OCR                  | [portal.azure.com](https://portal.azure.com) → Create a **Speech** resource and a **Computer Vision** resource in the same region                                                         |

Keys are stored in plain text in the OS user-data directory:

- **Windows:** `%APPDATA%\lingua-read\config\keys.json`

---

## TTS Engine Notes

### Google Cloud TTS — voice models

Newer Google voices (Chirp, Studio, and named voices like **Sulafat**) require a model to be specified. Set this in **Settings → TTS Engine → Google model**:

| Setting    | Voice families                                                 |
| ---------- | -------------------------------------------------------------- |
| _(none)_   | Standard, WaveNet, Neural2 — support word highlighting         |
| `chirp-hd` | Named voices (Sulafat, Aoede, Kore, …) — no native word timing |
| `chirp`    | Older Chirp                                                    |
| `studio`   | Studio voices                                                  |

### Gemini TTS

Uses the same Google API key. Supports all named voices. Does not return word timing natively — enable **Whisper alignment** in Settings to add highlighting.

---

## Word Highlighting

Word-by-word highlighting works in the **Text** and **Split** PDF views.

| Engine                                          | Highlighting                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Azure                                           | Always available (native `WordBoundary` events)                                                   |
| Google Cloud TTS (Standard / WaveNet / Neural2) | Always available (SSML marks)                                                                     |
| OpenAI TTS                                      | Not available natively                                                                            |
| Gemini TTS                                      | Not available natively                                                                            |
| Any engine + **Whisper alignment ON**           | Available — Whisper analyses the generated audio (~2 s extra per new sentence, cached after that) |

---

## Project Structure

```
packages/
  main/        Electron main process — IPC handlers, SQLite, TTS, OCR, settings
  preload/     Context bridge — exposes window.electronAPI to the renderer
  renderer/    React app — library screen, PDF/EPUB reader, settings UI
```

---

## Roadmap

- [ ] Android companion app
- [ ] Sentence-level TTS (read whole paragraphs automatically)
- [ ] Flashcard export from selected words
- [ ] Offline Whisper (whisper.cpp) for alignment without an API key
