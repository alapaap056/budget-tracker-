# Budget Tracker UI — Design

## 1. Purpose

Add a browser interface to the existing single-user budget tracker REST API so a
person can review a month, manage transactions, and manage categories without
calling the API by hand.

The backend, its domain rules, and its data model are unchanged. The only
backend edit is serving the static files.

## 2. Scope

In scope:

- Dashboard for a selected month: income, expense, and balance cards; per-category
  totals split into income and expense tables with inline bars.
- Transactions page: month and category filters, list, add, edit, delete.
- Categories page: list with type badges, add, edit, delete.
- Shared navigation between the three pages.
- Static assets served by the existing Express app.
- PHP peso display for amounts stored as integer cents.

Out of scope:

- Authentication, multiple users, themes, dark mode.
- Charts from a library; only CSS bars.
- Recent-transactions list on the dashboard.
- Pagination, search, exports, budgets, recurring transactions.
- Build tooling, frameworks, or new npm dependencies.
- Backend/API changes beyond the static middleware.

## 3. Decisions

| Decision | Choice | Reason |
|---|---|---|
| Delivery | Static HTML/CSS/JS served by Express | No build step, no dependency, matches project rule that dependencies earn their place |
| Page model | Three separate HTML pages | No router state; each page fetches only its data |
| Code structure | Per-page ES modules plus shared `api.js` and `format.js` | Small, traceable files |
| Money | `Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })` on cents / 100 | User selected Philippine pesos |
| Category totals | Tables with inline CSS bars | No chart dependency |
| Recent transactions | Not on the dashboard | Transactions page already covers it |
| Forms | Native `<dialog>` modal | Built into the platform, no library |
| Category deletion | Blocked while transactions exist | Safer than cascade; backend already enforces it |
| Category type change | Blocked once transactions exist | Backend already enforces it; UI surfaces the error |

## 4. Architecture

The browser loads static files from `src/public`. Page modules call the existing
JSON API under `/api`. No server rendering and no shared session state.

```
Browser page module
  -> api.js (fetch + error parsing)
  -> Express /api routes (unchanged)
  -> services -> repositories -> SQLite
```

`src/app.js` gains one middleware before the 404 catch-all:

```js
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
```

Static mounting is unconditional so tests can load pages with `createApp({})`.

No API changes. The UI uses these real endpoints:

- `GET /api/summary/:year/:month`
- `GET /api/transactions?month=YYYY-MM&categoryId=`
- `GET|POST /api/transactions`
- `PUT|DELETE /api/transactions/:id`
- `GET|POST /api/categories`
- `PUT|DELETE /api/categories/:id`

## 5. Files

```
src/public/
├── index.html          dashboard
├── transactions.html
├── categories.html
├── css/styles.css      shared styles: nav, cards, tables, bars, dialog, badges
└── js/
    ├── api.js          request(), ApiError, resource wrappers
    ├── format.js       money, isoDate, escapeHtml, month helpers
    ├── dashboard.js
    ├── transactions.js
    └── categories.js
```

Tests:

```
tests/format.test.js
tests/static.test.js
```

`src/app.js` is modified; all existing API, domain, repository, and service
tests remain untouched and must keep passing.

## 6. Shared modules

### api.js

- `request(path, { method = 'GET', body })` calls `/api` + path.
- Returns parsed JSON, or `null` for `204`.
- Non-2xx responses parse the standard `{ error: { type, message } }` shape and
  throw `ApiError` with `type`, `message`, and `status`.
- Network failure or unparseable body throws `ApiError` with a generic
  "Cannot reach server" message.
- Wrappers: `listCategories`, `createCategory`, `updateCategory`,
  `deleteCategory`, `listTransactions`, `createTransaction`,
  `updateTransaction`, `deleteTransaction`, `getSummary`.

### format.js

- `money(cents)` — integer cents to a PHP currency string.
- `isoDate(iso)` — `YYYY-MM-DD` to a readable local date.
- `escapeHtml(value)` — escape `& < > " '` before insertion into markup.
- `currentMonth()` — local `YYYY-MM`.
- `shiftMonth(month, delta)` — accepts and returns `YYYY-MM`, crosses year
  boundaries correctly.
- `splitMonth(month)` — returns `{ year, month }` without leading zero for the
  API path.

### Rendering style

Page modules build markup with template literals and `escapeHtml` for every
server-provided value. Event handlers are attached after insertion or through
delegation. No global state beyond the page module's local variables.

## 7. Pages

### Dashboard (`index.html`)

- Header: app name and navigation links to the other two pages.
- Month control: native `<input type="month">`, previous and next buttons.
  Default is the current month.
- On month change, fetch `GET /api/summary/:year/:month`.
- Three cards: total income, total expense, balance (`incomeCents -
  expenseCents`). Negative balance uses the danger color.
- Two tables: income categories and expense categories. Each row shows category
  name, formatted total, and an inline bar whose width is `total / max total in
  that table`.
- A table with no rows is hidden. If both tables are empty, show one empty-state
  line for the month.
- Top-level error banner on fetch failure.

### Transactions (`transactions.html`)

- Header and navigation.
- Filters: month input (default current month) and category select with an
  "All categories" option.
- Load categories once on page load; load transactions with
  `GET /api/transactions?month=...&categoryId=...` on each filter change.
- Table columns: date, category, amount, note, actions.
  - Amount is signed by the category type: income `+`, expense `−`.
  - Category name and type come from the category list keyed by `categoryId`.
  - Actions: Edit and Delete.
- "Add transaction" opens the form dialog in create mode. Edit opens it
  prefilled. Delete asks for browser confirmation, then refreshes the list.
- If no categories exist: show a banner "Create a category first", link to the
  categories page, and disable "Add transaction".
- Filter-aware empty state when the request returns no rows.
- Top-level error banner on fetch failure.

### Transaction form dialog

- Native `<dialog>` containing labels for amount, date, category, and note.
- Amount is entered in pesos and converted with `Math.round(value * 100)`;
  values that are empty, non-numeric, or `<= 0` are rejected before sending.
- Date defaults to today, uses `<input type="date">`, and is required.
- Category select groups options into income and expense `optgroup`s. In create
  mode the first category in the list is selected; the user may change it.
- Note is optional, trimmed, maximum 200 characters.
- Submit sends `{ categoryId, amountCents, date, note }`, via `POST
  /api/transactions` in create mode or `PUT /api/transactions/:id` in edit mode.
- Server errors render inside the dialog; the dialog stays open.
- On success the dialog closes, the list refreshes, and focus returns to the
  button that opened it.
- Submit button is disabled while the request is in flight.

### Categories (`categories.html`)

- Header and navigation.
- Table columns: name, type badge, actions.
- "Add category" opens the category dialog in create mode. Edit opens it
  prefilled. Delete asks for confirmation, then refreshes the list.
- Category dialog fields: name and type. Type is a select with `income` and
  `expense`.
- Duplicate `(name, type)` returns `409`; the server message is shown in the
  dialog.
- Deleting a category that has transactions returns `409`; show "Category has
  transactions and cannot be deleted." and keep the row.
- Changing the type of a used category returns `409`; show the server message in
  the dialog.
- Empty state when no categories exist, with the add action visible.
- Top-level error banner on fetch failure.

## 8. Error handling

- All requests go through `api.js`; page code catches `ApiError`.
- List and dashboard failures show a dismissable banner at the top of the page.
- Form failures show a message inside the open dialog.
- UI messages prefer the server's `message` for `400` and `409` responses;
  use a generic message for network and `500` failures.
- Buttons that trigger a request are disabled until it settles, preventing
  double submission.
- No optimistic UI; the page reflects what the server returns.

## 9. Accessibility

- Every input has a visible `<label>`.
- Tables use `<thead>` and `<th scope="col">`.
- Dialogs use `<dialog>` with an accessible name and move focus into the first
  field on open; focus returns to the opener on close.
- Error banners use `role="alert"` or `aria-live="polite"`.
- Type badges include text, not color alone.
- Navigation marks the current page with `aria-current="page"`.
- Keyboard operation only; no drag or hover-only actions.

## 10. Styling

- One stylesheet with CSS custom properties for colors, spacing, and radius.
- Light theme only.
- Responsive down to phone width: cards stack, tables scroll horizontally
  inside a wrapper rather than overflowing the page.
- Inline bars use a track div and a fill div; width set through a style
  property; the numeric amount is always present as text.

## 11. Testing

Automated:

- `tests/format.test.js`
  - `money(123456)` equals the PHP formatting produced by the same `Intl`
    call (compare against a locally constructed formatter to avoid locale
    assumptions).
  - `escapeHtml` escapes all five characters and leaves plain text alone.
  - `shiftMonth('2026-01', -1)` returns `2025-12`;
    `shiftMonth('2026-12', 1)` returns `2027-01`.
  - `splitMonth('2026-02')` returns `{ year: '2026', month: '2' }`.
- `tests/static.test.js`
  - `createApp({})` serves `/` as `text/html` containing the navigation.
  - `/transactions.html` and `/categories.html` return `200`.
- Existing test suite stays green.

Manual checklist (recorded in the implementation plan):

1. Create a category, then create a transaction against it.
2. Edit the transaction amount and confirm the dashboard total changes.
3. Delete the transaction and confirm it disappears from the list.
4. Filter transactions by month and by category.
5. View a month with no transactions and see the empty state.
6. Try deleting a category that has transactions and see the `409` message.
7. Change a used category's type and see the `409` message.
8. Start with an empty database and confirm the transactions page blocks adding
   until a category exists.

## 12. Acceptance criteria

- `npm test` passes.
- `npm start`, then `/` serves the dashboard; navigation reaches all three pages.
- Dashboard month controls change the cards and category tables.
- Transactions can be created, edited, filtered, and deleted through the UI.
- Categories can be created, edited, and deleted; in-use rules surface as
  readable messages.
- Amounts display as PHP pesos and match the stored integer cents.
- No new runtime or development dependency is added.
- The UI works at phone width without horizontal page overflow.
