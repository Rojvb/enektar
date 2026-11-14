# Énektár — plan

Status legend: [ ] todo · [x] accepted. Each task references `docs/SPEC.md`.

## 1. Scaffold — Light — deps: none — [x]
Vite + React 19 + TS strict project in repo root. Install: react-router, @supabase/supabase-js, pdfjs-dist, @dnd-kit/core, @dnd-kit/sortable, vitest, @testing-library/react, jsdom, eslint (flat). Scripts: `dev`, `build`, `preview`, `lint`, `test` (vitest run). `vite.config.ts` with `base: './'`. `.env.example` with the three `VITE_*` vars. Create the folder skeleton from SPEC "Architecture" with placeholder exports, `src/styles/tokens.css` + `global.css` (tokens per SPEC design decisions), HashRouter with routes `/` (songs), `/enek/:id`, `/enek/uj`, `/enek/:id/szerkesztes`, `/listak`, `/listak/:id`, `/listak/:id/vegig` rendering placeholder pages, and the app shell (header + nav). Update `filemap.md`.
**Verify**: build, lint, test (one smoke test) pass; dev server shows the shell.

## 2. Backend layer + auth — Careful — deps: 1 — [x]
`src/lib/backend/types.ts` exactly as SPEC data model; `demo.ts` (localStorage for records, IndexedDB for PDF blobs, `fileUrl` via object URLs cached in memory, seeded with ~8 sample Hungarian-titled songs incl. ChordPro, tags "Karácsony", "Húsvét", "Úrvacsora", one setlist; password `demo`); `supabase.ts` implementing the same interface; `index.ts` selector. `src/auth/AuthProvider` + `useAuth()`. `supabase/migrations/001_init.sql` (tables, indexes, RLS, storage bucket `pdfs` + policies). `src/lib/search.ts` with tests.
**Verify**: unit tests for demo backend CRUD + setlist ordering + search normalize (á→a, ő→o, ű→u…); tsc clean.

## 3. ChordPro + transpose — Careful — deps: 1 — [x]
`src/lib/chordpro/`: parse ChordPro (`[Chord]` inline, `{title:}`, `{comment:}`/`{c:}`, `{soc}/{eoc}` chorus, blank-line stanzas) into a line/segment model; `transpose(chord, semitones, preferFlats)` handling sharps/flats, minor/7/sus/add, slash chords, Hungarian `H`/`B` NOT used (use international B/Bb); `toPlainText()`. `transposeKey(key, n)` for the displayed key (accepts Hungarian spellings Esz/Asz/Cisz… and international), `transposeSource(chordpro, n)` to rewrite a sheet. React component `ChordSheet` (props: source, showChords, transpose) rendering chord above lyric segment, and `KeyControl` (−/+ with "C → D (+2)" label, reset).
**Verify**: thorough unit tests for parser and transpose (incl. wrap-around, flats vs sharps by target key, slash chords).

## 3b. PDF text + chord import — Careful — deps: 1, 3 — [x]
`src/lib/pdfText.ts`: pdfjs worker configured for Vite; `extractPdfText(file)` (plain text for search) and `extractPdfLines(file)` (lines with items and x-positions, grouped by y). `src/lib/chordpro/fromChordsOverLyrics.ts`: detect chord-only lines (all tokens look like chords), merge each with the following lyric line by x-position into ChordPro `[X]` inline chords; keep section headers (Vers, Refrén, Bridge, 1., R:) as `{comment:}`; unmatched lines pass through. Also accept plain-text chords-over-lyrics (monospace columns) for pasted text.
**Verify**: unit tests with synthetic line/position fixtures and a plain-text sample; a real generated PDF fixture if feasible.

## 4. Songs UI — Medium — deps: 2, 3, 3b — [x]
SongListPage (search, filter chips, tempo sections, row with key/tags, "+" to active setlist), SongDetailPage (per SPEC flow 2, view-mode aware), SongFormPage (flow 5, uploads, tag create, ChordPro live preview, extract PDF text into searchText), view-mode toggle + active-setlist selector + login dialog in header. Follow the approved mockup.
**Verify**: component tests for list filtering/grouping; manual check in demo mode at 375px and desktop.

## 5. Setlists UI — Medium — deps: 4 — [x]
SetlistsPage (list, create with name+date), SetlistDetailPage (per-item key −/+ stored as `transpose`, reorder with dnd-kit, remove, rename, delete, picker sheet with search + checkboxes), PlayThrough (Előző/Következő, position "3 / 7", uses SongDetail content). Editor-only actions hidden for viewers.
**Verify**: tests for picker selection + reorder persistence (demo backend); manual check.

## 6. Deploy + setup guide — Light — deps: 1 — [x]
`.github/workflows/deploy.yml` (Pages, Node LTS, env from repo variables), `keepalive.yml`, `docs/SETUP.md` in Hungarian, short `README.md`.
**Verify**: workflow YAML valid (actionlint if available), build with env vars set succeeds.

## 7. Final QA — orchestrator — [x] (demo mode, 375px dark + desktop light)
Full flow in demo mode in the browser pane, mobile + desktop, light + dark.
