import { render, screen } from '@testing-library/react';
import { ChordSheet } from './ChordSheet';

const SRC = [
  '{title: Csodás kegyelem}',
  '{c: 1. versszak}',
  '[G]Csodás ke[D]gyelem, mily [Em]édes ez',
  'csak szöveg, akkord nélkül',
  '',
  '{soc: Refrén}',
  '[C]Halleluja [G]',
  '{ci: halkan}',
  '{eoc}',
  '',
  '[G] [D] [Em]',
].join('\n');

function chords(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.cs-chord'))
    .map((el) => el.textContent ?? '')
    .filter(Boolean);
}

describe('ChordSheet', () => {
  test('renders chords above segments, labels, chorus and comments', () => {
    const { container } = render(<ChordSheet source={SRC} showChords transpose={0} />);
    expect(chords(container)).toEqual(['G', 'D', 'Em', 'C', 'G', 'G', 'D', 'Em']);
    expect(screen.getByText('1. versszak')).toHaveClass('cs-label');
    expect(screen.getByText('Refrén')).toHaveClass('cs-label');
    expect(screen.getByText('Refrén').closest('section')).toHaveClass('cs-section--chorus');
    expect(screen.getByText('halkan')).toHaveClass('cs-comment');
    // The title is not rendered by the sheet (the page shows it).
    expect(screen.queryByText('Csodás kegyelem')).toBeNull();
    // Chord-less line is a plain line without a chord row.
    expect(screen.getByText('csak szöveg, akkord nélkül')).toHaveClass('cs-plain');
  });

  test('a word split by a chord stays in one non-wrapping word group', () => {
    const { container } = render(<ChordSheet source="[G]Csodás ke[D]gyelem" showChords transpose={0} />);
    const words = Array.from(container.querySelectorAll('.cs-word')).map((w) => w.textContent);
    expect(words).toEqual(['GCsodás ', 'keDgyelem']);
  });

  test('chord at line end with no text is rendered', () => {
    const { container } = render(<ChordSheet source="[C]Ámen [G]" showChords transpose={0} />);
    expect(chords(container)).toEqual(['C', 'G']);
  });

  test('transposes chords, spelling by base key', () => {
    const { container, rerender } = render(<ChordSheet source={SRC} showChords transpose={2} baseKey="G" />);
    expect(chords(container)).toEqual(['A', 'E', 'F#m', 'D', 'A', 'A', 'E', 'F#m']);
    // G + 1 = Ab → flats.
    rerender(<ChordSheet source={SRC} showChords transpose={1} baseKey="G" />);
    expect(chords(container)).toEqual(['Ab', 'Eb', 'Fm', 'Db', 'Ab', 'Ab', 'Eb', 'Fm']);
    // Hungarian base key: Esz − 2 = Db → flats.
    rerender(<ChordSheet source="[Eb]a [Bb]b" showChords transpose={-2} baseKey="Esz" />);
    expect(chords(container)).toEqual(['Db', 'Ab']);
  });

  test('showChords=false renders joined lyric lines without chord rows', () => {
    const { container } = render(<ChordSheet source={SRC} showChords={false} transpose={3} />);
    expect(container.querySelectorAll('.cs-chord')).toHaveLength(0);
    expect(container.querySelectorAll('.cs-line--chords')).toHaveLength(0);
    expect(screen.getByText('Csodás kegyelem, mily édes ez')).toHaveClass('cs-plain');
    expect(screen.getByText('Halleluja')).toBeInTheDocument();
    // Chord-only line produces no empty lyric line.
    const lines = Array.from(container.querySelectorAll('.cs-plain')).map((p) => p.textContent);
    expect(lines).toEqual(['Csodás kegyelem, mily édes ez', 'csak szöveg, akkord nélkül', 'Halleluja']);
    // Labels and comments stay.
    expect(screen.getByText('Refrén')).toBeInTheDocument();
    expect(screen.getByText('halkan')).toBeInTheDocument();
  });

  test('empty source renders an empty sheet', () => {
    const { container } = render(<ChordSheet source="" showChords transpose={0} />);
    expect(container.querySelector('.chord-sheet')).toBeEmptyDOMElement();
  });
});
