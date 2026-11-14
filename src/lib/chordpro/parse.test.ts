import { parseChordPro, parseSegments } from './parse';

describe('parseSegments', () => {
  test('plain text line', () => {
    expect(parseSegments('Csak szöveg')).toEqual([{ chord: null, text: 'Csak szöveg' }]);
  });

  test('chords inline, inside a word, and leading text', () => {
    expect(parseSegments('Ó [G]Csodá[D]latos')).toEqual([
      { chord: null, text: 'Ó ' },
      { chord: 'G', text: 'Csodá' },
      { chord: 'D', text: 'latos' },
    ]);
  });

  test('chord at line end with no text', () => {
    expect(parseSegments('[C]Ámen [G]')).toEqual([
      { chord: 'C', text: 'Ámen ' },
      { chord: 'G', text: '' },
    ]);
  });

  test('consecutive chords', () => {
    expect(parseSegments('[C][G/B][Am]Dicsőség')).toEqual([
      { chord: 'C', text: '' },
      { chord: 'G/B', text: '' },
      { chord: 'Am', text: 'Dicsőség' },
    ]);
  });

  test('chord-only line', () => {
    expect(parseSegments('[G] [D] [Em]')).toEqual([
      { chord: 'G', text: ' ' },
      { chord: 'D', text: ' ' },
      { chord: 'Em', text: '' },
    ]);
  });

  test('unclosed bracket stays text', () => {
    expect(parseSegments('a [G nincs zárva')).toEqual([{ chord: null, text: 'a [G nincs zárva' }]);
  });
});

describe('parseChordPro', () => {
  test('title, blank-line sections', () => {
    const sheet = parseChordPro('{title: Csodás kegyelem}\n[G]Csodás [D]kegyelem\nmily édes ez\n\n[C]Második versszak\n');
    expect(sheet.title).toBe('Csodás kegyelem');
    expect(sheet.sections).toHaveLength(2);
    expect(sheet.sections[0]).toEqual({
      kind: 'other',
      lines: [
        { segments: [{ chord: 'G', text: 'Csodás ' }, { chord: 'D', text: 'kegyelem' }] },
        { segments: [{ chord: null, text: 'mily édes ez' }] },
      ],
    });
    expect(sheet.sections[1].lines).toEqual([{ segments: [{ chord: 'C', text: 'Második versszak' }] }]);
  });

  test('{t:} short form, first title wins', () => {
    expect(parseChordPro('{t: Egy}\n{title: Kettő}\nszöveg').title).toBe('Egy');
  });

  test('{key:} directive is recorded', () => {
    expect(parseChordPro('{key: Esz}\n[Eb]x').key).toBe('Esz');
  });

  test('chorus block with label after colon', () => {
    const sheet = parseChordPro('[G]Vers\n\n{soc: Refrén}\n[C]Ref sor 1\n[D]Ref sor 2\n{eoc}\n\n[G]Vers 2');
    expect(sheet.sections.map((s) => [s.kind, s.label, s.lines.length])).toEqual([
      ['other', undefined, 1],
      ['chorus', 'Refrén', 2],
      ['other', undefined, 1],
    ]);
  });

  test('long-form chorus directives without blank lines around', () => {
    const sheet = parseChordPro('vers\n{start_of_chorus}\nref\n{end_of_chorus}\nvers megint');
    expect(sheet.sections.map((s) => s.kind)).toEqual(['other', 'chorus', 'other']);
    expect(sheet.sections[1].label).toBeUndefined();
  });

  test('blank line inside a chorus splits into two chorus sections', () => {
    const sheet = parseChordPro('{soc}\na\n\nb\n{eoc}');
    expect(sheet.sections.map((s) => s.kind)).toEqual(['chorus', 'chorus']);
  });

  test('verse environment', () => {
    const sheet = parseChordPro('{sov: 1.}\nelső\n{eov}\n{start_of_verse}\nmásodik\n{end_of_verse}');
    expect(sheet.sections).toEqual([
      { kind: 'verse', label: '1.', lines: [{ segments: [{ chord: null, text: 'első' }] }] },
      { kind: 'verse', lines: [{ segments: [{ chord: null, text: 'második' }] }] },
    ]);
  });

  test('comment alone at section start becomes the label; later comments stay lines', () => {
    const sheet = parseChordPro('{c: 1. versszak}\n[G]sor\n{ci: halkan}\nsor 2\n\n{comment: Refrén}\nref');
    expect(sheet.sections[0].label).toBe('1. versszak');
    expect(sheet.sections[0].lines).toEqual([
      { segments: [{ chord: 'G', text: 'sor' }] },
      { comment: 'halkan' },
      { segments: [{ chord: null, text: 'sor 2' }] },
    ]);
    expect(sheet.sections[1].label).toBe('Refrén');
  });

  test('comment at start of an unlabelled chorus becomes its label', () => {
    const sheet = parseChordPro('{soc}\n{c: Refrén 2x}\nref\n{eoc}');
    expect(sheet.sections).toEqual([
      { kind: 'chorus', label: 'Refrén 2x', lines: [{ segments: [{ chord: null, text: 'ref' }] }] },
    ]);
  });

  test('comment-only section is kept as a label-only section', () => {
    const sheet = parseChordPro('{c: Capo 2}\n\nszöveg');
    expect(sheet.sections).toEqual([
      { kind: 'other', label: 'Capo 2', lines: [] },
      { kind: 'other', lines: [{ segments: [{ chord: null, text: 'szöveg' }] }] },
    ]);
  });

  test('unknown directives and # comments are ignored', () => {
    const sheet = parseChordPro('{artist: Valaki}\n{capo: 2}\n# megjegyzés\n{x_custom}\nszöveg');
    expect(sheet.sections).toEqual([{ kind: 'other', lines: [{ segments: [{ chord: null, text: 'szöveg' }] }] }]);
    expect(sheet.title).toBeUndefined();
  });

  test('Windows and old-Mac line endings', () => {
    const sheet = parseChordPro('{title: A}\r\n[G]egy\r\nkettő\r\n\r\nhárom\rnégy');
    expect(sheet.title).toBe('A');
    expect(sheet.sections).toHaveLength(2);
    expect(sheet.sections[0].lines).toEqual([
      { segments: [{ chord: 'G', text: 'egy' }] },
      { segments: [{ chord: null, text: 'kettő' }] },
    ]);
    expect(sheet.sections[1].lines).toHaveLength(2);
  });

  test('multiple blank lines and whitespace-only lines do not create empty sections', () => {
    const sheet = parseChordPro('\n\n  \na\n\n\n   \t\nb\n\n');
    expect(sheet.sections).toHaveLength(2);
  });

  test('empty source', () => {
    expect(parseChordPro('')).toEqual({ sections: [] });
  });

  test('trailing whitespace trimmed, leading kept', () => {
    const sheet = parseChordPro('  [G]behúzva   ');
    expect(sheet.sections[0].lines[0]).toEqual({
      segments: [
        { chord: null, text: '  ' },
        { chord: 'G', text: 'behúzva' },
      ],
    });
  });

  test('directive names are case-insensitive', () => {
    const sheet = parseChordPro('{SOC}\nref\n{EOC}\n{Title: X}');
    expect(sheet.sections[0].kind).toBe('chorus');
    expect(sheet.title).toBe('X');
  });
});
