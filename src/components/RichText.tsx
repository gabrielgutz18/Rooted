// A note's text with its formatting (src/lib/rich.ts), built as React elements: never as HTML,
// so a note (a friend's pinned one included) can only ever show as words.
// Goes inside a `white-space: pre-wrap` box (.note-body, .pinned-body), which keeps the lines.

import { Fragment, type ReactNode } from 'react';
import { parse, type Run } from '../lib/rich';
import './note-editor.css'; // heading and highlight styles, shared with the note box

function styled(run: Run): ReactNode {
  let out: ReactNode = run.text;
  if (run.highlight) out = <mark>{out}</mark>;
  if (run.underline) out = <u>{out}</u>;
  if (run.italic) out = <em>{out}</em>;
  if (run.bold) out = <strong>{out}</strong>;
  return out;
}

export default function RichText({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <>
      {blocks.map((b, i) => {
        const runs = b.runs.map((r, k) => <Fragment key={k}>{styled(r)}</Fragment>);
        if (b.kind === 'h1') return <h3 key={i} className="rt-h1">{runs}</h3>;
        if (b.kind === 'h2') return <h4 key={i} className="rt-h2">{runs}</h4>;
        // a line break after the paragraph, unless a heading (which starts its own line) or nothing follows
        const next = blocks[i + 1];
        return (
          <Fragment key={i}>
            {runs}
            {next && next.kind === 'p' ? '\n' : ''}
          </Fragment>
        );
      })}
    </>
  );
}
