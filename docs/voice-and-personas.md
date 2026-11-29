# Voice, narration and personas

Two opt-in add-ons, never installed by default. Back to the [README](../README.md).

### Narration: Claude's replies read aloud (`narrate`)

A Stop hook keeps each reply, and pressing Play reads it aloud with [Piper](https://github.com/OHF-Voice/piper1-gpl), an offline neural text-to-speech engine, on your machine (like the play button on claude.ai). Switch the mode to `auto` and every reply is spoken as it arrives. No cloud service, no tokens. Code, tables and links are not read; they are announced ("Code and tables are on screen"). A reply is spoken once on its own, and long replies are read in full, in sentence-sized pieces, up to a time limit. Replies from parallel sessions queue and play in order instead of cutting each other off. Playback uses your current default output device, so headphones and Bluetooth are followed.

**Install it** by telling your agent *"set up text to speech for Claude's replies"*, or run the steps yourself (paths are `<skill-root>/narrate/` in a project, `skills/addons/narrate.*` in this repo):

| Step | Command |
|---|---|
| 1. Voices and Piper (about 125 MB download, asks first) | `node setup.js --voices` |
| 2. Add the Stop hook to `~/.claude/settings.json` | shown in [narrate.md](../skills/addons/narrate.md) |
| Optional: use your own Piper voice for a slot | `node setup.js --add-voice male\|female <file.onnx or URL>` |

**All settings** (the VS Code controls, or `node speak.js --<setting>`; every change is saved and applies to the next reply):

| Setting | Values | Default | What it does |
|---|---|---|---|
| `mute` / `unmute` | none | on | silence or restore narration; mute also stops speech in progress |
| `stop` | none | none | cut off what is playing now and clear the queue |
| `play` / `replay` | none | none | read the latest reply (the play button); a reply is otherwise spoken exactly once |
| `mode` | `manual`, `auto` | manual | `manual`: like the play button on claude.ai, a reply is kept until you play it; `auto`: every reply is spoken as it arrives |
| `voice` | `male`, `female` | female | which voice (British by default: female is Jenny (Dioco), male is Northern English Male) |
| `volume` | 0 to 100 | 100 | loudness |
| `speed` | 0.5 to 2 | 1 | pace; pitch is unaffected |
| `pitch` | -12 to 12 | 0 | semitones up or down; pace is unaffected (Piper voices only) |
| `maxSeconds` | 30 to 1800 | 1110 | longest reading, in seconds of speech, converted to characters at your current speed and capped at 12000 characters (about 12 minutes at speed 1); past it the voice says "the rest is on screen" |
| `status` | none | none | shows mute state, engine, voice, volume, speed, pitch and the character limit |

**On-screen controls (VS Code):** `node extensions/narrate-buttons/install.js`, then reload the window. It adds one footer button that opens a popup tray with every control (volume, speed, pitch and reading time have inline -/+ buttons and the tray stays open while you adjust), plus an **AI Dev Kit** sidebar with the same controls. Set `narrateButtons.footer` to `tray+play` for a separate Play button next to the tray. The controls: narration (play, when to speak, mute, voice, volume, speed, pitch, reading time with +/- buttons), persona picker. A waiting reply turns the Play button yellow. Narration plays on the Play button by default (like claude.ai); switch it to speak every reply with *When to speak*. Every click runs the same scripts the slash commands use. `--remove` uninstalls.

**Spoken persona (no tokens, never touches the chat):** if a persona is chosen with the `personality` add-on, each reply is rewritten in that voice by a local model (Ollama, default `http://127.0.0.1:11434`) right before it is spoken. The chat text stays exactly as written. A rewrite is used only if it keeps every number, path and identifier and stays within 40% to 140% of the original size; otherwise that piece is spoken as written, and after two misses in a row the rest of the reply is. Settings in `~/.claude/narrate.json`: `personaModel`, `personaUrl`, `personaTimeout`. Rewrites are cached.

### Voices, files and platforms

| Item | Detail |
|---|---|
| Default voices | British: `en_GB-jenny_dioco-medium` (female, Jenny (Dioco), attribution required, commercial use permitted) and `en_GB-northern_english_male-medium` (male, CC-BY-SA 4.0), downloaded at install, never shipped in this repo. Installs that only have the older American voices (`en_US-ljspeech-medium`, `en_US-joe-medium`) keep using them until `setup.js --voices` is run |
| Your own voice | `--add-voice` registers any Piper `.onnx` file with its `.onnx.json`; a cloned or character voice can plug in through `"engine":"command"` (any program that reads text and writes a wav). Check the licence yourself and never commit a cloned voice or its audio. |
| Settings file | `~/.claude/narrate.json`: `engine`, `gender`, `volume`, `speed`, `pitch`, `maxSeconds`, `max` (fixed character limit), `voices`, `piper`, `command` |
| Other files | `~/.claude/voices/` (voices), `narrate.off` (mute switch), `narrate-last.json` (last reply) |
| Windows | tested, including headphones; falls back to the built-in Windows voice without Piper |
| macOS, Linux, Android (Termux) | player choice (`afplay`, `paplay`/`pw-play`/`aplay`, `termux-media-player`) is unit-tested only, not heard on a real device |

### Reply personas (`personality`)

Six original personas change how replies are worded for your skill level. They change wording only: facts, code, paths and verification never change. By default a persona changes only what is spoken and adds no tokens; in a project that opted in to the in-chat persona (`--project on`) it adds about 150 to 190 tokens per session. It does not make the model less accurate: on 20 questions with objective answer checks (JavaScript and Python behavior, SQL, git recovery, security, and multi-part explanations such as race conditions, CORS and N+1 queries), answers with a persona were as correct as with none on both Haiku and Sonnet, and every miss was a correct answer in plain words that a keyword check did not recognize. A shared rule makes completeness win over the word limits, so no step, fix or warning is dropped. Replies came out 2 to 36% shorter on Haiku (one run per question, Haiku and Sonnet, plus a 16-question repeat).

| Level | Language | Female | Male |
|---|---|---|---|
| `novice` (new to coding, junior) | plain words, terms explained once, reason before step, numbered steps, under 150 words | **Maya**, gentle guide | **Leo**, calm steady mentor |
| `mid` (working developer) | everyday dev terms unexplained, advanced ideas in one clause, reason and fix together, under 100 words | **Nora**, upbeat peer | **Jonas**, casual and dry-humored |
| `pro` (professional) | full jargon, result first, exact names, no preamble or recap, under 60 words | **Vera**, precise and neutral | **Victor**, blunt and minimal |

The install offers eight choices: the six personas, `none`, or `custom` (your own file or a starter to edit), and copies only the one you pick. Change it any time with `node inject.js --set female|male novice|mid|pro` or `node inject.js --off`; `--project on` opts one project in to the in-chat persona. A project can override your choice with `<project>/.claude/personality.json`. To replace a persona, put your own `<gender>-<level>.md` in `~/.claude/personas/`, or choose `custom` and edit `~/.claude/personas/custom.md`. Add the SessionStart hook shown in [personality.md](../skills/addons/personality.md) once.

Licences and credits for Piper and the voices: [CREDITS.md](../CREDITS.md).
