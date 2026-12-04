# Budget Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build a single-user budget tracker REST API with Express and OOP JavaScript, backed by SQLite.

**Architecture:** Layered OOP. Routes call controllers, controllers call services, services call repositories, repositories map SQLite rows to domain objects. One composition root wires concrete objects. Domain classes hold validation and summary logic.

**Tech Stack:** Node.js 26, ES modules, Express 4, SQLite, `node:test`.

**Spec:** `architecture.md`

## Global Constraints

- ES modules only (`"type": "module"`), no `require`.
- Money is integer cents. Never floating point.
- Dates are ISO `YYYY-MM-DD` text.
- Single user, no authentication.
- camelCase in JavaScript and JSON; snake_case in SQL.
- Domain classes never import Express or the database.
- Validation errors return `400`, missing resources `404`, conflicts `409`.
- Error response shape: `{ "error": { "type": "...", "message": "..." } }`.

## Review Focus

- Zero or negative `amountCents` rejected on create and update.
- Missing or non-integer `categoryId` rejected before insert.
- Invalid calendar dates such as `2026-02-30` rejected.
- Category deletion while transactions exist returns `409`.
- Summary totals stay correct with mixed income and expense categories.

---

### Task 1: Project skeleton and test harness

**Files:**
- Create: `package.json`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `src/app.js`
- Create: `src/index.js`
- Test: `tests/smoke.test.js`

**Interfaces:**
- Produces: `createApp(deps)` returns an Express app. `deps` has optional controller objects; app exposes `GET /health`.
- Produces: `src/index.js` starts the server when run directly.

- [x] **Step 1: Create `package.json`**

```json
{
  "name": "budget-tracker-oop",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node src/index.js",
    "test": "node --test"
  },
  "dependencies": {
    "better-sqlite3": "^13.2.0",
    "express": "^4.22.3"
  }
}
```

- [x] **Step 2: Install dependencies**

Run: `npm install`
Expected: exit code 0.

- [x] **Step 3: Create `.env.example` and `.gitignore`**

`.env.example`:

```
PORT=3000
DB_PATH=./data/budget.db
```

`.gitignore`:

```
node_modules/
data/
.env
```

- [x] **Step 4: Write the failing smoke test**

`tests/smoke.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('GET /health returns ok', async () => {
  const server = createApp({}).listen(0);
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
  server.close();
});
```

- [x] **Step 5: Run test to verify it fails**

Run: `npm test`
Expected: FAIL, cannot find `src/app.js`.

- [x] **Step 6: Implement `src/app.js`**

```js
import express from 'express';

export function createApp({ categoryController, transactionController, summaryController } = {}) {
  const app = express();
  app.use(express.json());
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  return app;
}
```

- [x] **Step 7: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [x] **Step 8: Create `src/index.js` placeholder**

```js
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
createApp({}).listen(port, () => {
  console.log(`Budget tracker listening on port ${port}`);
});
```

- [x] **Step 9: Initialize git and commit**

```bash
git init
git add package.json package-lock.json .env.example .gitignore src/app.js src/index.js tests/smoke.test.js
git commit -m "chore: project skeleton and health endpoint"
```

---

### Task 2: Errors and domain model

**Files:**
- Create: `src/errors/AppError.js`
- Create: `src/errors/ValidationError.js`
- Create: `src/errors/NotFoundError.js`
- Create: `src/errors/ConflictError.js`
- Create: `src/domain/Category.js`
- Create: `src/domain/Transaction.js`
- Create: `src/domain/MonthlySummary.js`
- Test: `tests/domain.test.js`

**Interfaces:**
- Produces: `new AppError(message, statusCode, type)`, subclasses with fixed status codes.
- Produces: `new Category({ id, name, type })`, `category.update({ name, type })`, `category.toJSON()`.
- Produces: `new Transaction({ id, categoryId, amountCents, date, note })`, `transaction.update(data)`, `transaction.toJSON()`.
- Produces: `new MonthlySummary({ month, transactions, categories })`, getters `month`, `incomeCents`, `expenseCents`, `balanceCents`, `byCategory`, `toJSON()`.

- [x] **Step 1: Write failing domain tests**

`tests/domain.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Category } from '../src/domain/Category.js';
import { Transaction } from '../src/domain/Transaction.js';
import { MonthlySummary } from '../src/domain/MonthlySummary.js';
import { ValidationError } from '../src/errors/ValidationError.js';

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
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, modules not found.

- [x] **Step 3: Implement error classes**

`src/errors/AppError.js`:

```js
export class AppError extends Error {
  constructor(message, statusCode = 500, type = 'AppError') {
    super(message);
    this.name = type;
    this.statusCode = statusCode;
    this.type = type;
  }
}
```

`ValidationError.js`, `NotFoundError.js`, `ConflictError.js` extend `AppError` with status `400`, `404`, `409` and matching type names.

- [x] **Step 4: Implement `Category`**

Rules: trimmed name 1–60 chars, type `income` or `expense`. `update` applies the same validation. `toJSON` returns `{ id, name, type }`.

- [x] **Step 5: Implement `Transaction`**

Rules: `categoryId` positive integer, `amountCents` positive integer, `date` matches `YYYY-MM-DD` and round-trips through `Date` (rejects `2026-02-30`), `note` optional trimmed string up to 200 chars (empty becomes `null`). `toJSON` returns camelCase fields.

- [x] **Step 6: Implement `MonthlySummary`**

Group transaction totals by `categoryId`. Build `byCategory` from categories that appear in the transactions, sorted by `type` then `name`. `balanceCents = incomeCents - expenseCents`.

- [x] **Step 7: Run tests to verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add src/errors src/domain tests/domain.test.js
git commit -m "feat: domain model and typed errors"
```

---

### Task 3: Database and repositories

**Files:**
- Create: `src/db/Database.js`
- Create: `src/db/schema.sql`
- Create: `src/repositories/CategoryRepository.js`
- Create: `src/repositories/TransactionRepository.js`
- Test: `tests/repositories.test.js`

**Interfaces:**
- Produces: `new Database(path)`; `database.initialize()`; `database.connection`; `database.close()`.
- Produces: `new CategoryRepository(db)` with `findAll`, `findById`, `findByNameAndType`, `create`, `update`, `delete`, `countTransactions`.
- Produces: `new TransactionRepository(db)` with `findAll(filters)`, `findById`, `create`, `update`, `delete`, `findByMonth(year, month)`, `existsByCategory(categoryId)`.

- [x] **Step 1: Write failing repository tests**

`tests/repositories.test.js` uses `new Database(':memory:')`, initializes it, and asserts:

```js
test('repositories round-trip domain objects', () => {
  const db = new Database(':memory:');
  db.initialize();
  const categories = new CategoryRepository(db.connection);
  const transactions = new TransactionRepository(db.connection);

  const food = categories.create({ name: 'Food', type: 'expense' });
  const salary = categories.create({ name: 'Salary', type: 'income' });
  assert.ok(food instanceof Category);

  transactions.create({ categoryId: food.id, amountCents: 1250, date: '2026-12-02', note: 'Lunch' });
  transactions.create({ categoryId: salary.id, amountCents: 500000, date: '2026-12-01' });

  assert.equal(transactions.findByMonth(2026, 12).length, 2);
  assert.equal(transactions.findByMonth(2026, 11).length, 0);
  assert.equal(categories.countTransactions(food.id), 1);
  db.close();
});
```

Also assert duplicate `(name, type)` insert throws, and `findById` of a missing row returns `null`.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, modules not found.

- [x] **Step 3: Create `src/db/schema.sql`**

Use the schema from `architecture.md` section 7: `categories` with `UNIQUE (name, type)`, `transactions` with foreign key and positive amount check, plus the two indexes.

- [x] **Step 4: Implement `Database`**

Create parent directory for file paths unless path is `:memory:`. Open the connection, run `PRAGMA foreign_keys = ON`, execute `schema.sql`, and seed `Salary/income`, `Food/expense`, `Transport/expense`, `Entertainment/expense` only when `categories` is empty.

- [x] **Step 5: Implement repositories**

Use prepared statements. Map every row through `new Category({...})` or `new Transaction({...})`. Convert `amount_cents` to `amountCents` and `category_id` to `categoryId` at this boundary. `findAll` accepts optional `{ month, categoryId }` filters.

- [x] **Step 6: Run tests to verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add src/db src/repositories tests/repositories.test.js
git commit -m "feat: sqlite database and repositories"
```

---

### Task 4: Services

**Files:**
- Create: `src/services/CategoryService.js`
- Create: `src/services/TransactionService.js`
- Create: `src/services/SummaryService.js`
- Test: `tests/services.test.js`

**Interfaces:**
- Produces: `new CategoryService(categoryRepository, transactionRepository)` with `list()`, `get(id)`, `create(data)`, `update(id, data)`, `remove(id)`.
- Produces: `new TransactionService(transactionRepository, categoryRepository)` with `list(filters)`, `get(id)`, `create(data)`, `update(id, data)`, `remove(id)`.
- Produces: `new SummaryService(transactionRepository, categoryRepository)` with `getMonthly(year, month)` returning `MonthlySummary`.

- [x] **Step 1: Write failing service tests**

Cover:

- Duplicate category name and type throws `ConflictError`.
- Deleting a category with transactions throws `ConflictError`.
- Changing a used category's type throws `ConflictError`; renaming it is allowed.
- Creating a transaction with a missing category throws `ValidationError`.
- `SummaryService.getMonthly(2026, 13)` throws `ValidationError`.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, modules not found.

- [x] **Step 3: Implement `CategoryService`**

`get` and `remove` throw `NotFoundError` when absent. `create` and `update` check `findByNameAndType` and throw `ConflictError` on duplicates. `update` blocks a type change when `countTransactions(id) > 0`. `remove` blocks deletion when transactions exist.

- [x] **Step 4: Implement `TransactionService`**

`create` and `update` verify the category exists with `categoryRepository.findById`; otherwise throw `ValidationError('categoryId does not reference an existing category')`. Missing transaction ids throw `NotFoundError`.

- [x] **Step 5: Implement `SummaryService`**

Validate integer year and month 1–12. Format month as `YYYY-MM`. Load transactions with `findByMonth` and all categories with `findAll`, then return `new MonthlySummary(...)`.

- [x] **Step 6: Run tests to verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add src/services tests/services.test.js
git commit -m "feat: services with business rules"
```

---

### Task 5: Controllers, routes, and composition root

**Files:**
- Create: `src/controllers/CategoryController.js`
- Create: `src/controllers/TransactionController.js`
- Create: `src/controllers/SummaryController.js`
- Create: `src/routes/categoryRoutes.js`
- Create: `src/routes/transactionRoutes.js`
- Create: `src/routes/summaryRoutes.js`
- Modify: `src/app.js`
- Modify: `src/index.js`
- Test: `tests/api.test.js`

**Interfaces:**
- Consumes: services from Task 4 and `createApp` from Task 1.
- Produces: mounted routes `/api/categories`, `/api/transactions`, `/api/summary`.

- [x] **Step 1: Write failing API tests**

`tests/api.test.js` builds an in-memory stack:

```js
const database = new Database(':memory:');
database.initialize();
const categoryRepository = new CategoryRepository(database.connection);
const transactionRepository = new TransactionRepository(database.connection);
const categoryService = new CategoryService(categoryRepository, transactionRepository);
const transactionService = new TransactionService(transactionRepository, categoryRepository);
const summaryService = new SummaryService(transactionRepository, categoryRepository);
const app = createApp({
  categoryController: new CategoryController(categoryService),
  transactionController: new TransactionController(transactionService),
  summaryController: new SummaryController(summaryService),
});
const server = app.listen(0);
```

Tests:

- `POST /api/categories` returns `201` and the category.
- `POST /api/transactions` with amount `0` returns `400`.
- `POST /api/transactions` with unknown category returns `400`.
- `DELETE` a category in use returns `409`.
- `GET /api/summary/2026/12` returns correct totals.
- Unknown route returns `404` with the error shape.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, controllers or routes not found.

- [x] **Step 3: Implement controllers**

Each controller is a class taking one service in its constructor. Handlers are arrow-function class fields so `this` stays bound. Parse `req.params` and `req.body`, call the service, send `200`/`201`/`204`, and forward errors with `next(error)`.

- [x] **Step 4: Implement route factories**

Each module exports `createCategoryRoutes(controller)`, `createTransactionRoutes(controller)`, and `createSummaryRoutes(controller)` using `express.Router()`. Map the endpoints listed in `architecture.md` section 9.

- [x] **Step 5: Update `src/app.js`**

Mount routes when their controller is present, add a catch-all 404 handler, and add the central error middleware mapping `AppError` to `{ error: { type, message } }` with its status code. Unknown errors log and return `500`.

- [x] **Step 6: Update `src/index.js`**

Construct `Database` from `DB_PATH`, initialize it, build repositories, services, controllers, and the app, then listen on `PORT`. This is the only composition root.

- [x] **Step 7: Run tests to verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add src tests/api.test.js
git commit -m "feat: http api and composition root"
```

---

### Task 6: Final verification

**Files:**
- Modify: `architecture.md` only if implementation deviated.

- [x] **Step 1: Run the full test suite**

Run: `npm test`
Expected: all tests pass.

- [x] **Step 2: Start the server and smoke-test manually**

Run: `npm start` in one terminal, then:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/categories
```

Expected: health returns `{ "status": "ok" }`; categories returns the seeded list.

- [x] **Step 3: Commit any remaining changes**

```bash
git add -A
git commit -m "chore: final verification"
```
