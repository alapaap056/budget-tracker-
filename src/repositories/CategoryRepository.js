import { Category } from '../domain/Category.js';

// Convert a database row into a Category.
function toCategory(row) {
  return new Category({ id: row.id, name: row.name, type: row.type });
}

export class CategoryRepository {
  #db;

  // Store the database connection.
  constructor(db) {
    this.#db = db;
  }

  // Get all categories ordered by name.
  findAll() {
    return this.#db
      .prepare('SELECT id, name, type FROM categories ORDER BY name')
      .all()
      .map(toCategory);
  }

  // Get one category by id.
  findById(id) {
    const row = this.#db
      .prepare('SELECT id, name, type FROM categories WHERE id = ?')
      .get(id);
    return row ? toCategory(row) : null;
  }

  // Get one category by its name and type.
  findByNameAndType(name, type) {
    const row = this.#db
      .prepare('SELECT id, name, type FROM categories WHERE name = ? AND type = ?')
      .get(name, type);
    return row ? toCategory(row) : null;
  }

  // Insert a new category and return it.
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

  // Update an existing category and return it, or null when missing.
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

  // Delete a category and report whether a row was removed.
  delete(id) {
    const result = this.#db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return result.changes > 0;
  }

  // Count the transactions that use the given category.
  countTransactions(id) {
    const { count } = this.#db
      .prepare('SELECT COUNT(*) AS count FROM transactions WHERE category_id = ?')
      .get(id);
    return count;
  }
}
