import { Category } from '../domain/Category.js';

function toCategory(row) {
  return new Category({ id: row.id, name: row.name, type: row.type });
}

export class CategoryRepository {
  #db;

  constructor(db) {
    this.#db = db;
  }

  findAll() {
    return this.#db
      .prepare('SELECT id, name, type FROM categories ORDER BY name')
      .all()
      .map(toCategory);
  }

  findById(id) {
    const row = this.#db
      .prepare('SELECT id, name, type FROM categories WHERE id = ?')
      .get(id);
    return row ? toCategory(row) : null;
  }

  findByNameAndType(name, type) {
    const row = this.#db
      .prepare('SELECT id, name, type FROM categories WHERE name = ? AND type = ?')
      .get(name, type);
    return row ? toCategory(row) : null;
  }

  create({ name, type }) {
    const category = new Category({ name, type });
    const result = this.#db
      .prepare('INSERT INTO categories (name, type) VALUES (?, ?)')
      .run(category.name, category.type);
    return new Category({
      id: Number(result.lastInsertRowid),
      name: category.name,
      type: category.type,
    });
  }

  update(id, { name, type }) {
    const category = this.findById(id);
    if (!category) {
      return null;
    }
    category.update({ name, type });
    this.#db
      .prepare('UPDATE categories SET name = ?, type = ? WHERE id = ?')
      .run(category.name, category.type, id);
    return category;
  }

  delete(id) {
    const result = this.#db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return result.changes > 0;
  }

  countTransactions(id) {
    const { count } = this.#db
      .prepare('SELECT COUNT(*) AS count FROM transactions WHERE category_id = ?')
      .get(id);
    return count;
  }
}
