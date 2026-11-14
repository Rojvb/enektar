# Énektár — specification

Web app for a worship team (guitarist + singers) to store worship songs (PDFs and chord sheets), filter/search them, and build ordered rehearsal setlists. Free hosting, reachable by anyone with the link. **All UI text is Hungarian.**

## Goals (MVP)
1. Song library: list grouped by tempo (**Gyors** / **Lassú**), filter by tags (seasonal etc.), accent-insensitive search over title + lyrics.
2. Each song can have: a lyrics PDF (singers), a chords PDF (guitarist), and/or a ChordPro chord sheet typed in the app (show/hide chords, transpose).
2b. **Key change (transpose)**: on a song with a ChordPro sheet, −/+ buttons shift the key by semitones; all chords and the displayed key update ("C → D", "+2"). Setlist items store their own semitone offset, so a song can be set to a different key for a given service and play-through shows it in that key. Editors can also "Alap hangnem mentése" to make the shifted key the song's stored key (rewrites the ChordPro chords). PDFs cannot be transposed — they are images of text; for that the song needs a ChordPro sheet.
2c. **PDF → chords import**: when a chords PDF (chords printed above lyric lines) is uploaded, the form offers "Akkordok átvétele a PDF-ből": text is extracted with x-positions and converted to ChordPro (best effort, editable in the textarea before saving). This avoids retyping every song by hand.
3. View mode per device: **Énekes** (singer) / **Gitáros** (guitarist). Stored in localStorage. Decides which PDF is primary and whether chords show by default.
4. Named setlists ("Vasárnap 11.16.", "Karácsonyi est"): pick songs (multi-select), reorder, remove, step through in order.
5. Viewing is open to everyone with the link; adding/editing/deleting requires the shared team password.
6. Free hosting: GitHub Pages (frontend) + Supabase free tier (Postgres + Storage + Auth).

## Non-goals (MVP)
Individual user accounts, offline/PWA, OCR of scanned PDFs, in-app PDF annotation, audio upload (only links), multiple teams.

## Stack
- Vite (latest stable) + React 19 + TypeScript (strict)
- react-router 7 with **HashRouter** (GitHub Pages has no SPA fallback)
- @supabase/supabase-js 2
- pdfjs-dist (text extraction at upload time only; PDFs are viewed by opening the file URL in a new tab — native viewer works best on phones)
- @dnd-kit/core + @dnd-kit/sortable (setlist reorder, touch-friendly)
- Vitest + @testing-library/react; ESLint (flat config)
- Plain CSS with design tokens in `src/styles/tokens.css` (no UI framework)

## Architecture
```
src/
  main.tsx, App.tsx          router + providers + app shell (header, nav)
  styles/                    tokens.css (colors/spacing/type, light+dark), global.css
  lib/
    backend/types.ts         Backend interface + domain types (below)
    backend/supabase.ts      Supabase implementation
    backend/demo.ts          In-browser demo implementation (localStorage + IndexedDB for files)
    backend/index.ts         picks supabase if VITE_SUPABASE_URL set, else demo
    search.ts                normalize() (lowercase, strip Hungarian accents), matchSong()
    chordpro/                parse, render model, transpose, toPlainText
    pdfText.ts               extractPdfText(file: File): Promise<string>
    viewMode.ts              useViewMode() hook ('enekes' | 'gitaros', localStorage)
  auth/                      AuthProvider (isEditor, login(password), logout)
  features/songs/            SongListPage, SongDetailPage, SongFormPage, components
  features/setlists/         SetlistsPage, SetlistDetailPage, SongPicker, PlayThrough
  components/                shared UI: Button, Chip, SearchInput, Modal, Empty state
supabase/migrations/         SQL schema + RLS + storage policies
.github/workflows/           deploy.yml (Pages), keepalive.yml (cron ping)
```
Pages consume only the `Backend` interface — never import supabase directly. This lets the app run fully in **demo mode** without any account (used for local dev, review, and so the team can try it before setup).

## Data model
```ts
type Tempo = 'gyors' | 'lassu';
interface Song {
  id: string; title: string; tempo: Tempo;
  key: string | null;            // hangnem, e.g. "G", "Esz"
  notes: string | null;          // megjegyzés
  link: string | null;           // YouTube / recording URL
  lyricsPdfPath: string | null;  // storage path
  chordsPdfPath: string | null;
  chordpro: string | null;       // ChordPro text, e.g. "[G]Csodás [D]kegyelem"
  searchText: string;            // normalized: extracted PDF text + chordpro plain text
  tags: Tag[];
  createdAt: string; updatedAt: string;
}
interface Tag { id: string; name: string }
interface SetlistItem { songId: string; transpose: number }   // semitones, -11..11
interface Setlist { id: string; name: string; date: string | null; createdAt: string; items: SetlistItem[] } // ordered
interface Backend {
  listSongs(): Promise<Song[]>; getSong(id): Promise<Song | null>;
  saveSong(input: SongInput, files: { lyricsPdf?: File | null; chordsPdf?: File | null }): Promise<Song>; // null = remove file
  deleteSong(id): Promise<void>;
  listTags(): Promise<Tag[]>; createTag(name): Promise<Tag>; deleteTag(id): Promise<void>;
  listSetlists(): Promise<Setlist[]>; getSetlist(id): Promise<Setlist | null>;
  saveSetlist(input: { id?: string; name: string; date: string | null }): Promise<Setlist>;
  setSetlistItems(id: string, items: SetlistItem[]): Promise<void>; deleteSetlist(id): Promise<void>;
  fileUrl(path: string): string;   // public URL
  signIn(password: string): Promise<void>; signOut(): Promise<void>; isEditor(): Promise<boolean>;
  onAuthChange(cb: (isEditor: boolean) => void): () => void;
}
```
SQL (Postgres): `songs`, `tags` (name unique, case-insensitive), `song_tags(song_id, tag_id)`, `setlists`, `setlist_items(setlist_id, song_id, position, transpose smallint default 0)` with cascade deletes. Storage bucket `pdfs` (public read). RLS: `select` for `anon` + `authenticated`; insert/update/delete only `authenticated`.

## Auth (shared password)
One Supabase Auth user (email in `VITE_EDITOR_EMAIL`, e.g. `csapat@enektar.app`, email confirmation off). Login dialog asks only for the password and calls `signInWithPassword({ email: VITE_EDITOR_EMAIL, password })`. Session persists in the browser. Demo mode password: `demo`.

## Search
Client-side: load all songs once (expected < 1000), filter by `normalize(query)` substring against `normalize(title)` and `searchText`. Results keep tempo grouping; title matches rank before lyric matches. Lyrics match shows a short snippet.

## Key user flows
1. **Browse**: Énekek tab → search box + filter chips (Mind · Gyors · Lassú · tags) → sections "Gyors (n)" / "Lassú (n)", alphabetical (Hungarian collation, `localeCompare('hu')`).
2. **Open song**: detail shows title, tempo, key, tags, notes, link; buttons "Szöveg (PDF)" and "Akkordok (PDF)" — the one matching the view mode is primary. ChordPro sheet rendered inline: Gitáros → chords on, transpose −/+ visible; Énekes → chords off (toggle available).
3. **Add to setlist**: header holds the *active setlist* selector. Each song row has a "+" button that adds to the active setlist (toggles to a check when already in it). Setlist detail also has "Énekek hozzáadása" → picker sheet with search + checkboxes, "Hozzáadás (n)".
4. **Setlist**: name, date, numbered songs with key (the shifted key if the item has an offset, e.g. "D (C+2)") + tempo, per-item −/+ key control, drag handle reorder, remove; "Végigjátszás" opens songs in order with Előző / Következő.
5. **Edit** (editor only): "Új ének" form: title*, tempo* (segmented), key, tags (chips + create new), lyrics PDF, chords PDF, ChordPro textarea with live preview, notes, link. On save, PDFs' text is extracted (pdfjs) and merged into `searchText`.
6. **Login**: "Szerkesztés" button in header → password dialog. Logged-in state shows "Kilépés".

## Design decisions
- Mobile-first, max content width 760px, works well on desktop. Touch targets ≥ 44px.
- Calm, warm neutral palette; one accent color; light + dark via `prefers-color-scheme`.
- Bottom tab bar on mobile (Énekek · Próbalisták), top nav on ≥ 768px.
- Tempo shown as a small badge (Gyors = warm/amber, Lassú = cool/blue); tags as neutral chips.
- ChordPro rendering: chord line above lyric syllable, monospace-free (inline-block chord over text), chords in accent color, bold.

## Hosting
- GitHub Actions builds with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_EDITOR_EMAIL` (repo variables) and deploys to Pages. Vite `base` = `./`.
- `keepalive.yml`: cron every 3 days, `curl` the REST endpoint so the free Supabase project is not paused for inactivity.
- `docs/SETUP.md`: Hungarian step-by-step guide for the user (create accounts, run SQL, create the editor user, set variables, enable Pages).

## Definition of done (MVP)
All flows above work in demo mode and against Supabase; `npm run build`, `npm run lint`, `npm test` pass; SETUP.md lets a non-developer deploy; layout verified at 375px and desktop width in light and dark.
