import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Database } from '../src/db/Database.js';
import { CategoryRepository } from '../src/repositories/CategoryRepository.js';
import { TransactionRepository } from '../src/repositories/TransactionRepository.js';
import { CategoryService } from '../src/services/CategoryService.js';
import { TransactionService } from '../src/services/TransactionService.js';
import { SummaryService } from '../src/services/SummaryService.js';
import { ConflictError } from '../src/errors/ConflictError.js';
import { ValidationError } from '../src/errors/ValidationError.js';

function createServices() {
  const database = new Database(':memory:');
  database.initialize();
  const categories = new CategoryRepository(database.connection);
  const transactions = new TransactionRepository(database.connection);
  return {
    database,
    categories,
    transactions,
    categoryService: new CategoryService(categories, transactions),
    transactionService: new TransactionService(transactions, categories),
    summaryService: new SummaryService(transactions, categories),
  };
}

describe('Services', () => {
  test('duplicate category name and type throws ConflictError', () => {
    const { database, categoryService } = createServices();
    assert.throws(
      () => categoryService.create({ name: 'Food', type: 'expense' }),
      ConflictError,
    );
    database.close();
  });

  test('deleting a category with transactions throws ConflictError', () => {
    const { database, categoryService, transactionService } = createServices();
    const groceries = categoryService.create({ name: 'Groceries', type: 'expense' });
    transactionService.create({
      categoryId: groceries.id,
      amountCents: 1000,
      date: '2026-12-01',
    });
    assert.throws(() => categoryService.remove(groceries.id), ConflictError);
    database.close();
  });

  test('changing the type of a used category throws, renaming is allowed', () => {
    const { database, categoryService, transactionService } = createServices();
    const groceries = categoryService.create({ name: 'Groceries', type: 'expense' });
    transactionService.create({
      categoryId: groceries.id,
      amountCents: 1000,
      date: '2026-12-01',
    });
    assert.throws(
      () => categoryService.update(groceries.id, { name: 'Groceries', type: 'income' }),
      ConflictError,
    );
    const renamed = categoryService.update(groceries.id, {
      name: 'Market',
      type: 'expense',
    });
    assert.equal(renamed.name, 'Market');
    database.close();
  });

  test('creating a transaction with a missing category throws ValidationError', () => {
    const { database, transactionService } = createServices();
    assert.throws(
      () =>
        transactionService.create({
          categoryId: 9999,
          amountCents: 1000,
          date: '2026-12-01',
        }),
      ValidationError,
    );
    database.close();
  });

  test('summary rejects an invalid month', () => {
    const { database, summaryService } = createServices();
    assert.throws(() => summaryService.getMonthly(2026, 13), ValidationError);
    database.close();
  });

  test('summary totals a mixed month', () => {
    const { database, categoryService, transactionService, summaryService } =
      createServices();
    const wages = categoryService.create({ name: 'Wages', type: 'income' });
    const groceries = categoryService.create({ name: 'Groceries', type: 'expense' });
    transactionService.create({
      categoryId: wages.id,
      amountCents: 500000,
      date: '2026-12-01',
    });
    transactionService.create({
      categoryId: groceries.id,
      amountCents: 1250,
      date: '2026-12-02',
    });
    const summary = summaryService.getMonthly(2026, 12).toJSON();
    assert.equal(summary.incomeCents, 500000);
    assert.equal(summary.expenseCents, 1250);
    assert.equal(summary.balanceCents, 498750);
    database.close();
  });
});
