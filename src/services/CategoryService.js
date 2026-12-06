import { Category } from '../domain/Category.js';
import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';

export class CategoryService {
  #categories;
  #transactions;

  // Store the category and transaction repositories.
  constructor(categoryRepository, transactionRepository) {
    this.#categories = categoryRepository;
    this.#transactions = transactionRepository;
  }

  // Get all categories.
  list() {
    return this.#categories.findAll();
  }

  // Get one category by id or throw when it does not exist.
  get(id) {
    const category = this.#categories.findById(id);
    if (!category) {
      throw new NotFoundError('category not found');
    }
    return category;
  }

  // Create a category when its name and type are not taken.
  create(data = {}) {
    const category = new Category(data);
    if (this.#categories.findByNameAndType(category.name, category.type)) {
      throw new ConflictError('category name and type already exist');
    }
    return this.#categories.create({ name: category.name, type: category.type });
  }

  // Update a category while protecting existing transactions.
  update(id, data = {}) {
    const existing = this.get(id);
    const candidate = new Category({
      name: data.name ?? existing.name,
      type: data.type ?? existing.type,
    });

    if (
      candidate.type !== existing.type &&
      this.#transactions.existsByCategory(id)
    ) {
      throw new ConflictError(
        'cannot change the type of a category that has transactions',
      );
    }

    const duplicate = this.#categories.findByNameAndType(
      candidate.name,
      candidate.type,
    );
    if (duplicate && duplicate.id !== existing.id) {
      throw new ConflictError('category name and type already exist');
    }

    return this.#categories.update(id, {
      name: candidate.name,
      type: candidate.type,
    });
  }

  // Remove a category only when it has no transactions.
  remove(id) {
    this.get(id);
    if (this.#transactions.existsByCategory(id)) {
      throw new ConflictError('cannot delete a category that has transactions');
    }
    this.#categories.delete(id);
  }
}
