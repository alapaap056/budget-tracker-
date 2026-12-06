import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import SqliteDatabase from 'better-sqlite3';

const here = dirname(fileURLToPath(import.meta.url));
const schema = readFileSync(resolve(here, 'schema.sql'), 'utf8');

const DEFAULT_CATEGORIES = [
  { name: 'Salary', type: 'income' },
  { name: 'Food', type: 'expense' },
  { name: 'Transport', type: 'expense' },
  { name: 'Entertainment', type: 'expense' },
];

export class Database {
  #connection;

  // Open the SQLite database and enable foreign keys.
  constructor(path = process.env.DB_PATH ?? './data/budget.db') {
    if (path !== ':memory:') {
      mkdirSync(dirname(resolve(path)), { recursive: true });
    }
    this.#connection = new SqliteDatabase(path);
    this.#connection.pragma('foreign_keys = ON');
  }

  // Get the raw database connection.
  get connection() {
    return this.#connection;
  }

  // Create the schema and seed default categories when empty.
  initialize() {
    this.#connection.exec(schema);
    this.#migrate();
    const { count } = this.#connection
      .prepare('SELECT COUNT(*) AS count FROM categories')
      .get();
    if (count === 0) {
      const insert = this.#connection.prepare(
        'INSERT INTO categories (name, type) VALUES (?, ?)',
      );
      this.#connection.transaction(() => {
        for (const category of DEFAULT_CATEGORIES) {
          insert.run(category.name, category.type);
        }
      })();
    }
    return this;
  }

  // Add columns introduced after the first release without losing data.
  #migrate() {
    const columns = this.#connection
      .prepare('PRAGMA table_info(transactions)')
      .all();
    if (!columns.some((column) => column.name === 'time')) {
      this.#connection.exec('ALTER TABLE transactions ADD COLUMN time TEXT');
      // Existing rows had no time; stamp them with the migration time.
      this.#connection.exec(
        "UPDATE transactions SET time = strftime('%H:%M', 'now', 'localtime') WHERE time IS NULL",
      );
    }
  }

  // Close the database connection.
  close() {
    this.#connection.close();
  }
}
