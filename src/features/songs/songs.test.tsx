import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// The backend and view-mode modules read localStorage when imported, so each test
// imports a fresh App after setting up storage and the route.
async function renderApp(route: string, opts: { editor?: boolean; viewMode?: 'enekes' | 'gitaros' } = {}) {
  if (opts.editor) localStorage.setItem('enektar.demo.editor', '1');
  if (opts.viewMode) localStorage.setItem('enektar.viewMode', opts.viewMode);
  window.location.hash = `#${route}`;
  vi.resetModules();
  const { default: App } = await import('../../App');
  const user = userEvent.setup();
  const utils = render(<App />);
  return { user, ...utils };
}

beforeEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});

const section = (name: string) => screen.getByRole('region', { name });
const rowTitles = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('.song-row__title')).map((n) => n.textContent);

describe('SongListPage', () => {
  test('groups seed songs into Gyors and Lassú sections', async () => {
    await renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Gyors (4)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lassú (4)' })).toBeInTheDocument();
    expect(rowTitles(section('Gyors'))).toEqual(['Áldjuk őt együtt', 'Feltámadt az Úr', 'Örvendj, föld!', 'Új reggel']);
    expect(rowTitles(section('Lassú'))).toContain('Te vagy a fény');
    expect(screen.getByRole('link', { name: /Te vagy a fény/ })).toHaveAttribute('href', '#/enek/demo-song-1');
  });

  test('search is accent-insensitive and can be cleared', async () => {
    const { user } = await renderApp('/');
    await screen.findByRole('heading', { name: 'Gyors (4)' });
    await user.type(screen.getByRole('searchbox', { name: 'Keresés' }), 'aldjuk ot');
    expect(screen.getByRole('heading', { name: 'Gyors (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Lassú/ })).toBeNull();
    expect(rowTitles(section('Gyors'))).toEqual(['Áldjuk őt együtt']);

    await user.click(screen.getByRole('button', { name: 'Keresés törlése' }));
    expect(screen.getByRole('heading', { name: 'Gyors (4)' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Keresés' }), 'xyzxyz');
    expect(screen.getByText('Nincs találat erre: „xyzxyz”')).toBeInTheDocument();
  });

  test('search matches song text and shows a snippet', async () => {
    const { user } = await renderApp('/');
    await screen.findByRole('heading', { name: 'Gyors (4)' });
    await user.type(screen.getByRole('searchbox', { name: 'Keresés' }), 'jaszolban');
    const rows = rowTitles(document.body);
    expect(rows).toEqual(['Örvendj, föld!']);
    expect(document.querySelector('.song-row__snippet')?.textContent).toMatch(/jaszolban/);
  });

  test('tempo chip and tag chips filter the list', async () => {
    const { user } = await renderApp('/');
    await screen.findByRole('heading', { name: 'Gyors (4)' });
    const chips = screen.getByRole('group', { name: 'Szűrés' });

    await user.click(within(chips).getByRole('button', { name: 'Lassú' }));
    expect(screen.queryByRole('heading', { name: /^Gyors/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Lassú (4)' })).toBeInTheDocument();

    await user.click(within(chips).getByRole('button', { name: 'Mind' }));
    await user.click(within(chips).getByRole('button', { name: 'Karácsony' }));
    expect(rowTitles(document.body).sort()).toEqual(['Betlehem csillaga', 'Örvendj, föld!'].sort());

    // Tags are OR-ed.
    await user.click(within(chips).getByRole('button', { name: 'Húsvét' }));
    expect(rowTitles(document.body)).toHaveLength(4);
  });

  test('editor toggles a song in the active setlist', async () => {
    const { user } = await renderApp('/', { editor: true });
    await screen.findByRole('heading', { name: 'Gyors (4)' });
    expect(screen.queryByRole('button', { name: /^Hozzáadás:/ })).toBeNull();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Aktív próbalista' }), 'Vasárnapi alkalom');
    expect(localStorage.getItem('enektar.activeSetlist')).toBe('demo-setlist-1');

    // demo-song-6 (Áldjuk őt együtt) is in the seed setlist; demo-song-2 (Örvendj, föld!) is not.
    expect(screen.getAllByRole('button', { name: 'Eltávolítás: Vasárnapi alkalom' })).toHaveLength(4);
    const gyors = section('Gyors');
    const row = within(gyors).getByRole('link', { name: /Örvendj, föld!/ }).closest('li')!;
    await user.click(within(row).getByRole('button', { name: 'Hozzáadás: Vasárnapi alkalom' }));
    expect(await within(row).findByRole('button', { name: 'Eltávolítás: Vasárnapi alkalom' })).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('enektar.demo.v1')!);
    expect(stored.setlists[0].items.at(-1)).toEqual({ songId: 'demo-song-2', transpose: 0 });
  });
});

describe('SongDetailPage', () => {
  test('chords are hidden in Énekes mode', async () => {
    await renderApp('/enek/demo-song-1', { viewMode: 'enekes' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Te vagy a fény' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Akkordok' })).toHaveAttribute('aria-checked', 'false');
    expect(document.querySelector('.cs-chord')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Hangnem' })).toBeNull();
    expect(screen.getByText('Hangnem: G')).toBeInTheDocument();
  });

  test('chords are visible in Gitáros mode and transpose updates the key', async () => {
    const { user } = await renderApp('/enek/demo-song-1', { viewMode: 'gitaros' });
    await screen.findByRole('heading', { level: 1, name: 'Te vagy a fény' });
    expect(screen.getByRole('switch', { name: 'Akkordok' })).toHaveAttribute('aria-checked', 'true');
    expect(document.querySelector('.cs-chord')?.textContent).toBe('G');
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    expect(screen.getByText('Hangnem: G → A')).toBeInTheDocument();
    expect(document.querySelector('.cs-chord')?.textContent).toBe('A');
    // Viewers get no "Alap hangnem mentése".
    expect(screen.queryByRole('button', { name: 'Alap hangnem mentése' })).toBeNull();
  });

  test('editor saves the shifted key as the base key', async () => {
    const { user } = await renderApp('/enek/demo-song-1', { viewMode: 'gitaros', editor: true });
    await screen.findByRole('heading', { level: 1, name: 'Te vagy a fény' });
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    await user.click(screen.getByRole('button', { name: 'Alap hangnem mentése' }));
    expect(
      screen.getByText('Az akkordok átíródnak G-ről A-ra, és ez lesz az ének alap hangneme.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByText('Hangnem: A')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('enektar.demo.v1')!);
    const song = stored.songs.find((s: { id: string }) => s.id === 'demo-song-1');
    expect(song.key).toBe('A');
    expect(song.chordpro.startsWith('{comment: 1. versszak}\n[A]Te vagy a [E]fény')).toBe(true);
  });

  test('unknown song shows not found', async () => {
    await renderApp('/enek/nincs-ilyen');
    expect(await screen.findByText('Az ének nem található')).toBeInTheDocument();
  });
});

describe('SongFormPage', () => {
  test('viewers are asked to log in', async () => {
    await renderApp('/enek/uj');
    expect(await screen.findByText('A szerkesztéshez lépj be.')).toBeInTheDocument();
  });

  test('shows validation errors for missing title and tempo', async () => {
    const { user } = await renderApp('/enek/uj', { editor: true });
    await user.click(await screen.findByRole('button', { name: 'Mentés' }));
    expect(screen.getByText('Add meg az ének címét.')).toBeInTheDocument();
    expect(screen.getByText('Válaszd ki a tempót.')).toBeInTheDocument();
    expect(screen.getByLabelText('Cím*')).toHaveAttribute('aria-invalid', 'true');

    await user.type(screen.getByLabelText('Cím*'), 'Valami');
    await user.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(screen.queryByText('Add meg az ének címét.')).toBeNull();
    expect(screen.getByText('Válaszd ki a tempót.')).toBeInTheDocument();
  });

  test('logging in and creating a song adds it to the list', async () => {
    const { user } = await renderApp('/enek/uj');
    await user.click(await screen.findByRole('button', { name: 'Belépés' }));
    await user.type(screen.getByLabelText('Jelszó'), 'demo');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Belépés' }));
    expect(await screen.findByRole('heading', { name: 'Új ének' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kilépés' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Cím*'), 'Próbaének');
    await user.click(screen.getByRole('radio', { name: 'Lassú' }));
    await user.type(screen.getByLabelText('Hangnem'), 'C');
    await user.click(screen.getByRole('button', { name: 'Úrvacsora' }));
    await user.type(screen.getByLabelText('Új címke'), 'Pünkösd');
    await user.click(screen.getByRole('button', { name: 'Hozzáadás' }));
    expect(await screen.findByRole('button', { name: 'Pünkösd', pressed: true })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Akkordok (ChordPro)'), '[[C]Szép [[G]napot');
    expect(document.querySelector('.chordpro-preview .cs-chord')?.textContent).toBe('C');
    await user.click(screen.getByRole('button', { name: 'Mentés' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Próbaének' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '← Énekek' }));
    expect(await screen.findByRole('heading', { name: 'Lassú (5)' })).toBeInTheDocument();
    const row = screen.getByRole('link', { name: /Próbaének/ });
    expect(row).toHaveTextContent('C · Pünkösd · Úrvacsora');

    // Searchable by its text.
    await user.type(screen.getByRole('searchbox', { name: 'Keresés' }), 'szep napot');
    expect(rowTitles(document.body)).toEqual(['Próbaének']);
  });
});
