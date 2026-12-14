// The note format (src/lib/rich.ts): plain text with small marks for headings and styles.
// Run with Node, not Playwright: npm run test:unit

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromEditor, parse, plain, serialize, toEditor, type Block } from '../src/lib/rich.ts';

test('plain text round trips', () => {
  for (const s of ['', 'one', 'a\n\nb\n', '  spaced  \nx', 'a =', '= b', 'C:\\path\\', '* item']) assert.equal(serialize(parse(s)), s);
});

test('marks parse', () => {
  assert.deepEqual(parse('# Title\n**b** __i__ ++u++ ==h=='), [
    { kind: 'h1', runs: [{ text: 'Title' }] },
    {
      kind: 'p',
      runs: [
        { text: 'b', bold: true },
        { text: ' ' },
        { text: 'i', italic: true },
        { text: ' ' },
        { text: 'u', underline: true },
        { text: ' ' },
        { text: 'h', highlight: true },
      ],
    },
  ]);
  assert.deepEqual(parse('## Small')[0], { kind: 'h2', runs: [{ text: 'Small' }] });
});

test('nested marks', () => {
  assert.deepEqual(parse('**==x==**')[0].runs, [{ text: 'x', bold: true, highlight: true }]);
  assert.equal(serialize(parse('**==x==**')), '**==x==**');
});

test('literal marks round trip', () => {
  for (const s of ['2 * 3 = 6', 'snake_case __init__', 'a == b', 'c++ code', '# not a heading', 'back\\slash', '**', '*x*']) {
    const text = serialize([{ kind: 'p', runs: [{ text: s }] }]);
    assert.deepEqual(parse(text), [{ kind: 'p', runs: [{ text: s }] }], `${s} stored as ${text}`);
  }
});

test('unclosed marks are literal', () => {
  assert.deepEqual(parse('**open')[0].runs, [{ text: '**open' }]);
});

test('plain strips', () => {
  assert.equal(plain('## Hi\n**da**mn ==x=='), 'Hi\ndamn x');
  assert.equal(plain('2 \\* 3'), '2 * 3');
  assert.equal(plain('Prayed and read the Bible.'), 'Prayed and read the Bible.');
});

test('styles that change mid-word serialize and come back', () => {
  const blocks: Block[] = [{ kind: 'p', runs: [{ text: 'a', bold: true }, { text: 'b', bold: true, italic: true }, { text: 'c' }] }];
  assert.deepEqual(parse(serialize(blocks)), blocks);
});

test('editor round trip', () => {
  for (const s of ['# T\n**b**\n\nx', '', 'plain\n## h']) assert.deepEqual(fromEditor(toEditor(parse(s))), parse(s));
});

test('any styled text survives saving and reading back (random)', () => {
  const chars = ['a', ' ', '*', '_', '+', '=', '\\', '#', 'b'];
  let seed = 7;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  for (let t = 0; t < 30000; t++) {
    const runs = Array.from({ length: 1 + rand(4) }, () => {
      const run: Record<string, unknown> = { text: Array.from({ length: 1 + rand(5) }, () => chars[rand(chars.length)]).join('') };
      for (const m of ['bold', 'italic', 'underline', 'highlight']) if (rand(2)) run[m] = true;
      return run;
    });
    const kind = (['p', 'h1', 'h2'] as const)[rand(3)];
    const want = fromEditor(toEditor([{ kind, runs } as unknown as Block])); // merged the way the editor gives them
    const text = serialize(want);
    assert.deepEqual(parse(text), want, `stored as ${JSON.stringify(text)}`);
    assert.equal(plain(text), want[0].runs.map((r) => r.text).join(''));
  }
});
