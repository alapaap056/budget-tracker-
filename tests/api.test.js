import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { Database } from '../src/db/Database.js';
import { CategoryRepository } from '../src/repositories/CategoryRepository.js';
import { TransactionRepository } from '../src/repositories/TransactionRepository.js';
import { CategoryService } from '../src/services/CategoryService.js';
import { TransactionService } from '../src/services/TransactionService.js';
import { SummaryService } from '../src/services/SummaryService.js';
import { CategoryController } from '../src/controllers/CategoryController.js';
import { TransactionController } from '../src/controllers/TransactionController.js';
import { SummaryController } from '../src/controllers/SummaryController.js';

async function createTestApp() {
  const database = new Database(':memory:');
  database.initialize();
  const categoryRepository = new CategoryRepository(database.connection);
  const transactionRepository = new TransactionRepository(database.connection);
  const app = createApp({
    categoryController: new CategoryController(
      new CategoryService(categoryRepository, transactionRepository),
    ),
    transactionController: new TransactionController(
      new TransactionService(transactionRepository, categoryRepository),
    ),
    summaryController: new SummaryController(
      new SummaryService(transactionRepository, categoryRepository),
    ),
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    server,
    database,
  };
}

function post(baseUrl, path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API', () => {
  test('POST /api/categories creates a category', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const response = await post(baseUrl, '/api/categories', {
      name: 'Books',
      type: 'expense',
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.name, 'Books');
    assert.equal(body.type, 'expense');
    assert.equal(typeof body.id, 'number');
  });

  test('POST /api/transactions rejects a zero amount', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const response = await post(baseUrl, '/api/transactions', {
      categoryId: 2,
      amountCents: 0,
      date: '2026-12-01',
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.type, 'ValidationError');
  });

  test('POST /api/transactions stores and returns a time', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const response = await post(baseUrl, '/api/transactions', {
      categoryId: 2,
      amountCents: 1000,
      date: '2026-12-01',
      time: '14:45',
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.time, '14:45');
  });

  test('POST /api/transactions rejects an unknown category', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const response = await post(baseUrl, '/api/transactions', {
      categoryId: 9999,
      amountCents: 1000,
      date: '2026-12-01',
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.type, 'ValidationError');
  });

  test('DELETE /api/categories returns 409 when transactions exist', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const categoryResponse = await post(baseUrl, '/api/categories', {
      name: 'Books',
      type: 'expense',
    });
    const category = await categoryResponse.json();
    await post(baseUrl, '/api/transactions', {
      categoryId: category.id,
      amountCents: 1000,
      date: '2026-12-01',
    });

    const response = await fetch(`${baseUrl}/api/categories/${category.id}`, {
      method: 'DELETE',
    });
    assert.equal(response.status, 409);
    const body = await response.json();
    assert.equal(body.error.type, 'ConflictError');
  });

  test('GET /api/summary/:year/:month returns monthly totals', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const wages = await (
      await post(baseUrl, '/api/categories', { name: 'Wages', type: 'income' })
    ).json();
    const groceries = await (
      await post(baseUrl, '/api/categories', { name: 'Groceries', type: 'expense' })
    ).json();
    await post(baseUrl, '/api/transactions', {
      categoryId: wages.id,
      amountCents: 500000,
      date: '2026-12-01',
    });
    await post(baseUrl, '/api/transactions', {
      categoryId: groceries.id,
      amountCents: 1250,
      date: '2026-12-02',
    });

    const response = await fetch(`${baseUrl}/api/summary/2026/12`);
    assert.equal(response.status, 200);
    const summary = await response.json();
    assert.equal(summary.incomeCents, 500000);
    assert.equal(summary.expenseCents, 1250);
    assert.equal(summary.balanceCents, 498750);
  });

  test('unknown route returns the error shape', async (t) => {
    const { baseUrl, server, database } = await createTestApp();
    t.after(() => {
      server.close();
      database.close();
    });

    const response = await fetch(`${baseUrl}/api/nope`);
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.error.type, 'NotFoundError');
  });
});
