# Formatted notes: headings, bold, italic, underline, highlight

## Why

Notes should feel like a real notes app. While writing, you choose a heading size and make words
bold, italic, underlined or highlighted, and you see the formatting as you write. The writing
area is also bigger so long notes are comfortable to write. A full-screen "expand" can come
later if it's really needed.

## Goals

- One editor for both **Today's note** and **Edit note**, with this toolbar:
  `[Normal ▾] [B] [I] [U] [Highlight]`
  - Heading sizes: Normal, Heading, Small heading.
  - Shortcuts: Ctrl/Cmd+B, Ctrl/Cmd+I, Ctrl/Cmd+U.
  - Each toolbar button shows whether its style is on where the cursor is.
- The writing area starts about twice as tall as the old 6-row box and grows with the text, up
  to a limit; past that it scrolls. It's built so an expand button can be added later.
- The formatting shows everywhere a note is shown:
  - My notes
  - the pinned (shared) note, its preview included
  - the PDF export: preview, file and print
- Old notes and unsaved drafts keep working with no change.

## Non-goals

- Colours other than the one highlight, lists, links, images, alignment and font choice.
- The full-screen expand (later).

## Anti-goals: things that would make it a failure

- Formatting changes your growth points, or lets a bad word slip past the check.
- A friend's pinned note can run code or break the page. The note text is never inserted as
  HTML.
- It breaks on phones: typing, selecting, undo, pasting.
- It breaks old notes, the Bible's "+ Note", drafts, offline saving or locked (encrypted) notes.

## Approaches

- **A. TipTap editor; notes saved as text with small marks (chosen).** It behaves well on phones,
  and it keeps notes as plain text, so the points, bad-word check, search, PDF, encryption and
  database limits keep working once the marks are taken out. It adds about 100 KB, loaded only
  with the editor.
- B. Our own `contentEditable` editor: no added size, but it's unreliable on phones (Android
  keyboards, pasting, selection).
- C. Store HTML: every place that shows a note would need to clean the HTML (a friend's pinned
  note is a risk), and everything that reads notes would need to strip tags.

## How it's stored (the note text)

A note is plain text with one line per paragraph, as now. Formatting is written as marks:

| Shown as | Stored as |
|---|---|
| Heading | a line starting with `# ` |
| Small heading | a line starting with `## ` |
| **bold** | `**bold**` |
| *italic* | `__italic__` (every mark is two characters, so `***` never reads two ways) |
| underline | `++underline++` |
| highlight | `==highlight==` |

- A character that would otherwise be read as a mark is escaped with `\` when saving: `\*`,
  `\_`, `\+`, `\=`, `\#` at the start of a line, and `\\`.
- Marks can be nested: `**==both==**`.
- **Builder's call:** an old note that already contains `**x**` or starts a line with `# ` will
  now show as formatted. This is rare, and it's what the writer most likely meant.
- The 20,000-character limit (app and database) counts the marks. They are small, so no
  database change is needed.

## The parts

- `src/lib/rich.ts` (pure, no React):
  - `parse(text)` → blocks (paragraph or heading 1/2), each a list of runs with
    bold/italic/underline/highlight.
  - `serialize(blocks)` → text.
  - `plain(text)` → the words with the marks removed.
  - TipTap doc JSON ⇄ blocks.
- `src/components/NoteEditor.tsx`: TipTap with StarterKit limited to doc, paragraph, text,
  heading (levels 1 and 2), bold, italic, underline, hard break and history, plus Highlight.
  - Its value is the stored text: it reads it on mount and when it changes from outside (the
    Bible's "+ Note", a draft), and writes it on every change.
  - Pasting keeps only what's supported.
  - Exposes `focusEnd()` for the Bible's "+ Note".
- `src/components/RichText.tsx`: renders parsed blocks as React elements (h3/h4, strong, em, u,
  mark). It's used in the note list, the pinned note and the pin preview, and replaces the
  `<p>{e.note}</p>` bodies.
- **Points, bad words, Bible:** `analyze`, `badWords`, `checkNote`, `ownWords` and
  `confirmQuotes` read `plain(note)`. A verse added with "+ Note" is inserted as plain
  paragraphs, so it still counts as the Bible's words. Search uses `plain` too.
- **PDF:**
  - The body is laid out from the parsed blocks. Headings are bigger and bold.
  - Lines are made of runs: each run measured with its own font (Helvetica normal, bold, italic
    or bold-italic).
  - Underline is a line under the run; highlight is a pale box behind it.
  - The same marks drive the SVG preview, the jsPDF file and printing, as now.
- **Styles:** heading sizes, a soft yellow highlight that suits the app, and the toolbar in the
  app's pixel style. The note list's "Read more" clamp still works.

## Left to the builder

- Exact sizes and colours, and the toolbar's look and icons.
- How tall the writing area may grow before it scrolls.
- The test layout: one e2e spec that formats a note, saves it, checks the list, the PDF text and
  the points; unit-level checks of parse/serialize round trips run in the same spec through
  `page.evaluate` or a small Node script.
