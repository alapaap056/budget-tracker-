import { getSummary } from './api.js';
import { money, currentMonth, shiftMonth, splitMonth, escapeHtml } from './format.js';

const main = document.querySelector('.page-main');
const monthInput = document.getElementById('month-input');
const prevButton = document.getElementById('prev-month');
const nextButton = document.getElementById('next-month');
const incomeTotal = document.getElementById('income-total');
const expenseTotal = document.getElementById('expense-total');
const balanceTotal = document.getElementById('balance-total');
const incomeBody = document.getElementById('income-body');
const expenseBody = document.getElementById('expense-body');
const incomeSection = document.getElementById('income-section');
const expenseSection = document.getElementById('expense-section');
const emptyState = document.getElementById('empty-state');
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

function skeletonRows() {
  return Array.from(
    { length: 3 },
    () => '<tr class="skeleton-row"><td colspan="3"><div class="skeleton"></div></td></tr>',
  ).join('');
}

function rowsFor(entries, total) {
  return entries
    .map((entry) => {
      const percent = total > 0 ? Math.round((entry.totalCents / total) * 100) : 0;
      return `
        <tr>
          <td data-label="Category">${escapeHtml(entry.name)}</td>
          <td class="amount" data-label="Amount">${money(entry.totalCents)}</td>
          <td data-label="Share">
            <div class="share-cell">
              <div class="bar-track" aria-hidden="true">
                <div class="bar-fill" style="width: ${percent}%"></div>
              </div>
              <span class="share-value">${percent}%</span>
            </div>
          </td>
        </tr>`;
    })
    .join('');
}

function render(summary) {
  incomeTotal.textContent = money(summary.incomeCents);
  expenseTotal.textContent = money(summary.expenseCents);
  balanceTotal.textContent = money(summary.balanceCents);
  balanceTotal.classList.toggle('negative', summary.balanceCents < 0);

  const income = summary.byCategory.filter((entry) => entry.type === 'income');
  const expense = summary.byCategory.filter((entry) => entry.type === 'expense');

  incomeBody.innerHTML = rowsFor(income, summary.incomeCents);
  expenseBody.innerHTML = rowsFor(expense, summary.expenseCents);
  incomeSection.hidden = income.length === 0;
  expenseSection.hidden = expense.length === 0;
  emptyState.hidden = summary.byCategory.length > 0;
}

function showSkeletons() {
  incomeSection.hidden = false;
  expenseSection.hidden = false;
  emptyState.hidden = true;
  incomeBody.innerHTML = skeletonRows();
  expenseBody.innerHTML = skeletonRows();
}

async function load() {
  const id = ++requestId;
  const { year, month: monthNumber } = splitMonth(month);
  main.setAttribute('aria-busy', 'true');
  showSkeletons();

  try {
    const summary = await getSummary(year, monthNumber);
    if (id !== requestId) {
      return;
    }
    clearError();
    render(summary);
  } catch (error) {
    if (id !== requestId) {
      return;
    }
    showError(error.message);
    incomeTotal.textContent = money(0);
    expenseTotal.textContent = money(0);
    balanceTotal.textContent = money(0);
    balanceTotal.classList.remove('negative');
    incomeBody.innerHTML = '';
    expenseBody.innerHTML = '';
    incomeSection.hidden = true;
    expenseSection.hidden = true;
    emptyState.hidden = true;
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
