import { Category } from '../domain/Category.js';
import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';

export class CategoryService {
  #categories;
  #transactions;

  constructor(categoryRepository, transactionRepository) {
    this.#categories = categoryRepository;
    this.#transactions = transactionRepository;
  }

  list() {
    return this.#categories.findAll();
  }

  get(id) {
    const category = this.#categories.findById(id);
    if (!category) {
      throw new NotFoundError('category not found');
    }
    return category;
  }

  create(data = {}) {
    const category = new Category(data);
    if (this.#categories.findByNameAndType(category.name, category.type)) {
      throw new ConflictError('category name and type already exist');
    }
    return this.#categories.create({ name: category.name, type: category.type });
  }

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

  remove(id) {
    this.get(id);
    if (this.#transactions.existsByCategory(id)) {
      throw new ConflictError('cannot delete a category that has transactions');
    }
    this.#categories.delete(id);
  }
}
