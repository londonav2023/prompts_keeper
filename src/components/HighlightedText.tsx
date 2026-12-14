import { Fragment, useMemo } from 'react';
import { tokenize } from '../lib/placeholders';

/** Renders prompt text with {{placeholders}} highlighted; optionally shows filled values. */
export function HighlightedText({ text, values }: { text: string; values?: Record<string, string> }) {
  const segs = useMemo(() => tokenize(text), [text]);
  return (
    <>
      {segs.map((s, i) =>
        s.type === 'text' ? (
          <Fragment key={i}>{s.text}</Fragment>
        ) : values && values[s.name] ? (
          <bdi key={i} className="ph ph-filled">{values[s.name]}</bdi>
        ) : (
          <bdi key={i} className="ph">{s.raw}</bdi>
        ),
      )}
    </>
  );
}
