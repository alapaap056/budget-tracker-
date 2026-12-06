import { getSummary, listTransactions } from './api.js';
import { money, isoDate, currentMonth, shiftMonth, splitMonth, escapeHtml } from './format.js';

const main = document.querySelector('.page-main');
const monthInput = document.getElementById('month-input');
const prevButton = document.getElementById('prev-month');
const nextButton = document.getElementById('next-month');
const incomeTotal = document.getElementById('income-total');
const expenseTotal = document.getElementById('expense-total');
const balanceTotal = document.getElementById('balance-total');
const categoryList = document.getElementById('category-list');
const historyBody = document.getElementById('history-body');
const emptyState = document.getElementById('empty-state');
const historyEmpty = document.getElementById('history-empty');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');

let month = currentMonth();
let requestId = 0;

function showError(message) {
  errorMessage.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorBanner.hidden = true;
  errorMessage.textContent = '';
}

function skeletonBlocks() {
  return Array.from({ length: 4 }, () => '<div class="skeleton-block"></div>').join('');
}

function historySkeleton() {
  return Array.from(
    { length: 4 },
    () => '<tr class="skeleton-row"><td colspan="4"><div class="skeleton"></div></td></tr>',
  ).join('');
}

function renderCategories(entries, transactions) {
  const counts = new Map();
  for (const transaction of transactions) {
    counts.set(transaction.categoryId, (counts.get(transaction.categoryId) ?? 0) + 1);
  }
  const sorted = [...entries].sort((a, b) => b.totalCents - a.totalCents);
  const max = Math.max(...sorted.map((entry) => entry.totalCents), 1);

  categoryList.innerHTML = sorted
    .map((entry) => {
      const percent = Math.round((entry.totalCents / max) * 100);
      const count = counts.get(entry.categoryId) ?? 0;
      return `
        <div class="category-row">
          <div class="category-top">
            <div class="category-info">
              <span class="category-name">${escapeHtml(entry.name)}</span>
              <span class="category-count">${count} ${count === 1 ? 'transaction' : 'transactions'}</span>
            </div>
            <span class="category-amount">${money(entry.totalCents)}</span>
          </div>
          <div class="category-bar">
            <span class="${entry.type}" style="width: ${percent}%"></span>
          </div>
        </div>`;
    })
    .join('');
  emptyState.hidden = sorted.length > 0;
}

function renderHistory(transactions, entries) {
  const categories = new Map(entries.map((entry) => [entry.categoryId, entry]));
  const sorted = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .slice(0, 8);

  historyBody.innerHTML = sorted
    .map((transaction) => {
      const category = categories.get(transaction.categoryId);
      const type = category?.type ?? 'expense';
      const sign = type === 'income' ? '+' : '−';
      const categoryName = category ? escapeHtml(category.name) : 'Unknown category';
      const description = transaction.note
        ? escapeHtml(transaction.note)
        : categoryName;
      return `
        <tr>
          <td data-label="Date">${escapeHtml(isoDate(transaction.date))}</td>
          <td class="note-cell" data-label="Description">${description}</td>
          <td data-label="Category">
            <span class="category-cell"><span class="type-dot ${type}" aria-hidden="true"></span>${categoryName}</span>
          </td>
          <td class="amount amount-${type}" data-label="Amount">${sign}${money(transaction.amountCents)}</td>
        </tr>`;
    })
    .join('');
  historyEmpty.hidden = sorted.length > 0;
}

function render(summary, transactions) {
  incomeTotal.textContent = money(summary.incomeCents);
  expenseTotal.textContent = money(summary.expenseCents);
  balanceTotal.textContent = money(summary.balanceCents);
  balanceTotal.classList.toggle('negative', summary.balanceCents < 0);

  renderCategories(summary.byCategory, transactions);
  renderHistory(transactions, summary.byCategory);
}

function showSkeletons() {
  categoryList.innerHTML = skeletonBlocks();
  historyBody.innerHTML = historySkeleton();
  emptyState.hidden = true;
  historyEmpty.hidden = true;
}

async function load() {
  const id = ++requestId;
  const { year, month: monthNumber } = splitMonth(month);
  main.setAttribute('aria-busy', 'true');
  showSkeletons();

  try {
    const [summary, transactions] = await Promise.all([
      getSummary(year, monthNumber),
      listTransactions({ month }),
    ]);
    if (id !== requestId) {
      return;
    }
    clearError();
    render(summary, transactions);
  } catch (error) {
    if (id !== requestId) {
      return;
    }
    showError(error.message);
    incomeTotal.textContent = money(0);
    expenseTotal.textContent = money(0);
    balanceTotal.textContent = money(0);
    balanceTotal.classList.remove('negative');
    categoryList.innerHTML = '';
    historyBody.innerHTML = '';
    emptyState.hidden = true;
    historyEmpty.hidden = true;
  } finally {
    if (id === requestId) {
      main.removeAttribute('aria-busy');
    }
  }
}

function step(delta) {
  month = shiftMonth(month, delta);
  monthInput.value = month;
  load();
}

prevButton.addEventListener('click', () => step(-1));
nextButton.addEventListener('click', () => step(1));
monthInput.addEventListener('change', () => {
  if (!monthInput.value) {
    return;
  }
  month = monthInput.value;
  load();
});

errorBanner.addEventListener('click', (event) => {
  if (event.target.closest('.banner-close')) {
    clearError();
  }
});

monthInput.value = month;
load();
