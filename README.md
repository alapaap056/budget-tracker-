# Budget Tracker

A single-user budget tracker REST API built with Express and object-oriented
JavaScript. It records income and expense transactions, groups them by category,
and calculates monthly totals.

This project is a learning exercise in OOP. The design uses explicit layers,
dependency injection, and domain classes that do not depend on Express or SQL.

## Features

- Create, read, update, and delete categories.
- Create, read, update, and delete transactions.
- Record an optional time of day (`HH:MM`) with each transaction.
- Filter transactions by month and category.
- Monthly summary with income, expense, balance, and per-category totals.
- SQLite persistence with default categories seeded on first run.
- Typed errors mapped to consistent HTTP responses.

Out of scope: authentication, multiple users, budgets, alerts, and a web UI.

## Tech Stack

- Node.js 20+ with ES modules
- Express 4
- SQLite via `better-sqlite3`
- `node:test` for tests

## Getting Started

Install dependencies:

```bash
npm install
```

Optional: create a `.env` file. The server reads environment variables from the
process, so set them in your shell or use a tool such as `dotenv` if you add it.

```env
PORT=3000
DB_PATH=./data/budget.db
```

Start the server:

```bash
npm start
```

The database directory is created automatically. On first run the following
categories are inserted:

| Name | Type |
|---|---|
| Salary | income |
| Food | expense |
| Transport | expense |
| Entertainment | expense |

Run the tests:

```bash
npm test
```

## API

Base path: `/api`. All request and response bodies are JSON.

### Health

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Returns `{ "status": "ok" }` |

### Categories

| Method | Path | Description |
|---|---|---|
| GET | `/api/categories` | List all categories |
| GET | `/api/categories/:id` | Get one category |
| POST | `/api/categories` | Create a category |
| PUT | `/api/categories/:id` | Update a category |
| DELETE | `/api/categories/:id` | Delete a category |

Create request:

```json
{
  "name": "Books",
  "type": "expense"
}
```

`type` must be `income` or `expense`. Names are trimmed and limited to 60
characters. A category cannot be deleted, or have its type changed, while
transactions reference it.

### Transactions

| Method | Path | Description |
|---|---|---|
| GET | `/api/transactions` | List transactions |
| GET | `/api/transactions/:id` | Get one transaction |
| POST | `/api/transactions` | Create a transaction |
| PUT | `/api/transactions/:id` | Update a transaction |
| DELETE | `/api/transactions/:id` | Delete a transaction |

Query parameters for `GET /api/transactions`:

- `month` — `YYYY-MM`, for example `2026-12`
- `categoryId` — positive integer

Create request:

```json
{
  "categoryId": 2,
  "amountCents": 1250,
  "date": "2026-12-02",
  "time": "12:30",
  "note": "Lunch"
}
```

Amounts are integer cents, never floating point. Dates use `YYYY-MM-DD`.
Times use 24-hour `HH:MM` and default to the current local time when omitted.
The direction of a transaction comes from its category type, so it is not
stored on the transaction itself.

### Monthly Summary

| Method | Path | Description |
|---|---|---|
| GET | `/api/summary/:year/:month` | Totals for one month |

Example: `GET /api/summary/2026/12`

```json
{
  "month": "2026-12",
  "incomeCents": 500000,
  "expenseCents": 1250,
  "balanceCents": 498750,
  "byCategory": [
    {
      "categoryId": 2,
      "name": "Food",
      "type": "expense",
      "totalCents": 1250
    },
    {
      "categoryId": 1,
      "name": "Salary",
      "type": "income",
      "totalCents": 500000
    }
  ]
}
```

## Errors

Errors use one response shape:

```json
{
  "error": {
    "type": "ValidationError",
    "message": "amountCents must be a positive integer"
  }
}
```

| Type | Status | Cause |
|---|---|---|
| `ValidationError` | 400 | Invalid input |
| `NotFoundError` | 404 | Missing resource or route |
| `ConflictError` | 409 | Duplicate category, category in use, or type change with transactions |
| `InternalError` | 500 | Unexpected server error |

## Project Structure

```
src/
├── index.js                  composition root
├── app.js                    Express app factory and error middleware
├── db/
│   ├── Database.js           connection, schema setup, seed data
│   └── schema.sql            tables and indexes
├── domain/
│   ├── Category.js           category entity and validation
│   ├── Transaction.js        transaction entity and validation
│   └── MonthlySummary.js     totals calculation
├── repositories/
│   ├── CategoryRepository.js
│   └── TransactionRepository.js
├── services/
│   ├── CategoryService.js
│   ├── TransactionService.js
│   └── SummaryService.js
├── controllers/
│   ├── CategoryController.js
│   ├── TransactionController.js
│   └── SummaryController.js
├── routes/
│   ├── categoryRoutes.js
│   ├── transactionRoutes.js
│   └── summaryRoutes.js
└── errors/
    ├── AppError.js
    ├── ValidationError.js
    ├── NotFoundError.js
    └── ConflictError.js
```

Dependencies point downward:

```
routes -> controllers -> services -> repositories -> database
```

Domain classes are used by services and repositories, and never import Express
or the database.

## Design Notes

- **Encapsulation** — domain classes keep fields private and validate through
  constructors and update methods.
- **Single responsibility** — each layer has one job.
- **Procedural routes** — `src/routes/` exports plain functions that only map
  HTTP methods and paths. No classes or state in the route layer.
- **Dependency injection** — services receive repositories through constructors.
  `src/index.js` is the only place that builds concrete objects.
- **Composition over inheritance** — the error hierarchy is the only deliberate
  use of inheritance.
- **Money as integers** — all amounts are stored and returned in cents.
- **SQL boundary** — snake_case columns are mapped to camelCase domain objects
  inside repositories.

## Tests

The test suite uses `node:test` and an in-memory SQLite database for integration
tests. Tests are grouped into five suites:

- `Domain` — entity validation and summary math
- `Repositories` — SQL round-trips and row mapping
- `Services` — business rules and conflicts
- `API` — HTTP status codes and response shapes
- `Smoke` — health endpoint
