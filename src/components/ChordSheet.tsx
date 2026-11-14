import { useMemo } from 'react';
import {
  isCommentLine,
  parseChordPro,
  preferFlatsFor,
  transposeChordText,
  type Segment,
} from '../lib/chordpro';
import './ChordSheet.css';

export interface ChordSheetProps {
  source: string;
  showChords: boolean;
  /** Semitone offset (−11..11). */
  transpose: number;
  /** Stored song key (international or Hungarian); decides sharps vs flats after transposing. */
  baseKey?: string | null;
}

interface Piece {
  chord: string | null;
  text: string;
}

/**
 * Split segments into words (groups that must not wrap internally). Each segment's text is
 * cut at spaces; its chord sits on the first piece. A word ends after a piece ending in space.
 */
function toWords(segments: Segment[]): Piece[][] {
  const words: Piece[][] = [];
  let cur: Piece[] = [];
  for (const seg of segments) {
    const tokens = seg.text.match(/\s+|\S+\s*/g) ?? [''];
    tokens.forEach((tok, i) => {
      cur.push({ chord: i === 0 ? seg.chord : null, text: tok });
      if (/\s$/.test(tok)) {
        words.push(cur);
        cur = [];
      }
    });
  }
  if (cur.length) words.push(cur);
  return words;
}

export function ChordSheet({ source, showChords, transpose, baseKey = null }: ChordSheetProps) {
  const sheet = useMemo(() => parseChordPro(source), [source]);
  const flats = useMemo(() => preferFlatsFor(sheet, transpose, baseKey), [sheet, transpose, baseKey]);

  return (
    <div className="chord-sheet">
      {sheet.sections.map((section, si) => (
        <section key={si} className={`cs-section cs-section--${section.kind}`}>
          {section.label && <p className="cs-label">{section.label}</p>}
          {section.lines.map((line, li) => {
            if (isCommentLine(line)) {
              return (
                <p key={li} className="cs-comment">
                  {line.comment}
                </p>
              );
            }
            const hasChords = line.segments.some((s) => s.chord);
            if (!showChords || !hasChords) {
              const text = line.segments.map((s) => s.text).join('');
              if (!text.trim()) return null; // chord-only line in lyrics mode
              return (
                <p key={li} className="cs-line cs-plain">
                  {text.trim()}
                </p>
              );
            }
            return (
              <div key={li} className="cs-line cs-line--chords">
                {toWords(line.segments).map((word, wi) => (
                  <span key={wi} className="cs-word">
                    {word.map((p, pi) => (
                      <span key={pi} className="cs-seg">
                        <span className="cs-chord">{p.chord ? transposeChordText(p.chord, transpose, flats) : ''}</span>
                        <span className="cs-text">{p.text}</span>
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
