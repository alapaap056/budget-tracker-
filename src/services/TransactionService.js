import { ValidationError } from '../errors/ValidationError.js';
import { NotFoundError } from '../errors/NotFoundError.js';

export class TransactionService {
  #transactions;
  #categories;

  constructor(transactionRepository, categoryRepository) {
    this.#transactions = transactionRepository;
    this.#categories = categoryRepository;
  }

  list(filters = {}) {
    return this.#transactions.findAll(filters);
  }

  get(id) {
    const transaction = this.#transactions.findById(id);
    if (!transaction) {
      throw new NotFoundError('transaction not found');
    }
    return transaction;
  }

  create(data = {}) {
    this.#assertCategory(data.categoryId);
    return this.#transactions.create(data);
  }

  update(id, data = {}) {
    const existing = this.get(id);
    const categoryId = data.categoryId ?? existing.categoryId;
    this.#assertCategory(categoryId);
    return this.#transactions.update(id, {
      categoryId,
      amountCents: data.amountCents ?? existing.amountCents,
      date: data.date ?? existing.date,
      note: data.note !== undefined ? data.note : existing.note,
    });
  }

  remove(id) {
    this.get(id);
    this.#transactions.delete(id);
  }

  #assertCategory(categoryId) {
    if (!this.#categories.findById(categoryId)) {
      throw new ValidationError(
        'categoryId does not reference an existing category',
      );
    }
  }
}
