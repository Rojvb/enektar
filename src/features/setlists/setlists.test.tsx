import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { render, screen, waitFor, within } from '@testing-library/react';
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
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

const stored = () => JSON.parse(localStorage.getItem('enektar.demo.v1')!);
const storedItems = (id = 'demo-setlist-1') =>
  stored().setlists.find((s: { id: string }) => s.id === id).items as { songId: string; transpose: number }[];
const itemRows = () => Array.from(document.querySelectorAll<HTMLElement>('.setlist-item'));
const itemTitles = () => itemRows().map((r) => r.querySelector('.setlist-item__title')?.textContent);
const rowFor = (title: string) => itemRows().find((r) => r.textContent?.includes(title))!;

describe('SetlistsPage', () => {
  test('lists the seed setlist with date and count', async () => {
    await renderApp('/listak');
    expect(await screen.findByRole('heading', { level: 1, name: 'Próbalisták' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Vasárnapi alkalom/ });
    expect(link).toHaveAttribute('href', '#/listak/demo-setlist-1');
    expect(link).toHaveTextContent('2026. november 22. · 4 ének');
    expect(screen.queryByRole('button', { name: 'Új próbalista' })).toBeNull();
  });

  test('editor logs in and creates a setlist, which becomes active', async () => {
    const { user } = await renderApp('/listak');
    await screen.findByRole('link', { name: /Vasárnapi alkalom/ });
    await user.click(screen.getByRole('button', { name: 'Szerkesztés' }));
    await user.type(screen.getByLabelText('Jelszó'), 'demo');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Belépés' }));

    await user.click(await screen.findByRole('button', { name: 'Új próbalista' }));
    const dialog = screen.getByRole('dialog', { name: 'Új próbalista' });
    await user.click(within(dialog).getByRole('button', { name: 'Létrehozás' }));
    expect(within(dialog).getByText('Add meg a lista nevét.')).toBeInTheDocument();
    expect(within(dialog).getByPlaceholderText('Vasárnapi alkalom')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Név*'), 'Ifjúsági est');
    await user.type(within(dialog).getByLabelText('Dátum'), '2026-12-05');
    await user.click(within(dialog).getByRole('button', { name: 'Létrehozás' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Ifjúsági est' })).toBeInTheDocument();
    expect(screen.getByText('2026. december 5.')).toBeInTheDocument();
    expect(screen.getByText('Aktív lista')).toBeInTheDocument();
    expect(screen.getByText('A lista még üres')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Végigjátszás' })).toBeNull();
    const created = stored().setlists.find((s: { name: string }) => s.name === 'Ifjúsági est');
    expect(created.date).toBe('2026-12-05');
    expect(localStorage.getItem('enektar.activeSetlist')).toBe(created.id);

    await user.click(screen.getByRole('link', { name: '← Próbalisták' }));
    const row = await screen.findByRole('link', { name: /Ifjúsági est/ });
    expect(row).toHaveTextContent('Aktív');
    expect(row).toHaveTextContent('2026. december 5. · 0 ének');
    // Newest date first.
    const names = Array.from(document.querySelectorAll('.setlist-row__link')).map((a) => a.getAttribute('href'));
    expect(names[0]).toBe(`#/listak/${created.id}`);
  });
});

describe('SetlistDetailPage', () => {
  test('shows numbered items with shifted key and tempo', async () => {
    await renderApp('/listak/demo-setlist-1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' })).toBeInTheDocument();
    expect(itemTitles()).toEqual(['Áldjuk őt együtt', 'Te vagy a fény', 'Csendben várok rád', 'Kenyér és bor']);
    expect(rowFor('Te vagy a fény')).toHaveTextContent('2.Te vagy a fényA (eredetileg G) · Lassú');
    expect(within(rowFor('Te vagy a fény')).getByRole('link', { name: 'Te vagy a fény' })).toHaveAttribute(
      'href',
      '#/enek/demo-song-1',
    );
  });

  test('viewer sees no edit controls', async () => {
    await renderApp('/listak/demo-setlist-1');
    await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' });
    expect(screen.getByRole('link', { name: 'Végigjátszás' })).toBeInTheDocument();
    for (const name of ['Átnevezés', 'Törlés', 'Énekek hozzáadása', 'Legyen aktív', 'Hangnem fel', 'Hangnem le', 'Eltávolítás']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: /^Áthelyezés/ })).toBeNull();
  });

  test('editor changes an item key and the label updates', async () => {
    const { user } = await renderApp('/listak/demo-setlist-1', { editor: true });
    await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' });
    const row = rowFor('Csendben várok rád');
    expect(row).toHaveTextContent('C · Lassú');
    await user.click(within(row).getByRole('button', { name: 'Hangnem fel' }));
    await user.click(within(row).getByRole('button', { name: 'Hangnem fel' }));
    await waitFor(() => expect(rowFor('Csendben várok rád')).toHaveTextContent('D (eredetileg C) · Lassú'));
    expect(storedItems()[2]).toEqual({ songId: 'demo-song-5', transpose: 2 });

    await user.click(within(rowFor('Te vagy a fény')).getByRole('button', { name: 'Hangnem le' }));
    await waitFor(() => expect(rowFor('Te vagy a fény')).not.toHaveTextContent('A (eredetileg G)'));
    expect(rowFor('Te vagy a fény')).toHaveTextContent(/\S+ \(eredetileg G\) · Lassú/);
    expect(storedItems()[1]).toEqual({ songId: 'demo-song-1', transpose: 1 });
  });

  test('editor removes an item', async () => {
    const { user } = await renderApp('/listak/demo-setlist-1', { editor: true });
    await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' });
    await user.click(within(rowFor('Áldjuk őt együtt')).getByRole('button', { name: 'Eltávolítás' }));
    await waitFor(() => expect(itemTitles()).toEqual(['Te vagy a fény', 'Csendben várok rád', 'Kenyér és bor']));
    expect(storedItems().map((i) => i.songId)).toEqual(['demo-song-1', 'demo-song-5', 'demo-song-3']);
  });

  test('picker adds selected songs in tick order', async () => {
    const { user } = await renderApp('/listak/demo-setlist-1', { editor: true });
    await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' });
    await user.click(screen.getByRole('button', { name: 'Énekek hozzáadása' }));
    const dialog = screen.getByRole('dialog', { name: 'Énekek hozzáadása' });
    const addBtn = within(dialog).getByRole('button', { name: 'Hozzáadás (0)' });
    expect(addBtn).toBeDisabled();

    // Already in the list: checked + disabled.
    const existing = within(dialog).getByRole('checkbox', { name: /Te vagy a fény/ });
    expect(existing).toBeChecked();
    expect(existing).toBeDisabled();
    expect(within(dialog).getByRole('checkbox', { name: /Te vagy a fény.*már a listán/ })).toBe(existing);

    // Tick Új reggel first, then Örvendj, föld! (found via accent-insensitive search).
    await user.click(within(dialog).getByText('Új reggel'));
    await user.type(within(dialog).getByRole('searchbox', { name: 'Keresés' }), 'orvendj');
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
    await user.click(within(dialog).getByRole('checkbox', { name: /Örvendj, föld!/ }));
    await user.clear(within(dialog).getByRole('searchbox', { name: 'Keresés' }));

    // Tempo filter.
    await user.click(within(dialog).getByRole('button', { name: 'Lassú' }));
    expect(within(dialog).queryByRole('checkbox', { name: /Új reggel/ })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Mind' }));

    await user.click(within(dialog).getByRole('button', { name: 'Hozzáadás (2)' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Énekek hozzáadása' })).toBeNull());
    expect(itemTitles().slice(-2)).toEqual(['Új reggel', 'Örvendj, föld!']);
    expect(storedItems().slice(-2)).toEqual([
      { songId: 'demo-song-8', transpose: 0 },
      { songId: 'demo-song-2', transpose: 0 },
    ]);
  });

  test('editor renames and deletes the setlist', async () => {
    localStorage.setItem('enektar.activeSetlist', 'demo-setlist-1');
    const { user } = await renderApp('/listak/demo-setlist-1', { editor: true });
    await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' });
    expect(screen.getByText('Aktív lista')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Átnevezés' }));
    const dialog = screen.getByRole('dialog', { name: 'Átnevezés' });
    const name = within(dialog).getByLabelText('Név*');
    await user.clear(name);
    await user.type(name, 'Karácsonyi próba');
    await user.click(within(dialog).getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Karácsonyi próba' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Törlés' }));
    expect(screen.getByText('A próbalista törlődik, az énekek megmaradnak.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog', { name: 'Próbalista törlése' })).getByRole('button', { name: 'Törlés' }));
    expect(await screen.findByText('Még nincs próbalista')).toBeInTheDocument();
    expect(localStorage.getItem('enektar.activeSetlist')).toBeNull();
    expect(stored().songs).toHaveLength(8);
  });
});

describe('PlayThroughPage', () => {
  test('Next/Prev navigate and show the position', async () => {
    const { user } = await renderApp('/listak/demo-setlist-1/vegig', { viewMode: 'gitaros' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Áldjuk őt együtt' })).toBeInTheDocument();
    expect(screen.getByText('1 / 4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Előző' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Következő' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Te vagy a fény' })).toBeInTheDocument();
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    // Transpose initialised from the item (+2: G → A).
    expect(screen.getByText('Hangnem: G → A')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/listak/demo-setlist-1/vegig?i=1');

    await user.click(screen.getByRole('button', { name: 'Előző' }));
    expect(await screen.findByText('1 / 4')).toBeInTheDocument();

    // Keyboard navigation.
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(await screen.findByText('4 / 4')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Kenyér és bor' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(await screen.findByText('3 / 4')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');

    await user.click(await screen.findByRole('button', { name: 'Vége' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Vasárnapi alkalom' })).toBeInTheDocument();
  });

  test('editor saves a changed key to the list item', async () => {
    const { user } = await renderApp('/listak/demo-setlist-1/vegig?i=1', { viewMode: 'gitaros', editor: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Te vagy a fény' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mentés a listába' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    await user.click(screen.getByRole('button', { name: 'Mentés a listába' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mentés a listába' })).toBeNull());
    expect(storedItems()[1]).toEqual({ songId: 'demo-song-1', transpose: 3 });
  });
});
