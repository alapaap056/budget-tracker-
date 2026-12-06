import {
  listCategories,
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from './api.js';
import { money, isoDate, currentMonth, currentTime, timeLabel, escapeHtml } from './format.js';

const main = document.querySelector('.page-main');
const monthFilter = document.getElementById('month-filter');
const categoryFilter = document.getElementById('category-filter');
const searchInput = document.getElementById('transaction-search');
const filterChips = document.getElementById('filter-chips');
const resultCount = document.getElementById('result-count');
const sortButtons = document.querySelectorAll('.sort-button');
const addButton = document.getElementById('add-transaction');
const body = document.getElementById('transaction-body');
const emptyState = document.getElementById('empty-state');
const noCategories = document.getElementById('no-categories');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const dialog = document.getElementById('transaction-dialog');
const form = document.getElementById('transaction-form');
const title = document.getElementById('transaction-title');
const amountInput = document.getElementById('transaction-amount');
const dateInput = document.getElementById('transaction-date');
const timeInput = document.getElementById('transaction-time');
const categoryInput = document.getElementById('transaction-category');
const noteInput = document.getElementById('transaction-note');
const formError = document.getElementById('transaction-form-error');
const submitButton = document.getElementById('transaction-submit');
const cancelButton = document.getElementById('transaction-cancel');
const closeButton = document.getElementById('transaction-close');
const deleteButton = document.getElementById('transaction-delete');
const toast = document.getElementById('toast');

let categories = [];
let currentTransactions = [];
let editingId = null;
let requestId = 0;
let toastTimer = null;
let query = '';
let sortKey = 'date';
let sortDir = 'desc';

function showError(message) {
  errorMessage.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorBanner.hidden = true;
  errorMessage.textContent = '';
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
}

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2400);
}

function categoryMap() {
  return new Map(categories.map((category) => [category.id, category]));
}

function optionsFor(categoriesOfType) {
  return categoriesOfType
    .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
    .join('');
}

function renderCategories() {
  const map = categoryMap();
  const current = categoryFilter.value;

  categoryFilter.innerHTML =
    '<option value="">All categories</option>' +
    categories.map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join('');
  if (map.has(Number(current))) {
    categoryFilter.value = current;
  }

  const income = categories.filter((category) => category.type === 'income');
  const expense = categories.filter((category) => category.type === 'expense');
  categoryInput.innerHTML =
    (income.length ? `<optgroup label="Income">${optionsFor(income)}</optgroup>` : '') +
    (expense.length ? `<optgroup label="Expense">${optionsFor(expense)}</optgroup>` : '');

  noCategories.hidden = categories.length > 0;
  addButton.disabled = categories.length === 0;
}

function skeletonRows() {
  return Array.from(
    { length: 4 },
    () => '<tr class="skeleton-row"><td colspan="6"><div class="skeleton"></div></td></tr>',
  ).join('');
}

function renderChips() {
  const items = [];
  if (monthFilter.value && monthFilter.value !== currentMonth()) {
    const label = new Date(`${monthFilter.value}-01T00:00:00`).toLocaleDateString('en-PH', {
      month: 'short',
      year: 'numeric',
    });
    items.push({ kind: 'month', label: `Month: ${label}` });
  }
  const category = categories.find((item) => String(item.id) === categoryFilter.value);
  if (category) {
    items.push({ kind: 'category', label: `Category: ${category.name}` });
  }
  if (query) {
    items.push({ kind: 'search', label: `Search: ${searchInput.value.trim()}` });
  }

  filterChips.hidden = items.length === 0;
  filterChips.innerHTML =
    items
      .map(
        (item) => `
        <span class="chip">${escapeHtml(item.label)}
          <button type="button" class="chip-remove" data-clear="${item.kind}" aria-label="Remove ${escapeHtml(item.label)} filter">×</button>
        </span>`,
      )
      .join('') +
    (items.length > 1 ? '<button type="button" class="chip-clear" data-clear="all">Clear all</button>' : '');
}

function visibleTransactions() {
  const map = categoryMap();
  const filtered = query
    ? currentTransactions.filter((transaction) => {
        const name = map.get(transaction.categoryId)?.name ?? '';
        return (
          name.toLowerCase().includes(query) ||
          (transaction.note ?? '').toLowerCase().includes(query)
        );
      })
    : [...currentTransactions];

  const value = (transaction) => {
    if (sortKey === 'amount') {
      return transaction.amountCents;
    }
    if (sortKey === 'category') {
      return (map.get(transaction.categoryId)?.name ?? '').toLowerCase();
    }
    if (sortKey === 'note') {
      return (transaction.note ?? '').toLowerCase();
    }
    return transaction.date;
  };

  return filtered.sort((a, b) => {
    const left = value(a);
    const right = value(b);
    const order = left < right ? -1 : left > right ? 1 : 0;
    if (order !== 0) {
      return sortDir === 'asc' ? order : -order;
    }
    if (sortKey === 'date') {
      const leftTime = a.time ?? '';
      const rightTime = b.time ?? '';
      const timeOrder = leftTime < rightTime ? -1 : leftTime > rightTime ? 1 : 0;
      if (timeOrder !== 0) {
        return sortDir === 'asc' ? timeOrder : -timeOrder;
      }
    }
    return b.id - a.id;
  });
}

function render(transactions) {
  currentTransactions = transactions;
  const map = categoryMap();
  const visible = visibleTransactions();
  body.innerHTML = visible
    .map((transaction) => {
      const category = map.get(transaction.categoryId);
      const type = category?.type ?? 'expense';
      const sign = type === 'income' ? '+' : '−';
      const name = category ? escapeHtml(category.name) : 'Unknown category';
      const note = transaction.note ? escapeHtml(transaction.note) : '—';
      return `
        <tr>
          <td data-label="Date">${escapeHtml(isoDate(transaction.date))}</td>
          <td class="time-cell" data-label="Time">${escapeHtml(timeLabel(transaction.time))}</td>
          <td data-label="Category">${name}</td>
          <td class="amount amount-${type}" data-label="Amount">${sign}${money(transaction.amountCents)}</td>
          <td class="note-cell" data-label="Note">${note}</td>
          <td data-label="Actions">
            <div class="actions">
              <button type="button" class="row-action" data-action="edit" data-id="${transaction.id}">Edit</button>
            </div>
          </td>
        </tr>`;
    })
    .join('');
  emptyState.hidden = visible.length > 0;
  resultCount.textContent = query
    ? `Showing ${visible.length} of ${transactions.length} transactions`
    : `${transactions.length} ${transactions.length === 1 ? 'transaction' : 'transactions'}`;
  renderChips();
}

async function loadTransactions() {
  const id = ++requestId;
  const filters = {};
  if (monthFilter.value) {
    filters.month = monthFilter.value;
  }
  if (categoryFilter.value) {
    filters.categoryId = Number(categoryFilter.value);
  }

  main.setAttribute('aria-busy', 'true');
  body.innerHTML = skeletonRows();
  emptyState.hidden = true;

  try {
    const transactions = await listTransactions(filters);
    if (id !== requestId) {
      return;
    }
    clearError();
    render(transactions);
  } catch (error) {
    if (id !== requestId) {
      return;
    }
    showError(error.message);
    body.innerHTML = '';
    emptyState.hidden = true;
    resultCount.textContent = '';
    filterChips.hidden = true;
  } finally {
    if (id === requestId) {
      main.removeAttribute('aria-busy');
    }
  }
}

async function loadCategories() {
  try {
    categories = await listCategories();
    renderCategories();
    await loadTransactions();
  } catch (error) {
    showError(error.message);
    categories = [];
    addButton.disabled = true;
    noCategories.hidden = true;
  }
}

function todayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function openDialog(transaction = null) {
  form.reset();
  clearFormError();
  editingId = transaction ? transaction.id : null;
  title.textContent = transaction ? 'Edit transaction' : 'Add transaction';
  deleteButton.hidden = !transaction;

  if (transaction) {
    amountInput.value = (transaction.amountCents / 100).toFixed(2);
    dateInput.value = transaction.date;
    timeInput.value = transaction.time ?? currentTime();
    categoryInput.value = String(transaction.categoryId);
    noteInput.value = transaction.note ?? '';
  } else {
    amountInput.value = '';
    dateInput.value = todayIso();
    timeInput.value = currentTime();
    noteInput.value = '';
    if (categories.length > 0) {
      categoryInput.value = String(categories[0].id);
    }
  }

  dialog.showModal();
  amountInput.focus();
}

function closeDialog() {
  dialog.close();
}

async function submit() {
  clearFormError();
  const amountCents = Math.round(Number(amountInput.value) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    showFormError('Enter an amount greater than zero.');
    return;
  }
  if (!dateInput.value) {
    showFormError('Choose a date.');
    return;
  }
  if (!timeInput.value) {
    showFormError('Choose a time.');
    return;
  }
  if (!categoryInput.value) {
    showFormError('Choose a category.');
    return;
  }

  const payload = {
    categoryId: Number(categoryInput.value),
    amountCents,
    date: dateInput.value,
    time: timeInput.value,
    note: noteInput.value.trim() || null,
  };
  const isEdit = editingId !== null;

  submitButton.disabled = true;
  try {
    if (isEdit) {
      await updateTransaction(editingId, payload);
    } else {
      await createTransaction(payload);
    }
    closeDialog();
    await loadTransactions();
    showToast(isEdit ? 'Transaction updated.' : 'Transaction added.');
  } catch (error) {
    showFormError(error.message);
  } finally {
    submitButton.disabled = false;
  }
}

addButton.addEventListener('click', () => openDialog());
cancelButton.addEventListener('click', closeDialog);
closeButton.addEventListener('click', closeDialog);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submit();
});

monthFilter.addEventListener('change', loadTransactions);
categoryFilter.addEventListener('change', loadTransactions);

searchInput.addEventListener('input', () => {
  query = searchInput.value.trim().toLowerCase();
  render(currentTransactions);
});

for (const button of sortButtons) {
  button.addEventListener('click', () => {
    const key = button.dataset.sort;
    if (sortKey === key) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      sortKey = key;
      sortDir = key === 'date' || key === 'amount' ? 'desc' : 'asc';
    }

    for (const other of sortButtons) {
      const active = other.dataset.sort === sortKey;
      other.dataset.active = String(active);
      other.closest('th').setAttribute('aria-sort', active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      const arrow = other.querySelector('.sort-arrow');
      if (arrow) {
        arrow.textContent = sortDir === 'asc' ? '▲' : '▼';
      }
    }

    render(currentTransactions);
  });
}

filterChips.addEventListener('click', (event) => {
  const button = event.target.closest('[data-clear]');
  if (!button) {
    return;
  }
  const kind = button.dataset.clear;
  if (kind === 'all' || kind === 'month') {
    monthFilter.value = currentMonth();
  }
  if (kind === 'all' || kind === 'category') {
    categoryFilter.value = '';
  }
  if (kind === 'all' || kind === 'search') {
    searchInput.value = '';
    query = '';
  }

  if (kind === 'month' || kind === 'category' || kind === 'all') {
    loadTransactions();
  } else {
    render(currentTransactions);
  }
});

errorBanner.addEventListener('click', (event) => {
  if (event.target.closest('.banner-close')) {
    clearError();
  }
});

body.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action="edit"]');
  if (!button) {
    return;
  }
  const transaction = currentTransactions.find((item) => item.id === Number(button.dataset.id));
  if (transaction) {
    openDialog(transaction);
  }
});

deleteButton.addEventListener('click', async () => {
  if (editingId === null || !confirm('Delete this transaction?')) {
    return;
  }
  deleteButton.disabled = true;
  try {
    await deleteTransaction(editingId);
    closeDialog();
    await loadTransactions();
    showToast('Transaction deleted.');
  } catch (error) {
    showFormError(error.message);
  } finally {
    deleteButton.disabled = false;
  }
});

monthFilter.value = currentMonth();
loadCategories();
