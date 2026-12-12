// Formatted notes. A note is still plain text, one line per paragraph, with small marks:
//
//   # Heading            ## Small heading        (at the start of a line)
//   **bold**   __italic__   ++underline++   ==highlight==
//
// Every inline mark is two characters, so marks next to each other never read two ways.
// A mark only counts when it's closed later on the same line; otherwise it's just the
// characters. When the editor saves, characters that would read as a mark get a backslash
// (\* \_ \+ \= \# \\), so whatever was typed shows exactly as typed.
//
// Points, bad words, the Bible and search read plain(note): the words without the marks.
// Notes are never put into the page as HTML; RichText.tsx builds elements from parse().

import type { JSONContent } from '@tiptap/core';

export interface Style {
  bold?: true;
  italic?: true;
  underline?: true;
  highlight?: true;
}
export interface Run extends Style {
  text: string;
}
export interface Block {
  kind: 'p' | 'h1' | 'h2';
  runs: Run[];
}

type Mark = keyof Style;
/** In nesting order: the first opened is the outermost. */
const MARKS: Mark[] = ['bold', 'italic', 'underline', 'highlight'];
const SIGN: Record<Mark, string> = { bold: '**', italic: '__', underline: '++', highlight: '==' };
const BY_SIGN = new Map(MARKS.map((m) => [SIGN[m], m] as const));
const ESCAPABLE = new Set(['\\', '*', '_', '+', '=', '#']);
const MARK_CHARS = new Set(['*', '_', '+', '=']);

// ---------- reading ----------

export function parse(text: string): Block[] {
  return text.split('\n').map(parseLine);
}

function parseLine(line: string): Block {
  const head = /^(#{1,2}) /.exec(line);
  if (head) return { kind: head[1].length === 1 ? 'h1' : 'h2', runs: parseInline(line.slice(head[0].length)) };
  return { kind: 'p', runs: parseInline(line) };
}

/** Where the next unescaped `sign` is, from `from` on; -1 if none. */
function findSign(s: string, sign: string, from: number): number {
  for (let i = from; i < s.length - 1; i++) {
    if (s[i] === '\\' && ESCAPABLE.has(s[i + 1])) i++;
    else if (s.startsWith(sign, i)) return i;
  }
  return -1;
}

function parseInline(s: string): Run[] {
  const runs: Run[] = [];
  const on: Style = {};
  let text = '';
  const flush = () => {
    if (text) push(runs, { ...on, text });
    text = '';
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length && ESCAPABLE.has(s[i + 1])) {
      text += s[++i];
      continue;
    }
    const mark = BY_SIGN.get(s.slice(i, i + 2));
    if (mark && (on[mark] || findSign(s, SIGN[mark], i + 2) > i + 2)) {
      flush();
      if (on[mark]) delete on[mark];
      else on[mark] = true;
      i++;
      continue;
    }
    text += c;
  }
  flush();
  // a mark left open at the end of the line was only characters after all: read it again as text
  if (MARKS.some((m) => on[m])) return reparseOpen(s);
  return runs;
}

/** Rare: an opener whose closer was taken by another mark (`**a==b**c==`). Read signs as text. */
function reparseOpen(s: string): Run[] {
  let text = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length && ESCAPABLE.has(s[i + 1])) i++;
    text += s[i];
  }
  return text ? [{ text }] : [];
}

/** Adds a run, merged into the one before when they look the same. */
function push(runs: Run[], run: Run) {
  if (!run.text) return;
  const last = runs[runs.length - 1];
  if (last && MARKS.every((m) => last[m] === run[m])) last.text += run.text;
  else runs.push(run);
}

/** The note's words without the marks, one line per paragraph. */
export function plain(text: string): string {
  return parse(text)
    .map((b) => b.runs.map((r) => r.text).join(''))
    .join('\n');
}

// ---------- writing ----------

export function serialize(blocks: Block[]): string {
  return blocks.map(serializeBlock).join('\n');
}

function serializeBlock(b: Block): string {
  let out = b.kind === 'h1' ? '# ' : b.kind === 'h2' ? '## ' : '';
  const open: Mark[] = []; // the marks open right now, outermost first
  b.runs.forEach((run, n) => {
    // close down to the deepest mark this run still has everything under
    let keep = 0;
    while (keep < open.length && run[open[keep]]) keep++;
    while (open.length > keep) out += SIGN[open.pop()!];
    for (const m of MARKS) if (run[m] && !open.includes(m)) (open.push(m), (out += SIGN[m]));
    const styled = MARKS.some((m) => run[m]);
    out += escape(run.text, n === 0 && b.kind === 'p', styled || n > 0, styled || n < b.runs.length - 1);
  });
  while (open.length) out += SIGN[open.pop()!];
  return out;
}

/** Text with a backslash before anything that would read as a mark. */
function escape(text: string, lineStart: boolean, markBefore: boolean, markAfter: boolean): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    // a sign next to the same sign, or at the edge of the run (it can pair with the mark beside it)
    const pair = MARK_CHARS.has(c) && (text[i - 1] === c || text[i + 1] === c || (i === 0 && markBefore) || (i === text.length - 1 && markAfter));
    // a backslash before a sign, or last in the run (a mark may follow it)
    const slash = c === '\\' && ((i === text.length - 1 && markAfter) || ESCAPABLE.has(text[i + 1]));
    const heading = c === '#' && i === 0 && lineStart && /^#{1,2} /.test(text);
    out += pair || slash || heading ? `\\${c}` : c;
  }
  return out;
}

// ---------- the editor (TipTap) ----------

const TIPTAP_MARK: Record<Mark, string> = { bold: 'bold', italic: 'italic', underline: 'underline', highlight: 'highlight' };

export function toEditor(blocks: Block[]): JSONContent {
  return {
    type: 'doc',
    content: blocks.map((b) => {
      const content = b.runs.map((r) => {
        const marks = MARKS.filter((m) => r[m]).map((m) => ({ type: TIPTAP_MARK[m] }));
        return marks.length ? { type: 'text', text: r.text, marks } : { type: 'text', text: r.text };
      });
      const node: JSONContent = b.kind === 'p' ? { type: 'paragraph' } : { type: 'heading', attrs: { level: b.kind === 'h1' ? 1 : 2 } };
      if (content.length) node.content = content;
      return node;
    }),
  };
}

export function fromEditor(doc: JSONContent): Block[] {
  const blocks: Block[] = [];
  for (const node of doc.content ?? []) {
    const level = node.type === 'heading' ? Number(node.attrs?.level) : 0;
    const kind: Block['kind'] = level === 1 ? 'h1' : level === 2 ? 'h2' : 'p';
    let block: Block = { kind, runs: [] };
    blocks.push(block);
    for (const child of node.content ?? []) {
      if (child.type === 'hardBreak') {
        block = { kind: 'p', runs: [] };
        blocks.push(block);
        continue;
      }
      // a line break inside text (pasted) starts a new paragraph too
      (child.text ?? '').split('\n').forEach((text, i) => {
        if (i) blocks.push((block = { kind: 'p', runs: [] }));
        const run: Run = { text };
        for (const m of child.marks ?? []) {
          const mark = MARKS.find((k) => TIPTAP_MARK[k] === m.type);
          if (mark) run[mark] = true;
        }
        push(block.runs, run);
      });
    }
  }
  return blocks.length ? blocks : [{ kind: 'p', runs: [] }];
}
