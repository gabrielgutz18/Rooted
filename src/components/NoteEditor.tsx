// The note box: a small notes-app editor (TipTap). Text size (normal, heading, small heading),
// bold, italic, underline and highlight, shown as they're written. Its value is the note's
// text with marks (src/lib/rich.ts), so everything that keeps or reads notes stays plain text.

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import { fromEditor, parse, serialize, toEditor } from '../lib/rich';
import { useT } from '../lib/i18n';
import './note-editor.css';

export interface NoteEditorHandle {
  /** Puts the cursor at the end, scrolled into view (after a verse is added). */
  focusEnd(): void;
}

interface Props {
  value: string;
  onChange(text: string): void;
  maxLength: number;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
}

/** Refuses a change that would make the stored note longer than `max`. */
const MaxLength = (max: number) =>
  Extension.create({
    name: 'maxLength',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          filterTransaction: (tr) => !tr.docChanged || serialize(fromEditor(tr.doc.toJSON())).length <= max,
        }),
      ];
    },
  });

export const NoteEditor = forwardRef<NoteEditorHandle, Props>(function NoteEditor(
  { value, onChange, maxLength, placeholder, label, autoFocus },
  ref,
) {
  const t = useT();
  /** the text the editor last gave out (or was given), so outside changes can be told apart */
  const last = useRef(value);
  const change = useRef(onChange);
  change.current = onChange;

  const extensions = useMemo(
    () => [
      // only what notes can keep: no lists, quotes, code, links, strike or rules
      StarterKit.configure({
        heading: { levels: [1, 2] },
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        listKeymap: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: false,
        dropcursor: false,
        gapcursor: false,
        trailingNode: false,
      }),
      Highlight.configure({ multicolor: false }),
      MaxLength(maxLength),
    ],
    [maxLength],
  );

  const editor = useEditor({
    extensions,
    content: toEditor(parse(value)),
    // typed or pasted **, ==, # stay as typed: formatting comes from the toolbar and shortcuts
    enableInputRules: false,
    enablePasteRules: false,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        class: 'note-editor-input',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor }) => {
      const text = serialize(fromEditor(editor.getJSON()));
      if (text === last.current) return;
      last.current = text;
      change.current(text);
    },
  });

  // a change from outside (a verse added, the box emptied after saving, a draft brought back)
  useEffect(() => {
    if (!editor || value === last.current) return;
    last.current = value;
    editor.commands.setContent(toEditor(parse(value)), { emitUpdate: false });
  }, [editor, value]);

  useImperativeHandle(ref, () => ({
    focusEnd() {
      editor?.chain().focus('end').scrollIntoView().run();
      const el = editor?.view.dom;
      if (el) el.scrollTop = el.scrollHeight;
    },
  }));

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      size: e?.isActive('heading', { level: 1 }) ? 'h1' : e?.isActive('heading', { level: 2 }) ? 'h2' : 'p',
      bold: !!e?.isActive('bold'),
      italic: !!e?.isActive('italic'),
      underline: !!e?.isActive('underline'),
      highlight: !!e?.isActive('highlight'),
      empty: e ? e.isEmpty : !value,
    }),
  });

  const styles = [
    { key: 'bold', label: t.fmtBold, glyph: 'B', run: () => editor?.chain().focus().toggleBold().run() },
    { key: 'italic', label: t.fmtItalic, glyph: 'I', run: () => editor?.chain().focus().toggleItalic().run() },
    { key: 'underline', label: t.fmtUnderline, glyph: 'U', run: () => editor?.chain().focus().toggleUnderline().run() },
    { key: 'highlight', label: t.fmtHighlight, glyph: '', run: () => editor?.chain().focus().toggleHighlight().run() },
  ] as const;

  return (
    <div className="note-editor">
      <div className="note-editor-bar" role="toolbar" aria-label={t.fmtToolbar}>
        <select
          className="note-editor-size"
          aria-label={t.fmtSize}
          value={state?.size ?? 'p'}
          onChange={(e) => {
            const c = editor?.chain().focus();
            if (!c) return;
            if (e.target.value === 'p') c.setParagraph().run();
            else c.setHeading({ level: e.target.value === 'h1' ? 1 : 2 }).run();
          }}
        >
          <option value="p">{t.fmtNormal}</option>
          <option value="h1">{t.fmtHeading}</option>
          <option value="h2">{t.fmtSmallHeading}</option>
        </select>
        {styles.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`note-editor-btn is-${s.key}`}
            aria-label={s.label}
            title={s.label}
            aria-pressed={!!state?.[s.key]}
            // keep the selection in the note while the button is pressed
            onMouseDown={(e) => e.preventDefault()}
            onClick={s.run}
          >
            {s.glyph || <span className="note-editor-marker" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="note-editor-box">
        {state?.empty && (
          <div className="note-editor-placeholder" aria-hidden="true">
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
});
