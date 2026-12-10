# Formatted Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Notes get headings (2 sizes), bold, italic, underline and highlight, written in a TipTap editor in a bigger box and shown in My notes, the pinned note and the PDF.

**Architecture:** A note stays one plain-text string with small marks (`# `, `## `, `**`, `__`, `++`, `==`, `\` escapes). `src/lib/rich.ts` parses and serializes that text and strips it to plain words. Points, bad words, Bible and search read the stripped words. A TipTap editor edits the text, and React (never `innerHTML`) renders it.

**Tech Stack:** React 19, Vite 8, TypeScript, TipTap 3 (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-highlight`), jsPDF, Playwright, `node --test` for pure units.

**Spec:** `docs/superpowers/specs/2026-12-10-rich-notes-design.md`

## Global Constraints

- **Installing:** run npm install on the laptop over SSH (Windows `node_modules`), never from Linux.
- **Note length:** `MAX_NOTE = 20000` counts the stored text, marks included.
- **Display:** the note text is never put into the page as HTML.
- **Heading levels:** stored `# ` → heading 1 ("Heading"), `## ` → heading 2 ("Small heading").
- **Old notes:** text with no marks must survive parse → serialize unchanged, byte for byte (a
  trailing newline included).
- **Language:** every visible label goes through `src/lib/i18n.tsx` in English and Tagalog.
- **Accessibility:** the editor is labelled "Note", as the textarea was, so `getByLabel('Note')`
  still finds it.

## Review Focus

1. **Literal mark characters:** the user types a literal `*`, `==`, `++` or `# ` at the start of a line. It must look exactly as typed after saving (escaped, then unescaped). Test: Task 1 `literal marks round trip`, and Task 2 e2e `typed asterisks stay asterisks`.
2. **Pasting from Word or a web page:** pasting rich HTML keeps only the supported styles; links, lists and images become plain paragraphs. Test: Task 2 e2e `paste keeps only supported styles`.
3. **A bad word split by formatting:** `**da**mn` is stripped to `damn`, so it's still caught. Test: Task 3 e2e `formatting doesn't hide a bad word`.
4. **Bible "+ Note" then bold on part of the verse:** the verse still counts as the Bible's words, so points don't jump. Test: Task 3 e2e `bolding a verse keeps its points`.
5. **Draft restore and offline:** a formatted unsaved draft comes back formatted after a reload. Test: Task 2 e2e `formatted draft survives reload`.

---

### Task 1: The note format (`rich.ts`)

**Files:**
- Create: `src/lib/rich.ts`
- Test: `e2e/rich.unit.ts` (run with Node, not Playwright)
- Modify: `package.json`: add the script `"test:unit": "node --test e2e/rich.unit.ts"`

**Interfaces:**
- Produces:
  ```ts
  export interface Style { bold?: true; italic?: true; underline?: true; highlight?: true }
  export interface Run extends Style { text: string }
  export interface Block { kind: 'p' | 'h1' | 'h2'; runs: Run[] }
  export function parse(text: string): Block[]          // one block per '\n'-separated line
  export function serialize(blocks: Block[]): string
  export function plain(text: string): string           // marks and escapes removed, lines kept
  export function fromEditor(doc: JSONContent): Block[] // TipTap JSON → blocks (hardBreak → new 'p' block)
  export function toEditor(blocks: Block[]): JSONContent
  ```
  `JSONContent` is the import type from `@tiptap/core`: a type-only import, so `node --test` can
  still strip it.

- [ ] **Step 1: Write the failing tests in `e2e/rich.unit.ts`** (`node:test` and `node:assert/strict`, importing `../src/lib/rich.ts`)
  - `plain text round trips`: for each of `''`, `'one'`, `'a\n\nb\n'`, `'  spaced  \nx'`, `serialize(parse(s)) === s`.
  - `marks parse`: `parse('# Title\n**b** *i* ++u++ ==h==')` deep-equals `[{kind:'h1',runs:[{text:'Title'}]},{kind:'p',runs:[{text:'b',bold:true},{text:' '},{text:'i',italic:true},{text:' '},{text:'u',underline:true},{text:' '},{text:'h',highlight:true}]}]`.
  - `nested marks`: `parse('**==x==**')[0].runs` deep-equals `[{text:'x',bold:true,highlight:true}]`, and serialize gives back `'**==x==**'`.
  - `literal marks round trip`: for each of `'2 * 3 = 6'`, `'a == b'`, `'c++ code'`, `'# not a heading'`, `'back\\slash'` written as plain runs: `serialize([{kind:'p',runs:[{text:s}]}])` parses back to one plain run with `text === s`.
  - `unclosed marks are literal`: `parse('**open')[0].runs` deep-equals `[{text:'**open'}]`.
  - `plain strips`: `plain('## Hi\n**da**mn ==x==')  === 'Hi\ndamn x'`; `plain('2 \\* 3') === '2 * 3'`.
  - `editor round trip`: `fromEditor(toEditor(parse(s)))` deep-equals `parse(s)` for `'# T\n**b**\n\nx'`.
- [ ] **Step 2: Run `npm run test:unit` on the laptop.** Expected: FAIL, because the module can't be found.
- [ ] **Step 3: Implement `src/lib/rich.ts`.**
  - **Parse:** inline, scan left to right. An opener counts only if a matching closer appears later on the same line. `*` is distinguished from `**` by the longest match first. Adjacent runs with the same style merge, and empty runs are dropped.
  - **Serialize:**
    - Escape `\`, `*`, `+`, `=` everywhere, and a leading `#`.
    - Emit marks in the fixed nesting order bold > italic > underline > highlight. Close and reopen at style changes.
    - An empty `p` block serializes to `''`.
  - **Erasable syntax only** (no enums or parameter properties), so Node can strip the types.
- [ ] **Step 4: Run `npm run test:unit`.** Expected: all pass.
- [ ] **Step 5: Commit** with `feat(notes): text format for headings, bold, italic, underline, highlight`.

### Task 2: The editor (`NoteEditor`) in Today's note and Edit note

**Files:**
- On the laptop: `npm install @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-highlight`
- Create: `src/components/NoteEditor.tsx`, `src/components/note-editor.css`
- Modify: `src/components/Diary.tsx`
  - the composer textarea (~line 207) and the EditNote textarea (~line 327)
  - the `body` refs and the `addVerse` focus effect
- Modify: `src/lib/i18n.tsx` (toolbar labels)
- Test: `e2e/rich-notes.spec.ts`

**Interfaces:**
- Consumes: `parse`, `serialize`, `fromEditor` and `toEditor` from Task 1.
- Produces:
  ```ts
  export interface NoteEditorHandle { focusEnd(): void }
  export const NoteEditor: React.ForwardRefExoticComponent<{
    value: string; onChange(text: string): void; maxLength: number;
    placeholder: string; label: string; autoFocus?: boolean;
  } & React.RefAttributes<NoteEditorHandle>>
  ```

- [ ] **Step 1: Write the failing e2e tests** in `e2e/rich-notes.spec.ts`. Use `seed()` as in `edit.spec.ts`. The editor is `page.getByRole('textbox', { name: 'Note' })`.
  - `format a new note`:
    - Type `Sunday`, then pick "Heading" from the size menu.
    - Press Enter and type `Grace is `.
    - Press Ctrl+B, type `enough`, then press Ctrl+B again.
    - Type ` and `, click Highlight, type `peace`, and save.
    - Check the newest `.note .note-body`: `h3` has text `Sunday`, `strong` has `enough`, and `mark` has `peace`.
    - The points match a plain note with the same words. Compare against `.analysis-points` after typing the same words unformatted, before saving.
  - `typed asterisks stay asterisks`: type `2 * 3 = 6 and a == b`, save, and the `.note-body` text equals exactly that.
  - `paste keeps only supported styles`: dispatch a paste of `<ul><li><a href="x">link</a></li></ul><b>bold</b>`. The editor then has no `a`, `ul` or `li`, and has `strong` with `bold`.
  - `formatted draft survives reload`: type and bold a word, reload, and the editor has `strong` with that word.
  - `editor is bigger and grows`:
    - Its height is at least 2× the old box: at least 260px, measured.
    - After 40 typed lines it's taller than it started, but no taller than the max height set in CSS, and it scrolls.
  - `edit keeps formatting`: open Edit on a seeded note whose text is `**old**`. The editor shows `strong` "old". Save without changes, and nothing changes.
- [ ] **Step 2: Run** `npx playwright test e2e/rich-notes.spec.ts` on the laptop. Expected: FAIL.
- [ ] **Step 3: Implement `NoteEditor`.**
  - **Extensions:** StarterKit configured with only document, paragraph, text, heading `{levels:[1,2]}`, bold, italic, underline, hardBreak, undoRedo and placeholder-free trailing behaviour. Turn off everything else (lists, code, blockquote, strike, link, horizontal rule), plus `Highlight` (single colour).
  - **Value sync:** `onUpdate` → `onChange(serialize(fromEditor(json)))`. When `value` differs from the last emitted text, `setContent(toEditor(parse(value)))`.
  - **`maxLength`:** refuse a transaction whose serialized length exceeds it.
  - **Toolbar:**
    - A `<select>` with Normal, Heading and Small heading, plus toggle buttons B, I, U and Highlight with `aria-pressed`.
    - Labels come from i18n. In English: `Text size`, `Normal`, `Heading`, `Small heading`, `Bold`, `Italic`, `Underline`, `Highlight`.
  - **Accessibility:** the editable element gets `role="textbox"`, `aria-multiline="true"` and `aria-label={label}`.
  - **CSS:** `min-height: 260px` and `max-height: 60vh` with `overflow-y: auto`. Toolbar in the app's pixel style, and a highlight of soft yellow `#fde68a`.
- [ ] **Step 4: Swap both textareas for `NoteEditor`** in `Diary.tsx`.
  - `addVerse`'s effect calls `ref.focusEnd()`.
  - EditNote passes `autoFocus`.
  - The existing `edit.spec.ts` expects `getByLabel('Note')` to be focused, and `fill()` works on contenteditable.
- [ ] **Step 5: Run** the new spec plus `edit.spec.ts`, `draft.spec.ts`, `bible.spec.ts` and `growth.spec.ts` on the laptop. Expected: all pass.
- [ ] **Step 6: Commit** with `feat(notes): editor with heading sizes, bold, italic, underline, highlight`.

### Task 3: Points, bad words, Bible and search read plain words

**Files:**
- Modify: `src/components/Diary.tsx`
  - `useOwnWords(note)`, `ownWordsNow(note)` and `refuseBadWords(subject, note, …)`
  - the search filter in Notes
- Modify: `src/components/ExportNotes.tsx` (the search filter, ~line 81)
- Test: `e2e/rich-notes.spec.ts`

**Interfaces:**
- Consumes: `plain` from Task 1.

- [ ] **Step 1: Add the failing tests.**
  - `formatting doesn't hide a bad word`:
    - In the editor, type a word from `supabase/blocked-words.seed.sql` (or one already used in `profanity.spec.ts`) with its first two letters bolded.
    - The bad-word warning shows, and saving is refused.
  - `bolding a verse keeps its points`:
    - Add a verse with the Bible's "+ Note", as in `bible.spec.ts`, and note `.analysis-points`.
    - Select the verse text and press Ctrl+B. The points are unchanged.
  - `search finds formatted words`: save `**gratitude**`, then search `gratitude` in My notes, and the note is found.
- [ ] **Step 2: Run them.** Expected: the bad-word and verse tests FAIL.
- [ ] **Step 3: Pass `plain(note)`** wherever note text feeds `useOwnWords`, `ownWordsNow`, `badWords`, `checkNote`, `analyze` and the two search filters. The saved text stays marked.
- [ ] **Step 4: Run** the spec, plus `profanity.spec.ts` and `bible.spec.ts`. Expected: all pass.
- [ ] **Step 5: Commit** with `fix(notes): points, bad words and search read the words, not the marks`.

### Task 4: Show formatting in My notes and the pinned note

**Files:**
- Create: `src/components/RichText.tsx`
- Modify:
  - `src/components/Diary.tsx:582` (`<p className="note-body">` becomes `<div>`)
  - `src/components/SharedNote.tsx:95` and `:125`
  - `src/styles.css` (`.note-body`, `.pinned-body` and `.pin-preview-body` children)
- Test: `e2e/rich-notes.spec.ts`

**Interfaces:**
- Consumes: `parse` from Task 1.
- Produces: `export function RichText({ text }: { text: string }): JSX.Element`.
  - It returns a fragment of blocks: `h1`/`h2` become `<h3 class="rt-h1">`/`<h4 class="rt-h2">`, and `p` becomes `<span class="rt-p">` followed by `\n`.
  - Runs nest `<strong>`, `<em>`, `<u>` and `<mark>`.

- [ ] **Step 1: Add the failing tests.**
  - The `format a new note` assertions from Task 2 already cover My notes.
  - `script stays text`: save `<img src=x onerror=alert(1)>`. The `.note-body` text equals exactly that, there is no `img` in it, and no dialog event fires.
  - `pinned note shows formatting`: follow `pinned.spec.ts`'s flow to pin a note saved with `**bold**`. `.pinned-body strong` has text `bold`.
  - `old note looks the same`: the `.note-body` of the seeded plain note `Prayed and read the Bible.` has exactly that text, and existing `edit.spec.ts` assertions still pass.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement `RichText`** and use it in the three places.
  - Headings: `display:block`, sized `1.35em` and `1.15em`, with margins that keep the "Read more" clamp working.
  - `mark` uses the same `#fde68a`.
- [ ] **Step 4: Run** the spec, plus `pinned.spec.ts` and `edit.spec.ts`. Expected: all pass.
- [ ] **Step 5: Commit** with `feat(notes): show formatting in My notes and the pinned note`.

### Task 5: Formatting in the PDF

**Files:**
- Modify: `src/lib/notes-pdf.ts`
  - `TextMark` gets `italic: boolean`, `underline: boolean` and `highlight: boolean`.
  - `Split` measures one run.
  - The body layout works from `parse()` blocks.
  - jsPDF drawing chooses `setFont('helvetica', 'normal'|'bold'|'italic'|'bolditalic')`, draws a line under underlined runs, and draws a `#fde68a` rect behind highlighted ones.
- Modify: `src/components/ExportNotes.tsx` (the SVG preview draws the same: `font-style`, `text-decoration`, and a `<rect>` behind)
- Test: `e2e/export.spec.ts` (add a case)

**Interfaces:**
- Consumes: `parse` and `Block` from Task 1.
- Changes: `Split` becomes `(text: string, size: number, bold: boolean, italic: boolean, width: number) => string[]`, plus a new `Measure = (text, size, bold, italic) => number` used to place runs side by side.
  - Lines are filled word by word across runs: a run that doesn't fit wraps at a space.
  - `h1` uses size 15 bold, lead 21. `h2` uses size 12.5 bold, lead 18.
  - Each run's text goes through `plainLine` (the Latin-1 cleanup), keeping single spaces between runs.

- [ ] **Step 1: Add the failing test** to `export.spec.ts` as `formatted note in the PDF`.
  - Save `# Title\n**bold** and ==hi==`, open Export, and tick it.
  - The preview SVG has a `text` with `Title` at `font-size` 15 with bold weight.
  - It has a `text` with `bold` at bold weight, and a `rect` behind `hi`.
  - No `**` or `==` appears anywhere in the SVG text.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement the layout and both drawers** as above.
- [ ] **Step 4: Run** `export.spec.ts`. Expected: all pass, old cases included.
- [ ] **Step 5: Commit** with `feat(notes): formatting in the PDF export`.

### Task 6: Whole-suite check, README, wrap-up

**Files:**
- Modify: `README.md` (a "Formatting notes" section in its plain style: what the toolbar does, how notes are stored, the escape rule)

- [ ] **Step 1: Run on the laptop:**
  - `npm run typecheck`, expecting no errors
  - `npm run test:unit`, expecting a pass
  - `npx playwright test`, expecting all pass (compare any failure against `main` before blaming the change)
- [ ] **Step 2: Run `npm run build`.** Expected: it succeeds. Note the bundle size change in the README section.
- [ ] **Step 3: Commit** with `docs: formatting notes`.
