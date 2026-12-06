import {
  listCategories,
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from './api.js';
import { money, isoDate, currentMonth, escapeHtml } from './format.js';

const monthFilter = document.getElementById('month-filter');
const categoryFilter = document.getElementById('category-filter');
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
const categoryInput = document.getElementById('transaction-category');
const noteInput = document.getElementById('transaction-note');
const formError = document.getElementById('transaction-form-error');
const submitButton = document.getElementById('transaction-submit');
const cancelButton = document.getElementById('transaction-cancel');

let categories = [];
let currentTransactions = [];
let editingId = null;
let requestId = 0;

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

function render(transactions) {
  currentTransactions = transactions;
  const map = categoryMap();
  body.innerHTML = transactions
    .map((transaction) => {
      const category = map.get(transaction.categoryId);
      const type = category?.type ?? 'expense';
      const sign = type === 'income' ? '+' : '−';
      const name = category ? escapeHtml(category.name) : 'Unknown category';
      const note = transaction.note ? escapeHtml(transaction.note) : '—';
      return `
        <tr>
          <td>${escapeHtml(isoDate(transaction.date))}</td>
          <td>${name}</td>
          <td class="amount amount-${type}">${sign}${money(transaction.amountCents)}</td>
          <td>${note}</td>
          <td>
            <div class="actions">
              <button type="button" data-action="edit" data-id="${transaction.id}">Edit</button>
              <button type="button" data-action="delete" data-id="${transaction.id}">Delete</button>
            </div>
          </td>
        </tr>`;
    })
    .join('');
  emptyState.hidden = transactions.length > 0;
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

  if (transaction) {
    amountInput.value = (transaction.amountCents / 100).toFixed(2);
    dateInput.value = transaction.date;
    categoryInput.value = String(transaction.categoryId);
    noteInput.value = transaction.note ?? '';
  } else {
    amountInput.value = '';
    dateInput.value = todayIso();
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
  if (!categoryInput.value) {
    showFormError('Choose a category.');
    return;
  }

  const payload = {
    categoryId: Number(categoryInput.value),
    amountCents,
    date: dateInput.value,
    note: noteInput.value.trim() || null,
  };

  submitButton.disabled = true;
  try {
    if (editingId === null) {
      await createTransaction(payload);
    } else {
      await updateTransaction(editingId, payload);
    }
    closeDialog();
    await loadTransactions();
  } catch (error) {
    showFormError(error.message);
  } finally {
    submitButton.disabled = false;
  }
}

addButton.addEventListener('click', () => openDialog());
cancelButton.addEventListener('click', closeDialog);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submit();
});

monthFilter.addEventListener('change', loadTransactions);
categoryFilter.addEventListener('change', loadTransactions);

errorBanner.addEventListener('click', (event) => {
  if (event.target.closest('.banner-close')) {
    clearError();
  }
});

body.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) {
    return;
  }
  const id = Number(button.dataset.id);

  if (button.dataset.action === 'edit') {
    const transaction = currentTransactions.find((item) => item.id === id);
    if (transaction) {
      openDialog(transaction);
    }
    return;
  }

  if (!confirm('Delete this transaction?')) {
    return;
  }
  try {
    await deleteTransaction(id);
    await loadTransactions();
  } catch (error) {
    showError(error.message);
  }
});

monthFilter.value = currentMonth();
loadCategories();
