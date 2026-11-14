# Énektár

Vite + React 19 + TypeScript SPA, Supabase backend (or in-browser demo backend), deployed to GitHub Pages.

## Commands
- `npm run dev` — dev server (demo mode if `VITE_SUPABASE_URL` unset)
- `npm run build` — typecheck + production build
- `npm run lint`
- `npm test` — vitest run

## Conventions
- All user-visible text is Hungarian. Code, identifiers, comments in English.
- Pages/components use only the `Backend` interface from `src/lib/backend`; never import `@supabase/supabase-js` outside `src/lib/backend/supabase.ts`.
- HashRouter only (GitHub Pages has no SPA fallback); Vite `base: './'`.
- Colors/spacing only via CSS variables from `src/styles/tokens.css`; must work in light and dark.
- Search compares through `normalize()` in `src/lib/search.ts` (accent-insensitive).
- Sorting titles: `localeCompare(b, 'hu')`.
- When adding or moving files, update `filemap.md`.

## Docs
- `docs/SPEC.md` — product spec, data model, flows, design decisions
- `docs/PLAN.md` — task list and status
- `docs/SETUP.md` — deployment guide (Hungarian, for the team)
- `filemap.md` — where things live
