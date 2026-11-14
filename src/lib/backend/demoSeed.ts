// Seed data for the demo backend. Song texts are original, written for the demo.

import { normalize } from '../search';
import type { Tempo } from './types';

export interface StoredSong {
  id: string;
  title: string;
  tempo: Tempo;
  key: string | null;
  notes: string | null;
  link: string | null;
  lyricsPdfPath: string | null;
  chordsPdfPath: string | null;
  chordpro: string | null;
  searchText: string;
  tagIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredTag {
  id: string;
  name: string;
}

export interface StoredSetlist {
  id: string;
  name: string;
  date: string | null;
  createdAt: string;
  items: { songId: string; transpose: number }[];
}

export interface DemoData {
  songs: StoredSong[];
  tags: StoredTag[];
  setlists: StoredSetlist[];
}

/** Minimal ChordPro → plain text (drops directives and chords) for seed search text. */
function plain(chordpro: string): string {
  return chordpro
    .split('\n')
    .filter((line) => !/^\s*\{.*\}\s*$/.test(line))
    .map((line) => line.replace(/\[[^\]]*\]/g, ''))
    .join('\n');
}

const TAG_KARACSONY = 'demo-tag-karacsony';
const TAG_HUSVET = 'demo-tag-husvet';
const TAG_URVACSORA = 'demo-tag-urvacsora';

interface SeedSong {
  title: string;
  tempo: Tempo;
  key: string;
  tagIds: string[];
  notes?: string;
  link?: string;
  chordpro?: string;
}

const SONGS: SeedSong[] = [
  {
    title: 'Te vagy a fény',
    tempo: 'lassu',
    key: 'G',
    tagIds: [],
    chordpro: `{comment: 1. versszak}
[G]Te vagy a [D]fény az [Em]éjben,
[C]utamon [G]vezetsz [D]engem.
[G]Ha elfá[D]radok [Em]útközben,
[C]kezed meg[D]tart [G]csendben.

{comment: Refrén}
[C]Fény, [D]fény, [Em]ragyogj bennem,
[C]szívem [G]neked [D]énekel.
[C]Fény, [D]fény, [Em]maradj velem,
[C]soha [D]ne en[G]gedj el.

{comment: 2. versszak}
[G]Mikor a [D]vihar [Em]tombol,
[C]hangod [G]szól a [D]szélben:
[G]ne félj, [D]én vagyok [Em]veled,
[C]nyugszom [D]a ke[G]zedben.`,
  },
  {
    title: 'Örvendj, föld!',
    tempo: 'gyors',
    key: 'D',
    tagIds: [TAG_KARACSONY],
    chordpro: `{comment: 1. versszak}
[D]Örvendj, föld, [A]megszületett,
[Bm]égből jött a [G]szeretet.
[D]Jászolban [A]alszik csendben
[G]Isten [A]Fia [D]közöttünk.

{comment: Refrén}
[G]Glória, [A]glória,
[F#m]zengjen az [Bm]ének!
[G]Itt van a [A]Király,
[D]ujjongjon az ég!

{comment: 2. versszak}
[D]Pásztorok [A]sietnek hozzá,
[Bm]hírt hoztak az [G]angyalok,
[D]minden szív [A]ünnepet ül,
[G]hálát ad és [A]dalol[D]ni jön.`,
  },
  {
    title: 'Kenyér és bor',
    tempo: 'lassu',
    key: 'E',
    tagIds: [TAG_URVACSORA],
    notes: 'Úrvacsora alatt halkan, csak gitárral.',
    chordpro: `{comment: 1. versszak}
[E]Kenyér és [B]bor az asz[C#m]talon,
[A]emlékezünk [E]rád, U[B]ram.
[E]Megtört tes[B]ted értünk [C#m]adtad,
[A]véred [B]szól: sza[E]bad vagy.

{comment: Refrén}
[A]Itt vagyunk [B]együtt, [C#m]egy család,
[A]asztalod[B]nál ül[E]ünk.

{comment: 2. versszak}
[E]Amíg el[B]jössz, ezt [C#m]tesszük,
[A]hirdetjük a [E]kereszt[B]fát,
[E]és a fel[B]támadás [C#m]reményét
[A]együtt [B]vallja a [E]szív.`,
  },
  {
    title: 'Feltámadt az Úr',
    tempo: 'gyors',
    key: 'A',
    tagIds: [TAG_HUSVET],
    chordpro: `{comment: 1. versszak}
[A]Üres a sír, el[E]gördült a kő,
[F#m]hajnalban zeng a [D]hír:
[A]él a Mester, [E]legyőzte a halált,
[D]ujjong a [E]szív!

{comment: Refrén}
[D]Feltámadt az [A]Úr, [E]valóban feltámadt,
[D]halleluja, [A]halleluja, [E]áldott a ne[A]ve!

{comment: 2. versszak}
[A]Félelem he[E]lyett öröm van már,
[F#m]könny helyett [D]dal,
[A]mert aki él, [E]nem marad a sírban,
[D]élet a [E]jutal[A]ma.`,
  },
  {
    title: 'Csendben várok rád',
    tempo: 'lassu',
    key: 'C',
    tagIds: [],
    chordpro: `{comment: 1. versszak}
[C]Csendben várok [G]rád, Uram,
[Am]lelkem szomjazik [F]rád.
[C]Mint a szarvas [G]patakra,
[F]vágyom a jelen[G]lé[C]tedre.

{comment: Refrén}
[F]Itt vagyok, [G]hallgatok,
[Em]szólj hozzám, [Am]figyelek.
[F]Itt vagyok, [G]megnyugszom
[F]a te [G]szereteted[C]ben.

{comment: 2. versszak}
[C]Zajos a [G]világ körülöttem,
[Am]de nálad béke [F]van,
[C]elcsendesül [G]bennem minden,
[F]mikor ve[G]led ma[C]radhatok.`,
  },
  {
    title: 'Áldjuk őt együtt',
    tempo: 'gyors',
    key: 'G',
    tagIds: [],
    link: 'https://www.youtube.com/',
    chordpro: `{comment: 1. versszak}
[G]Áldjuk őt együtt, [C]kicsik és nagyok,
[Em]zengje a dalt, aki [D]él!
[G]Tapsoljon minden [C]nép, örüljön a föld,
[Em]jó az [D]Úr, a [G]szeretete él!

{comment: Refrén}
[C]Hé, [D]áldjuk őt, [Em]áldjuk őt,
[C]szóljon a [D]dal ma[G]gasan!
[C]Hé, [D]áldjuk őt, [Em]áldjuk őt,
[C]övé a [D]dicsőség [G]egyedül!

{comment: 2. versszak}
[G]Hegyek és völgyek [C]visszhangozzák,
[Em]tengerek zúgják a [D]nevét,
[G]minden ami él, [C]hirdeti ma,
[Em]hatal[D]mas és [G]jó az ég Ura!`,
  },
  {
    title: 'Betlehem csillaga',
    tempo: 'lassu',
    key: 'F',
    tagIds: [TAG_KARACSONY],
    chordpro: `{comment: 1. versszak}
[F]Betlehem csilla[C]ga ragyog,
[Dm]fényénél útra [Bb]kelünk.
[F]Hosszú az út, de [C]nem vagyunk
[Bb]egyedül, Is[C]ten [F]velünk.

{comment: Refrén}
[Bb]Csillag, [C]vezess el [Am]hozzá,
[Dm]ki értünk [Bb]lett ember [C]ma.
[Bb]Térdet hajt [C]minden ki[Am]rály,
[Bb]mert ő a [C]béke Ki[F]rálya.

{comment: 2. versszak}
[F]Ajándékunk [C]nem arany,
[Dm]csak egy hálás [Bb]szív, Uram,
[F]fogadd el ezt [C]a kis dalt,
[Bb]ami szí[C]vünkből [F]fakad.`,
  },
  {
    title: 'Új reggel',
    tempo: 'gyors',
    key: 'D',
    tagIds: [TAG_HUSVET],
    notes: 'Akkordlap még nincs feltöltve, a kotta a próbán lesz.',
  },
];

export function createSeedData(now: Date = new Date()): DemoData {
  const ts = now.toISOString();
  const tags: StoredTag[] = [
    { id: TAG_KARACSONY, name: 'Karácsony' },
    { id: TAG_HUSVET, name: 'Húsvét' },
    { id: TAG_URVACSORA, name: 'Úrvacsora' },
  ];
  const songs: StoredSong[] = SONGS.map((s, i) => ({
    id: `demo-song-${i + 1}`,
    title: s.title,
    tempo: s.tempo,
    key: s.key,
    notes: s.notes ?? null,
    link: s.link ?? null,
    lyricsPdfPath: null,
    chordsPdfPath: null,
    chordpro: s.chordpro ?? null,
    searchText: s.chordpro ? normalize(plain(s.chordpro)) : '',
    tagIds: s.tagIds,
    createdAt: ts,
    updatedAt: ts,
  }));
  const setlists: StoredSetlist[] = [
    {
      id: 'demo-setlist-1',
      name: 'Vasárnapi alkalom',
      date: '2026-11-22',
      createdAt: ts,
      items: [
        { songId: 'demo-song-6', transpose: 0 },
        { songId: 'demo-song-1', transpose: 2 },
        { songId: 'demo-song-5', transpose: 0 },
        { songId: 'demo-song-3', transpose: 0 },
      ],
    },
  ];
  return { songs, tags, setlists };
}
