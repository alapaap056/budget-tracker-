import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Database } from '../src/db/Database.js';
import { Category } from '../src/domain/Category.js';
import { CategoryRepository } from '../src/repositories/CategoryRepository.js';
import { TransactionRepository } from '../src/repositories/TransactionRepository.js';

function createRepositories() {
  const database = new Database(':memory:');
  database.initialize();
  return {
    database,
    categories: new CategoryRepository(database.connection),
    transactions: new TransactionRepository(database.connection),
  };
}

describe('Repositories', () => {
  test('repositories round-trip domain objects', () => {
    const { database, categories, transactions } = createRepositories();
    const food = categories.create({ name: 'Groceries', type: 'expense' });
    const salary = categories.create({ name: 'Wages', type: 'income' });
    assert.ok(food instanceof Category);

    transactions.create({
      categoryId: food.id,
      amountCents: 1250,
      date: '2026-12-02',
      note: 'Lunch',
    });
    transactions.create({
      categoryId: salary.id,
      amountCents: 500000,
      date: '2026-12-01',
    });

    assert.equal(transactions.findByMonth(2026, 12).length, 2);
    assert.equal(transactions.findByMonth(2026, 11).length, 0);
    assert.equal(transactions.findAll({ categoryId: food.id }).length, 1);
    assert.equal(categories.countTransactions(food.id), 1);
    database.close();
  });

  test('duplicate category name and type is rejected by the database', () => {
    const { database, categories } = createRepositories();
    categories.create({ name: 'Groceries', type: 'expense' });
    assert.throws(() => categories.create({ name: 'Groceries', type: 'expense' }));
    database.close();
  });

  test('findById returns null for a missing row', () => {
    const { database, categories, transactions } = createRepositories();
    assert.equal(categories.findById(999), null);
    assert.equal(transactions.findById(999), null);
    database.close();
  });
});
