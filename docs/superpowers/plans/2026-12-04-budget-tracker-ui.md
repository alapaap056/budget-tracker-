# Budget Tracker UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a three-page browser UI (Dashboard, Transactions, Categories) to the existing budget tracker API, served as static files by Express.

**Architecture:** Plain HTML/CSS/ES-module JavaScript under `src/public`, served by `express.static`. Each page has one module; `api.js` wraps fetch and errors, `format.js` holds pure formatting helpers.

**Tech Stack:** Express 4 static middleware, native HTML `<dialog>`, `node:test` with `assert`.

**Spec:** `docs/superpowers/specs/2026-12-04-budget-tracker-ui-design.md`

## Global Constraints

- ES modules only; no new dependencies; no build step.
- Money is integer cents; display via `Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })`.
- UI calls `/api/summary/:year/:month`, `/api/transactions`, `/api/categories` exactly as they exist.
- Server error shape: `{ error: { type, message } }`.
- All server-provided strings inserted into HTML pass through `escapeHtml`.
- PHP pesos, light theme, responsive to phone width.
- Existing tests must stay green.

## Review Focus

- Cents conversion uses `Math.round(value * 100)`; `"0.1"` becomes 10, not 9.
- Month navigation crosses year boundaries in both directions.
- A transaction whose category is absent renders "Unknown category", never crashes.
- `409` delete/type-change messages appear in the UI and the row/dialog stays usable.
- Zero categories disables adding a transaction and links to the Categories page.

---

### Task 1: Pure formatting helpers

**Files:**
- Create: `src/public/js/format.js`
- Test: `tests/format.test.js`

**Interfaces:**
- Produces: `money(cents) -> string`, `isoDate(iso) -> string`, `escapeHtml(value) -> string`, `currentMonth(now = new Date()) -> 'YYYY-MM'`, `shiftMonth(month, delta) -> 'YYYY-MM'`, `splitMonth(month) -> { year, month }` where `month` has no leading zero.

- [ ] **Step 1: Write failing tests**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, escapeHtml, shiftMonth, splitMonth } from '../src/public/js/format.js';

test('money formats integer cents as Philippine pesos', () => {
  const expected = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
    .format(1234.56);
  assert.equal(money(123456), expected);
});

test('escapeHtml escapes markup characters', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/format.test.js`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/public/js/format.js`**

Use a module-level `Intl.NumberFormat` for `money`; `escapeHtml` replaces `& < > " '` in that order via a map; `currentMonth` pads month; `shiftMonth` uses `new Date(year, month - 1 + delta, 1)` and pads; `splitMonth` splits and drops the leading zero from the month. `isoDate` returns `new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/format.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/public/js/format.js tests/format.test.js
git commit -m "feat: add UI formatting helpers"
```

---

### Task 2: Static serving and API client

**Files:**
- Modify: `src/app.js`
- Create: `src/public/js/api.js`
- Test: `tests/static.test.js`

**Interfaces:**
- Produces: `createApp({})` serves `/`, `/transactions.html`, `/categories.html`, `/css/styles.css`, `/js/*.js`.
- Produces: `request(path, { method, body })`, `ApiError`, `listCategories()`, `createCategory(data)`, `updateCategory(id, data)`, `deleteCategory(id)`, `listTransactions(filters)`, `createTransaction(data)`, `updateTransaction(id, data)`, `deleteTransaction(id)`, `getSummary(year, month)`.

- [ ] **Step 1: Write failing static test**

`tests/static.test.js` builds `createApp({})`, listens on port 0, and asserts `GET /` returns 200 with `text/html` and contains `Dashboard`; `GET /transactions.html` and `/categories.html` return 200.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/static.test.js`
Expected: FAIL, 404.

- [ ] **Step 3: Add static middleware to `src/app.js`**

Import `fileURLToPath` from `node:url`; before the 404 handler add:

```js
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
```

Create placeholder `index.html`, `transactions.html`, `categories.html` with the nav word `Dashboard` so the test can pass, and empty `css/styles.css`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/static.test.js`
Expected: PASS.

- [ ] **Step 5: Implement `src/public/js/api.js`**

`request` prefixes `/api`, sends JSON when a body is present, returns `null` for 204, and on non-2xx parses `error.message` into `new ApiError(message, status, type)`. Network failures throw `ApiError('Cannot reach server', 0, 'NetworkError')`. `listTransactions` builds the query only from provided `month` and `categoryId`.

- [ ] **Step 6: Commit**

```bash
git add src/app.js src/public tests/static.test.js
git commit -m "feat: serve UI statically and add API client"
```

---

### Task 3: Shared styles and navigation

**Files:**
- Create: `src/public/css/styles.css`
- Modify: `src/public/index.html`, `src/public/transactions.html`, `src/public/categories.html`

**Interfaces:**
- Produces: `.site-nav` header with links `index.html`, `transactions.html`, `categories.html`, the current page marked `aria-current="page"`.
- Produces: CSS classes `.cards`, `.card`, `.card-label`, `.card-value`, `.negative`, `.table-wrap`, `.data-table`, `.badge`, `.badge-income`, `.badge-expense`, `.bar-track`, `.bar-fill`, `.banner`, `.banner[hidden]`, `.empty-state`, `.dialog`, `.form-field`, `.actions`, `.page-main`.

- [ ] **Step 1: Write the three page shells**

Each page: `<!doctype html>`, `lang="en"`, viewport meta, link `css/styles.css`, `<header class="site-nav">` with an app name and the three links, `<main class="page-main">`, script `type="module"` for its module. Dashboard main holds month controls and summary containers; Transactions holds filters, table, dialog; Categories holds table, dialog. Give every element the page modules need the ids listed in Tasks 4–6.

- [ ] **Step 2: Write `css/styles.css`**

CSS custom properties for colors/spacing/radius; system font stack; light background. Cards stack on narrow screens and form a row at `min-width: 48rem`. `.table-wrap { overflow-x: auto }`. Bars: `.bar-track` full width, `.bar-fill` height 0.5rem with `background: var(--accent)`. Dialog styled with `::backdrop`. `.banner` red-tinted; `[hidden]` hides. Badges text plus background tint.

- [ ] **Step 3: Run the static tests**

Run: `node --test tests/static.test.js`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/public
git commit -m "feat: add page shells and shared styles"
```

---

### Task 4: Dashboard page

**Files:**
- Create: `src/public/js/dashboard.js`
- Modify: `src/public/index.html`

**Interfaces:**
- Consumes: `getSummary(year, month)` from `api.js`; `money`, `currentMonth`, `shiftMonth`, `splitMonth`, `escapeHtml` from `format.js`.
- Produces: ids `month-input`, `prev-month`, `next-month`, `income-total`, `expense-total`, `balance-total`, `income-table`, `expense-table`, `income-body`, `expense-body`, `empty-state`, `error-banner`.

- [ ] **Step 1: Implement `dashboard.js`**

On load: set `month-input.value = currentMonth()`, attach `change` on the input and click on prev/next (calling `shiftMonth`), then `load()`. `load()` sets the month input, fetches the summary, and renders. Cards use `money`; balance gets `.negative` when `< 0`. Split `byCategory` by type into the two `<tbody>`s; each row has escaped name, `money(totalCents)`, and a bar whose fill width is `Math.round(total / maxOfThatTable * 100) + '%'`. Hide a table when its rows are empty; show `empty-state` when both are empty. On failure, put the error message in `error-banner` and clear tables.

- [ ] **Step 2: Verify by hand**

Run: `npm start`, open `http://localhost:3000/`. Check current month loads, prev/next changes the month and data, a month with no rows shows the empty state, and the browser console has no errors. Stop the server.

- [ ] **Step 3: Commit**

```bash
git add src/public/index.html src/public/js/dashboard.js
git commit -m "feat: add dashboard page"
```

---

### Task 5: Transactions page and form dialog

**Files:**
- Create: `src/public/js/transactions.js`
- Modify: `src/public/transactions.html`

**Interfaces:**
- Consumes: `listCategories`, `listTransactions`, `createTransaction`, `updateTransaction`, `deleteTransaction`; `money`, `isoDate`, `currentMonth`, `splitMonth`, `escapeHtml`.
- Produces: ids `month-filter`, `category-filter`, `transaction-body`, `add-transaction`, `error-banner`, `empty-state`, `no-categories`, `transaction-dialog`, `transaction-form`, `transaction-amount`, `transaction-date`, `transaction-category`, `transaction-note`, `transaction-form-error`, `transaction-submit`, `transaction-cancel`, `transaction-title`.

- [ ] **Step 1: Implement the page**

State: `categories` array, `editingId` (null in create mode). `loadCategories()` fills `category-filter` with "All categories" and fills the dialog select with income/expense `optgroup`s. `loadTransactions()` reads both filters and renders rows: escaped `isoDate`, category name (or "Unknown category"), signed `money` (`+` income, `−` expense), escaped note, and Edit/Delete buttons carrying `data-id`. Delegate clicks on `transaction-body` for Edit/Delete. Delete uses `confirm()` then `deleteTransaction` and refresh. Add/Edit open the dialog: in create mode reset the form, set date to today, select the first category; in edit mode fill fields from the transaction (amount in pesos = `amountCents / 100`). Submit prevents default, computes `amountCents = Math.round(Number(amount) * 100)`, validates amount > 0 and category selected, then posts or puts. On success close the dialog and refresh; on failure show the message in `transaction-form-error` and keep it open. Disable submit while in flight. `loadCategories` drives the zero-category state: show `no-categories`, disable `add-transaction`. Dialog open/close moves focus.

- [ ] **Step 2: Verify by hand**

Add a transaction; edit its amount; confirm the dashboard total changes; delete it; filter by month and category; confirm the empty state. With an empty database, confirm Add is disabled and the Categories link works.

- [ ] **Step 3: Commit**

```bash
git add src/public/transactions.html src/public/js/transactions.js
git commit -m "feat: add transactions page and form"
```

---

### Task 6: Categories page

**Files:**
- Create: `src/public/js/categories.js`
- Modify: `src/public/categories.html`

**Interfaces:**
- Consumes: `listCategories`, `createCategory`, `updateCategory`, `deleteCategory`; `escapeHtml`.
- Produces: ids `category-body`, `add-category`, `error-banner`, `empty-state`, `category-dialog`, `category-form`, `category-name`, `category-type`, `category-form-error`, `category-submit`, `category-cancel`, `category-title`.

- [ ] **Step 1: Implement `categories.js`**

Load and render rows: escaped name, badge text `income`/`expense` with matching class, Edit/Delete buttons with `data-id`. Delegate row clicks. Delete confirms, calls the API, and on `409` shows "Category has transactions and cannot be deleted." in `error-banner`; otherwise refresh. Add/Edit open the dialog (reset or prefill name/type). Submit posts or puts; on a `409` show the server message in `category-form-error` and keep the dialog open. Show `empty-state` when the list is empty. Disable submit while in flight.

- [ ] **Step 2: Verify by hand**

Create a category; rename it; try changing the type of a category with transactions (expect the 409 message); try deleting it (expect the block message); delete an unused category.

- [ ] **Step 3: Commit**

```bash
git add src/public/categories.html src/public/js/categories.js
git commit -m "feat: add categories page"
```

---

### Task 7: Final verification

**Files:** none expected.

- [ ] **Step 1: Run the full suite**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 2: Manual checklist**

Run `npm start`, then check: dashboard month controls; add/edit/delete transaction; month and category filters; empty month; delete in-use category; type-change block; zero-category state; phone-width layout.

- [ ] **Step 3: Commit any fixes**

```bash
git add -A
git commit -m "chore: final UI verification"
```
