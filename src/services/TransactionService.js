import { ValidationError } from '../errors/ValidationError.js';
import { NotFoundError } from '../errors/NotFoundError.js';

export class TransactionService {
  #transactions;
  #categories;

  // Store the transaction and category repositories.
  constructor(transactionRepository, categoryRepository) {
    this.#transactions = transactionRepository;
    this.#categories = categoryRepository;
  }

  // Get all transactions, optionally filtered by month and category.
  list(filters = {}) {
    return this.#transactions.findAll(filters);
  }

  // Get one transaction by id or throw when it does not exist.
  get(id) {
    const transaction = this.#transactions.findById(id);
    if (!transaction) {
      throw new NotFoundError('transaction not found');
    }
    return transaction;
  }

  // Create a transaction after checking that its category exists.
  create(data = {}) {
    this.#assertCategory(data.categoryId);
    return this.#transactions.create(data);
  }

  // Update a transaction after checking that its category exists.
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

  // Remove a transaction after checking that it exists.
  remove(id) {
    this.get(id);
    this.#transactions.delete(id);
  }

  // Throw when the category id does not reference a category.
  #assertCategory(categoryId) {
    if (!this.#categories.findById(categoryId)) {
      throw new ValidationError(
        'categoryId does not reference an existing category',
      );
    }
  }
}
