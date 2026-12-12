import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tagName, useT } from '../lib/i18n';
import type { Entry } from '../lib/backend';
import type { Desk } from '../lib/folders';
import { plain } from '../lib/rich';
import {
  drawPdf,
  FONT_STACK,
  HIGHLIGHT,
  highlightBox,
  INK,
  layout,
  loadPdfMaker,
  PAGE,
  pdfFileName,
  splitter,
  underlineY,
  type Page,
  type PdfDoc,
  type PdfMaker,
} from '../lib/notes-pdf';

const box = (y: number, size: number) => {
  const b = highlightBox(y, size);
  return { y: b.y, height: b.h };
};

/** One page, drawn from the same marks that go into the PDF file. */
function Sheet({ page }: { page: Page }) {
  return (
    <svg viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} preserveAspectRatio="xMidYMid meet" style={{ fontFamily: FONT_STACK }}>
      <rect width={PAGE.w} height={PAGE.h} fill="#ffffff" />
      {page.marks.map((m, i) =>
        m.kind === 'rule' ? (
          <line key={i} x1={m.x1} x2={m.x2} y1={m.y} y2={m.y} stroke={INK.rule} strokeWidth={0.6} />
        ) : (
          <g key={i}>
            {!!m.highlight && !!m.w && <rect className="pdf-highlight" x={m.x} {...box(m.y, m.size)} width={m.w} fill={HIGHLIGHT} />}
            <text
              x={m.x}
              y={m.y}
              fontSize={m.size}
              fontWeight={m.bold ? 700 : 400}
              fontStyle={m.italic ? 'italic' : undefined}
              fill={INK[m.ink]}
              textAnchor={m.align === 'right' ? 'end' : 'start'}
              xmlSpace="preserve"
            >
              {m.text}
            </text>
            {!!m.underline && !!m.w && (
              <line x1={m.x} x2={m.x + m.w} y1={underlineY(m.y, m.size)} y2={underlineY(m.y, m.size)} stroke={INK[m.ink]} strokeWidth={Math.max(0.5, m.size / 18)} />
            )}
          </g>
        ),
      )}
    </svg>
  );
}

type Maker = { maker: PdfMaker } | { failed: true } | null;

/**
 * Export notes as a PDF: tick the notes you want (one, a few, or all), see the pages exactly as
 * they will be, then download the file or print it. The notes go in oldest first, so it reads
 * like a journal. Locked notes (the app can't read them) can't be picked. It's all made here on
 * the device.
 */
export default function ExportNotes({
  entries,
  desk,
  picked: start,
  owner,
  onClose,
}: {
  entries: Entry[];
  desk?: Desk;
  /** the notes ticked when it opens: the one note its Export was pressed on, or none */
  picked: string[];
  /** your name, under the title */
  owner: string;
  onClose(): void;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);

  // jsPDF lives in its own file, fetched the first time (offline, that can fail: try again later)
  const [load, setLoad] = useState<Maker>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadPdfMaker().then(
      (maker) => live && setLoad({ maker }),
      () => live && setLoad({ failed: true }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  const maker = load && 'maker' in load ? load.maker : null;

  // the notes you can pick (newest first, as in My notes), and the ones ticked
  const readable = useMemo(() => entries.filter((e) => !e.locked), [entries]);
  const locked = entries.length - readable.length;
  const [picked, setPicked] = useState(() => new Set(start));
  const [query, setQuery] = useState('');
  const folderOf = useMemo(() => {
    const byId = new Map((desk?.folders ?? []).map((f) => [f.id, f.name]));
    return (id: string) => byId.get(desk?.placed[id] ?? '') ?? null;
  }, [desk]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return readable;
    // the same search as My notes (tags in either language), and the folder's name too
    return readable.filter((e) =>
      `${e.subject} ${plain(e.note)} ${e.tags.join(' ')} ${e.tags.map((g) => tagName(t, g)).join(' ')} ${folderOf(e.id) ?? ''}`.toLowerCase().includes(q),
    );
  }, [readable, query, t, folderOf]);
  const chosen = useMemo(
    () => readable.filter((e) => picked.has(e.id)).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [readable, picked],
  );
  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allShown = shown.length > 0 && shown.every((e) => picked.has(e.id));

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(t.locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    [t.locale],
  );
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', year: 'numeric' }), [t.locale]);

  const doc = useMemo((): PdfDoc => {
    const first = chosen.length ? new Date(chosen[0].created_at) : null;
    const last = chosen.length ? new Date(chosen[chosen.length - 1].created_at) : null;
    const dates = first && last ? dayFmt.formatRange(first, last) : '';
    return {
      title: t.myNotes,
      meta: [owner.trim(), dates, t.noteCount(chosen.length)].filter(Boolean).join(' · '),
      notes: chosen.map((e) => ({
        subject: e.subject,
        date: dateFmt.format(new Date(e.created_at)),
        body: e.note,
        tags: e.tags.map((g) => tagName(t, g)),
      })),
    };
  }, [chosen, owner, t, dateFmt, dayFmt]);
  // one note is named after itself (rooted-salvation-…pdf); more are "my notes"
  const fileTitle = chosen.length === 1 ? chosen[0].subject : t.myNotes;

  const split = useMemo(() => (maker ? splitter(maker) : null), [maker]);
  const pages = useMemo(() => (split && doc.notes.length ? layout(doc, split, (n, total) => `${n} / ${total}`) : null), [split, doc]);

  // focus the window, Escape closes it, and focus goes back where it was
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  // while it's open, printing prints these pages and nothing else (styles.css, @media print)
  useEffect(() => {
    document.body.classList.add('printing-notes');
    return () => document.body.classList.remove('printing-notes');
  }, []);

  function download() {
    if (!maker || !pages) return;
    drawPdf(maker, pages, fileTitle).save(pdfFileName(fileTitle));
  }

  // on the page itself, above everything (the side menu included), wherever My notes is
  return createPortal(
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="px-panel picker export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title" tabIndex={-1}>
        <div className="composer-head">
          <h2 id="export-title" className="panel-title">
            {t.exportTitle}
          </h2>
          <button className="btn btn-small" onClick={onClose}>
            {t.close}
          </button>
        </div>
        <p className="muted small">
          {t.exportPrivate}
          {locked > 0 && ` ${t.exportLocked(locked)}`}
        </p>

        <div className="export-body">
          <section className="export-pick" aria-label={t.exportPick}>
            {readable.length > 3 && (
              <input className="search" type="search" placeholder={t.searchNotes} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t.searchLabel} />
            )}
            <div className="export-pick-bar">
              <span className="muted small">{t.exportSelected(chosen.length, readable.length)}</span>
              <span>
                <button
                  className="link"
                  disabled={allShown}
                  onClick={() => setPicked((p) => new Set([...p, ...shown.map((e) => e.id)]))}
                >
                  {t.exportSelectAll(shown.length)}
                </button>
                <button className="link" disabled={chosen.length === 0} onClick={() => setPicked(new Set())}>
                  {t.exportClear}
                </button>
              </span>
            </div>
            {shown.length === 0 ? (
              <p className="empty small">{t.nothingMatches}</p>
            ) : (
              <ul className="export-list">
                {shown.map((e) => {
                  const on = picked.has(e.id);
                  const folder = folderOf(e.id);
                  return (
                    <li key={e.id} className={`export-item ${on ? 'is-on' : ''}`}>
                      <label>
                        <input type="checkbox" checked={on} onChange={() => toggle(e.id)} />
                        <span className="export-item-subject">{e.subject}</span>
                        <span className="muted small">
                          {dayFmt.format(new Date(e.created_at))}
                          {folder && ` · ${folder}`}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="export-preview" role="region" aria-label={t.exportPreview} aria-busy={chosen.length > 0 && !pages} tabIndex={0}>
            {load && 'failed' in load ? (
              <div className="export-status" role="alert">
                <p>{t.exportLoadFailed}</p>
                <button
                  className="btn btn-small"
                  onClick={() => {
                    setLoad(null);
                    setAttempt((n) => n + 1);
                  }}
                >
                  {t.exportRetry}
                </button>
              </div>
            ) : chosen.length === 0 ? (
              <p className="export-status">{t.exportPickFirst}</p>
            ) : pages ? (
              pages.map((p, i) => (
                <div key={i} className="export-sheet" role="group" aria-label={t.exportPage(i + 1, pages.length)}>
                  <Sheet page={p} />
                </div>
              ))
            ) : (
              <p className="export-status">{t.exportMaking}</p>
            )}
          </div>
        </div>

        <div className="export-foot">
          <span className="muted small">
            {t.noteCount(chosen.length)}
            {pages && ` · ${t.exportPages(pages.length)}`}
          </span>
          <span className="note-edit-actions">
            <button className="btn" disabled={!pages} onClick={() => window.print()}>
              {t.exportPrint}
            </button>
            <button className="btn btn-primary" disabled={!pages} onClick={download}>
              {t.exportDownload}
            </button>
          </span>
        </div>
      </div>
      {pages &&
        createPortal(
          <div className="print-sheets" aria-hidden="true">
            {pages.map((p, i) => (
              <Sheet key={i} page={p} />
            ))}
          </div>,
          document.body,
        )}
    </>,
    document.body,
  );
}
