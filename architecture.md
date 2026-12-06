# Budget Tracker — Architecture

## 1. Purpose

A single-user budget tracker REST API built with Express and object-oriented
JavaScript. It records income and expense transactions, groups them by
category, and produces a monthly summary.

## 2. Scope

In scope:

- Categories with a type of `income` or `expense`.
- Transactions linked to one category.
- Monthly summary: total income, total expense, balance, and per-category totals.
- CRUD endpoints for categories and transactions.
- SQLite persistence.
- A seed of default categories on first run.

Out of scope:

- Authentication and multiple users.
- Server-rendered pages and frontend code.
- Budgets, alerts, recurring transactions, imports, reports beyond monthly summary.
- Currency conversion. Amounts are integer cents in one currency.

## 3. Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 20+ with ES modules (`"type": "module"`) |
| HTTP | Express 4 |
| Database | SQLite via `better-sqlite3` |
| Validation | Hand-written in domain classes |
| Tests | `node:test` with `assert` |
| Config | Environment variables (`PORT`, `DB_PATH`) |

No ORM, no TypeScript, no test framework. Each dependency must earn its place.

## 4. Layers

```
HTTP request
    |
    v
Route            matches method and path
    |
    v
Controller       parses input, calls service, sends JSON
    |
    v
Service          business rules, orchestration, transactions
    |
    v
Repository       SQL only, maps rows to domain objects
    |
    v
sqlite3          Database
```

Domain classes are plain JavaScript objects with validation and behavior. They
do not know about Express or SQL.

Routing is deliberately procedural. Files in `src/routes/` export plain
functions that map HTTP methods and paths to controller handlers. They hold no
state, define no classes, and contain no business logic. OOP begins at the
controller layer.

## 5. Directory layout

```
budget-tracker-oop/
├── architecture.md
├── package.json
├── .env.example
├── src/
│   ├── index.js                  composition root: builds objects, starts server
│   ├── app.js                    createApp(controllers): Express app factory
│   ├── db/
│   │   ├── Database.js           connection, schema setup, default seed
│   │   └── schema.sql            table and index definitions
│   ├── domain/
│   │   ├── Category.js           category entity and validation
│   │   ├── Transaction.js        transaction entity and validation
│   │   └── MonthlySummary.js     pure totals calculation
│   ├── repositories/
│   │   ├── CategoryRepository.js     category SQL and row mapping
│   │   └── TransactionRepository.js  transaction SQL, filters, month query
│   ├── services/
│   │   ├── CategoryService.js        uniqueness, delete and type-change rules
│   │   ├── TransactionService.js     category check, validation, storage
│   │   └── SummaryService.js         loads month, builds MonthlySummary
│   ├── controllers/
│   │   ├── CategoryController.js     parses category requests, sends JSON
│   │   ├── TransactionController.js  parses transaction requests, sends JSON
│   │   └── SummaryController.js      parses month, sends summary
│   ├── routes/
│   │   ├── categoryRoutes.js         /api/categories
│   │   ├── transactionRoutes.js      /api/transactions
│   │   └── summaryRoutes.js          /api/summary
│   └── errors/
│       ├── AppError.js               base error with statusCode and type
│       ├── ValidationError.js        400
│       ├── NotFoundError.js          404
│       └── ConflictError.js          409
└── tests/
    ├── domain.test.js            validation rules and summary totals
    └── api.test.js               in-memory database, HTTP integration
```

Imports only point downward: routes → controllers → services → repositories
→ database. Domain classes are imported by services and repositories, never by
the layers above them.

## 6. Domain model

### Category

| Field | Type | Rules |
|---|---|---|
| `id` | integer | Assigned by database |
| `name` | string | Trimmed, 1–60 characters, unique per type |
| `type` | string | `income` or `expense` |

Behavior: validate fields on construction and update. A category's type cannot
change once transactions reference it.

### Transaction

| Field | Type | Rules |
|---|---|---|
| `id` | integer | Assigned by database |
| `categoryId` | integer | Must reference an existing category |
| `amountCents` | integer | Greater than zero |
| `date` | string | ISO date `YYYY-MM-DD`, valid calendar date |
| `time` | string | Optional 24-hour `HH:MM` time |
| `note` | string | Optional, maximum 200 characters |

The direction of a transaction (money in or out) comes from its category type.
It is not stored a second time on the transaction.

### MonthlySummary

Pure value object built from a list of transactions and a month.

Output:

```json
{
  "month": "2026-12",
  "incomeCents": 0,
  "expenseCents": 0,
  "balanceCents": 0,
  "byCategory": [
    { "categoryId": 1, "name": "Salary", "type": "income", "totalCents": 0 }
  ]
}
```

The summary contains no database access. It receives data and computes totals.

## 7. Persistence

`Database` owns one `better-sqlite3` connection and exposes it to repositories.
On startup it creates tables if missing and seeds default categories when the
`categories` table is empty.

Schema:

```sql
CREATE TABLE IF NOT EXISTS categories (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  UNIQUE (name, type)
);

CREATE TABLE IF NOT EXISTS transactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  date        TEXT NOT NULL,
  time        TEXT,
  note        TEXT
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
```

Repositories return domain objects, never raw rows.

- `CategoryRepository`: `findAll`, `findById`, `create`, `update`, `delete`, `countTransactions`.
- `TransactionRepository`: `findAll(filters)`, `findById`, `create`, `update`, `delete`, `findByMonth(year, month)`.

Foreign keys are enabled with `PRAGMA foreign_keys = ON`.

## 8. Services

- `CategoryService` — validates uniqueness, blocks deletion while transactions exist, blocks changing the type of a category that already has transactions, coordinates repository calls.
- `TransactionService` — verifies the category exists, validates the transaction, and delegates storage.
- `SummaryService` — loads a month of transactions, builds `MonthlySummary`, returns the result.

Services throw typed errors. They never format HTTP responses.

## 9. HTTP API

Base path: `/api`.

### Categories

| Method | Path | Body | Result |
|---|---|---|---|
| GET | `/categories` | — | List of categories |
| GET | `/categories/:id` | — | One category or 404 |
| POST | `/categories` | `{ name, type }` | 201 with category |
| PUT | `/categories/:id` | `{ name, type }` | Updated category |
| DELETE | `/categories/:id` | — | 204, or 409 if in use |

### Transactions

| Method | Path | Body | Result |
|---|---|---|---|
| GET | `/transactions?month=YYYY-MM&categoryId=` | — | Filtered list |
| GET | `/transactions/:id` | — | One transaction or 404 |
| POST | `/transactions` | `{ categoryId, amountCents, date, time, note }` | 201 with transaction |
| PUT | `/transactions/:id` | Same as POST | Updated transaction |
| DELETE | `/transactions/:id` | — | 204 |

### Summary

| Method | Path | Result |
|---|---|---|
| GET | `/summary/:year/:month` | Monthly summary for that month |

### Response shape

Successful single-resource responses return the resource object directly.
Lists return a JSON array. Errors use one shape:

```json
{ "error": { "type": "ValidationError", "message": "amountCents must be greater than zero" } }
```

## 10. Error handling

Class hierarchy:

```
Error
└── AppError            statusCode, type
    ├── ValidationError 400
    ├── NotFoundError   404
    └── ConflictError   409
```

Each controller wraps async work in `try/catch` and calls `next(error)`. One
central error middleware maps `AppError` to its status code. Unknown errors
become `500` with a generic message; the stack is logged, never returned.

Validation lives in domain constructors and setters, so every path into the
model enforces the same rules.

## 11. OOP principles in use

- **Encapsulation** — domain classes keep fields private and expose validated
  getters and update methods.
- **Single responsibility** — routes, controllers, services, repositories, and
  domain objects each have one job.
- **OOP boundary** — the route layer stays procedural: exported functions only,
  no classes and no state. OOP starts at the controllers.
- **Composition over inheritance** — services receive repositories through
  constructors. The error hierarchy is the only deliberate inheritance.
- **Dependency injection** — the composition root constructs concrete objects
  and passes them in. Classes do not import singletons.
- **Polymorphism** — `AppError` subclasses share one interface and are handled
  uniformly by the error middleware.

## 12. Composition root

`src/index.js` is the only place that constructs concrete objects:

1. Create `Database` from `DB_PATH`.
2. Create repositories with the database.
3. Create services with the repositories.
4. Create controllers with the services.
5. Build the Express app with the controllers.
6. Start listening on `PORT`.

`app.js` exports a factory `createApp(controllers)` so tests can build an app
with test doubles or an in-memory database.

## 13. Testing strategy

- `tests/domain.test.js` — validation rules and `MonthlySummary` totals.
- `tests/api.test.js` — integration tests using an in-memory SQLite database
  (`:memory:`) and Node's built-in `fetch` against the app on an ephemeral port.
  No extra HTTP test dependency.

Minimum checks:

- Rejecting a negative or zero amount.
- Rejecting a transaction with a missing category.
- Summary totals matching a small fixed set of transactions.
- Deleting a category in use returning 409.

## 14. Conventions

- ES modules everywhere; no `require`.
- Private class fields with `#` where state should not leak.
- Integer cents for money; never floating point.
- ISO dates (`YYYY-MM-DD`), stored as text.
- camelCase in JavaScript, snake_case in SQL, mapped at the repository boundary.
- JSON responses use camelCase keys.
