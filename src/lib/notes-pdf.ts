// Notes as a PDF: a plain, minimal template (black on white, one font, wide margins, A4).
// The pages are laid out once, as a list of marks (lines of text and hairlines) in points, and
// that one layout is drawn three ways: as the preview (SVG, in src/components/ExportNotes.tsx),
// into the PDF file (jsPDF), and onto paper when printing. So what the preview shows is what the
// file holds, page for page and line for line.
//
// Everything happens on the device: notes are end-to-end encrypted, so they never go to a server
// to be turned into a PDF. jsPDF is only loaded when the export window opens.

import type { jsPDF as JsPdf } from 'jspdf';

/** A4, in points (1/72 inch), the unit everything here uses. */
export const PAGE = { w: 595.28, h: 841.89 } as const;
const MARGIN = { x: 64, top: 72, bottom: 76 };
const WIDTH = PAGE.w - MARGIN.x * 2;
const FOOTER_Y = PAGE.h - 40;

/** One font: Helvetica, built into every PDF reader (and Arial on screen has the same widths). */
export const FONT_STACK = 'Helvetica, Arial, "Liberation Sans", "Nimbus Sans", sans-serif';

export type Ink = 'ink' | 'muted' | 'faint';
export const INK: Record<Ink | 'rule', string> = { ink: '#1a1a1a', muted: '#6b6b6b', faint: '#9b9b9b', rule: '#dddddd' };

/** size: font size; lead: the line's height. */
const STYLE = {
  title: { size: 20, lead: 25, bold: true, ink: 'ink' },
  meta: { size: 9.5, lead: 14, bold: false, ink: 'muted' },
  subject: { size: 12.5, lead: 17, bold: true, ink: 'ink' },
  date: { size: 8.5, lead: 13, bold: false, ink: 'muted' },
  body: { size: 10.5, lead: 16, bold: false, ink: 'ink' },
  tags: { size: 8.5, lead: 13, bold: false, ink: 'faint' },
  footer: { size: 8, lead: 12, bold: false, ink: 'faint' },
} as const satisfies Record<string, { size: number; lead: number; bold: boolean; ink: Ink }>;
type Style = (typeof STYLE)[keyof typeof STYLE];

/** y is the text's baseline, measured down from the top of the page. */
export interface TextMark {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  size: number;
  bold: boolean;
  ink: Ink;
  align: 'left' | 'right';
}
export interface RuleMark {
  kind: 'rule';
  x1: number;
  x2: number;
  y: number;
}
export type Mark = TextMark | RuleMark;
export interface Page {
  marks: Mark[];
}

export interface PdfNote {
  subject: string;
  /** already formatted, in the reader's language */
  date: string;
  body: string;
  /** already translated */
  tags: string[];
}
export interface PdfDoc {
  title: string;
  /** the line under the title: name · dates · how many notes */
  meta: string;
  notes: PdfNote[];
}

/** Breaks text into lines that fit `width` at a font size: jsPDF's own measurements. */
export type Split = (text: string, size: number, bold: boolean, width: number) => string[];

// ---------- text the built-in font can show ----------

// Helvetica in a PDF only has Latin-1 letters (English and Tagalog, ñ and é included). Phones
// type curly quotes and dashes, and jsPDF garbles those, so they become their plain forms.
const PLAIN: [RegExp, string][] = [
  [/[‘’‚‛′`´]/g, "'"],
  [/[“”„‟″]/g, '"'],
  [/\s*[—―]\s*/g, ' - '], // em dash
  [/[‐‑‒–−]/g, '-'], // hyphens, en dash, minus
  [/…/g, '...'],
  [/[•‣●◦⁃]/g, '-'], // bullets
  [/€/g, 'EUR'],
  [/₱/g, 'PHP'], // peso sign
  [/[  -   　\t]/g, ' '], // every kind of space (dates use narrow ones)
  [/[​-‍⁠﻿]/g, ''], // invisible joiners
];

/** One line of text as the PDF font can draw it: plain quotes, no emoji, single spaces. */
function plainLine(line: string): string {
  let s = line.normalize('NFC');
  for (const [from, to] of PLAIN) s = s.replace(from, to);
  // letters with marks Latin-1 lacks (ā, ő…) keep their base letter; anything else (emoji…) goes
  s = s.replace(/[^\n\x20-\x7E\xA0-\xFF]/g, (c) => c.normalize('NFD').replace(/[^\x20-\x7E\xA0-\xFF]/g, ''));
  return s.replace(/ {2,}/g, ' ').trim();
}

/** Text as the PDF font can draw it, keeping its line breaks (at most one blank line in a row). */
export function printable(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(plainLine)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------- layout ----------

/** Lays the notes out on A4 pages. `pageLabel` numbers the pages ("2 / 4"). */
export function layout(doc: PdfDoc, split: Split, pageLabel: (n: number, total: number) => string): Page[] {
  const pages: Page[] = [];
  let page: Page = { marks: [] };
  let y = 0; // the top of the next line
  const bottom = PAGE.h - MARGIN.bottom;

  function newPage() {
    page = { marks: [] };
    pages.push(page);
    y = MARGIN.top;
  }
  const atTop = () => y === MARGIN.top;
  const lines = (text: string, s: Style) => (text ? split(text, s.size, s.bold, WIDTH) : []);
  /** Places one line; a new page first if it doesn't fit (unless this page is still empty). */
  function put(text: string, s: Style) {
    if (y + s.lead > bottom && !atTop()) {
      if (!text) return; // a blank line between paragraphs isn't carried over to a new page
      newPage();
    }
    if (!text && atTop()) return; // nor does a page start with one
    // the baseline sits so the letters are centred in the line's height
    const base = y + (s.lead - s.size) / 2 + s.size * 0.78;
    if (text) page.marks.push({ kind: 'text', x: MARGIN.x, y: round(base), text, size: s.size, bold: s.bold, ink: s.ink, align: 'left' });
    y += s.lead;
  }

  newPage();

  // the heading: title, the line under it, a hairline
  for (const l of lines(printable(doc.title), STYLE.title)) put(l, STYLE.title);
  y += 3;
  for (const l of lines(printable(doc.meta), STYLE.meta)) put(l, STYLE.meta);
  y += 14;
  page.marks.push({ kind: 'rule', x1: MARGIN.x, x2: PAGE.w - MARGIN.x, y: round(y) });
  y += 26;

  for (const note of doc.notes) {
    const subject = lines(printable(note.subject), STYLE.subject);
    const date = lines(printable(note.date), STYLE.date);
    // each paragraph wraps by itself; a blank line stays a blank line
    const body = printable(note.body)
      .split('\n')
      .flatMap((p) => (p ? lines(p, STYLE.body) : ['']));
    if (body.length === 1 && body[0] === '') body.length = 0;
    const tags = note.tags.length ? lines(note.tags.map(plainLine).filter(Boolean).join(' · '), STYLE.tags) : [];

    // a note's heading never sits alone at the bottom of a page: it keeps two lines of its text
    const head = subject.length * STYLE.subject.lead + 3 + date.length * STYLE.date.lead + 7 + Math.min(body.length, 2) * STYLE.body.lead;
    if (y + head > bottom && !atTop()) newPage();

    for (const l of subject) put(l, STYLE.subject);
    y += 3;
    for (const l of date) put(l, STYLE.date);
    if (body.length) y += 7;
    for (const l of body) put(l, STYLE.body);
    if (tags.length) {
      y += 6;
      for (const l of tags) put(l, STYLE.tags);
    }
    y += 26; // the space between notes
  }

  // page numbers, now that the count is known
  pages.forEach((p, i) =>
    p.marks.push({
      kind: 'text',
      x: PAGE.w - MARGIN.x,
      y: FOOTER_Y,
      text: pageLabel(i + 1, pages.length),
      size: STYLE.footer.size,
      bold: false,
      ink: STYLE.footer.ink,
      align: 'right',
    }),
  );
  return pages;
}

const round = (n: number) => Math.round(n * 100) / 100;

// ---------- jsPDF: measuring and drawing ----------

export type PdfMaker = typeof JsPdf;

/** Loads jsPDF (its own file, fetched the first time the export window opens). */
export const loadPdfMaker = (): Promise<PdfMaker> => import('jspdf').then((m) => m.jsPDF);

const blank = (Maker: PdfMaker) => new Maker({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });

/** Line breaking with the font metrics the PDF itself uses. */
export function splitter(Maker: PdfMaker): Split {
  const pdf = blank(Maker);
  return (text, size, bold, width) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    return pdf.splitTextToSize(text, width) as string[];
  };
}

/** Draws laid-out pages into a new PDF. */
export function drawPdf(Maker: PdfMaker, pages: Page[], title: string): JsPdf {
  const pdf = blank(Maker);
  pdf.setProperties({ title: printable(title), creator: 'Rooted' });
  pages.forEach((page, i) => {
    if (i > 0) pdf.addPage('a4', 'portrait');
    for (const m of page.marks) {
      if (m.kind === 'rule') {
        pdf.setDrawColor(INK.rule);
        pdf.setLineWidth(0.6);
        pdf.line(m.x1, m.y, m.x2, m.y);
      } else {
        pdf.setFont('helvetica', m.bold ? 'bold' : 'normal');
        pdf.setFontSize(m.size);
        pdf.setTextColor(INK[m.ink]);
        pdf.text(m.text, m.x, m.y, { align: m.align, baseline: 'alphabetic' });
      }
    }
  });
  return pdf;
}

/** e.g. rooted-my-notes-2026-12-05.pdf, rooted-evangelism-2026-12-05.pdf */
export function pdfFileName(title: string, now = new Date()): string {
  const slug =
    printable(title)
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'notes';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `rooted-${slug}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.pdf`;
}
