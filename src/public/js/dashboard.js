import { getSummary } from './api.js';
import { money, currentMonth, shiftMonth, splitMonth, escapeHtml } from './format.js';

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

let month = currentMonth();

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorBanner.hidden = true;
  errorBanner.textContent = '';
}

function rowsFor(entries) {
  const max = Math.max(...entries.map((entry) => entry.totalCents), 1);
  return entries
    .map(
      (entry) => `
        <tr>
          <td>${escapeHtml(entry.name)}</td>
          <td class="amount">${money(entry.totalCents)}</td>
          <td>
            <div class="bar-track" aria-hidden="true">
              <div class="bar-fill" style="width: ${Math.round((entry.totalCents / max) * 100)}%"></div>
            </div>
          </td>
        </tr>`,
    )
    .join('');
}

function render(summary) {
  incomeTotal.textContent = money(summary.incomeCents);
  expenseTotal.textContent = money(summary.expenseCents);
  balanceTotal.textContent = money(summary.balanceCents);
  balanceTotal.classList.toggle('negative', summary.balanceCents < 0);

  const income = summary.byCategory.filter((entry) => entry.type === 'income');
  const expense = summary.byCategory.filter((entry) => entry.type === 'expense');

  incomeBody.innerHTML = rowsFor(income);
  expenseBody.innerHTML = rowsFor(expense);
  incomeSection.hidden = income.length === 0;
  expenseSection.hidden = expense.length === 0;
  emptyState.hidden = summary.byCategory.length > 0;
}

async function load() {
  const { year, month: monthNumber } = splitMonth(month);
  try {
    const summary = await getSummary(year, monthNumber);
    clearError();
    render(summary);
  } catch (error) {
    showError(error.message);
    incomeSection.hidden = true;
    expenseSection.hidden = true;
    emptyState.hidden = true;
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

monthInput.value = month;
load();
