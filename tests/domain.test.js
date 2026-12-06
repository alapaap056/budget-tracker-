import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Category } from '../src/domain/Category.js';
import { Transaction } from '../src/domain/Transaction.js';
import { MonthlySummary } from '../src/domain/MonthlySummary.js';
import { ValidationError } from '../src/errors/ValidationError.js';

describe('Domain', () => {
  test('Category trims name and rejects empty name', () => {
    assert.equal(new Category({ name: '  Food  ', type: 'expense' }).name, 'Food');
    assert.throws(() => new Category({ name: '   ', type: 'expense' }), ValidationError);
  });

  test('Category rejects unknown type', () => {
    assert.throws(() => new Category({ name: 'Food', type: 'other' }), ValidationError);
  });

  test('Transaction rejects zero and negative amounts', () => {
    const base = { categoryId: 1, date: '2026-12-01' };
    assert.throws(() => new Transaction({ ...base, amountCents: 0 }), ValidationError);
    assert.throws(() => new Transaction({ ...base, amountCents: -5 }), ValidationError);
  });

  test('Transaction rejects invalid calendar date', () => {
    assert.throws(
      () => new Transaction({ categoryId: 1, amountCents: 100, date: '2026-02-30' }),
      ValidationError,
    );
  });

  test('Transaction accepts HH:MM time and rejects invalid time', () => {
    const base = { categoryId: 1, amountCents: 100, date: '2026-12-01' };
    assert.equal(new Transaction({ ...base, time: '09:30' }).time, '09:30');
    assert.equal(new Transaction(base).time, null);
    assert.throws(() => new Transaction({ ...base, time: '25:00' }), ValidationError);
  });

  test('MonthlySummary totals income, expenses, and balance', () => {
    const categories = [
      new Category({ id: 1, name: 'Salary', type: 'income' }),
      new Category({ id: 2, name: 'Food', type: 'expense' }),
    ];
    const transactions = [
      new Transaction({ categoryId: 1, amountCents: 500000, date: '2026-12-01' }),
      new Transaction({ categoryId: 2, amountCents: 1250, date: '2026-12-02' }),
      new Transaction({ categoryId: 2, amountCents: 750, date: '2026-12-03' }),
    ];
    const summary = new MonthlySummary({ month: '2026-12', transactions, categories }).toJSON();
    assert.equal(summary.incomeCents, 500000);
    assert.equal(summary.expenseCents, 2000);
    assert.equal(summary.balanceCents, 498000);
    assert.deepEqual(summary.byCategory, [
      { categoryId: 2, name: 'Food', type: 'expense', totalCents: 2000 },
      { categoryId: 1, name: 'Salary', type: 'income', totalCents: 500000 },
    ]);
  });
});
