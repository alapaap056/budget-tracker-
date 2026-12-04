import { MonthlySummary } from '../domain/MonthlySummary.js';
import { ValidationError } from '../errors/ValidationError.js';

export class SummaryService {
  #transactions;
  #categories;

  constructor(transactionRepository, categoryRepository) {
    this.#transactions = transactionRepository;
    this.#categories = categoryRepository;
  }

  getMonthly(yearInput, monthInput) {
    const year = Number(yearInput);
    const month = Number(monthInput);
    if (!Number.isInteger(year) || year < 1 || year > 9999) {
      throw new ValidationError('year must be an integer between 1 and 9999');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new ValidationError('month must be an integer between 1 and 12');
    }
    return new MonthlySummary({
      month: `${year}-${String(month).padStart(2, '0')}`,
      transactions: this.#transactions.findByMonth(year, month),
      categories: this.#categories.findAll(),
    });
  }
}
