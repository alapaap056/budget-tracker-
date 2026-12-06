import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, escapeHtml, shiftMonth, splitMonth } from '../src/public/js/format.js';

test('money formats integer cents as Philippine pesos', () => {
  const expected = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
    .format(1234.56);
  assert.equal(money(123456), expected);
});

test('escapeHtml escapes markup characters', () => {
  assert.equal(
    escapeHtml(`<a href="x">'&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
  );
  assert.equal(escapeHtml('Lunch'), 'Lunch');
});

test('shiftMonth crosses year boundaries', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-06', 0), '2026-06');
});

test('splitMonth returns numeric strings for the API path', () => {
  assert.deepEqual(splitMonth('2026-02'), { year: '2026', month: '2' });
});
