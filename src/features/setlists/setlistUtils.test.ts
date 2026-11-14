import type { Setlist } from '../../lib/backend';
import { formatSetlistDate, itemKeyLabel, moveItem, setlistSummary, sortSetlists } from './setlistUtils';

describe('moveItem', () => {
  test('moves forward and backward without mutating', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(items, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });

  test('same or out-of-range indexes return a copy', () => {
    const items = ['a', 'b'];
    const same = moveItem(items, 1, 1);
    expect(same).toEqual(items);
    expect(same).not.toBe(items);
    expect(moveItem(items, -1, 0)).toEqual(items);
    expect(moveItem(items, 0, 5)).toEqual(items);
  });
});

describe('formatting', () => {
  test('Hungarian long date and summary', () => {
    expect(formatSetlistDate('2026-11-16')).toBe('2026. november 16.');
    expect(formatSetlistDate(null)).toBeNull();
    expect(setlistSummary('2026-11-16', 5)).toBe('2026. november 16. · 5 ének');
    expect(setlistSummary(null, 0)).toBe('0 ének');
  });

  test('item key label', () => {
    expect(itemKeyLabel('C', 0)).toBe('C');
    expect(itemKeyLabel('C', 2)).toBe('D (eredetileg C)');
    expect(itemKeyLabel(null, 2)).toBe('+2');
    expect(itemKeyLabel('', -1)).toBe('−1');
    expect(itemKeyLabel(null, 0)).toBe('');
  });
});

test('sortSetlists: date desc, undated last, then createdAt desc', () => {
  const sl = (id: string, date: string | null, createdAt: string): Setlist => ({ id, name: id, date, createdAt, items: [] });
  const sorted = sortSetlists([
    sl('a', null, '2026-01-01'),
    sl('b', '2026-11-01', '2026-01-01'),
    sl('c', null, '2026-02-01'),
    sl('d', '2026-12-01', '2026-01-01'),
    sl('e', '2026-11-01', '2026-03-01'),
  ]);
  expect(sorted.map((s) => s.id)).toEqual(['d', 'e', 'b', 'c', 'a']);
});
