import { Transaction } from '../domain/Transaction.js';


// Convert a database row into a Transaction.
function toTransaction(row) {
  return new Transaction({
    id: row.id,
    categoryId: row.category_id,
    amountCents: row.amount_cents,
    date: row.date,
    time: row.time,
    note: row.note,
  });
}

export class TransactionRepository {
  #db;

  // Store the database connection.
  constructor(db) {
    this.#db = db;
  }

  // Get all transactions, optionally filtered by month and category.
  findAll({ month, categoryId } = {}) {
    const clauses = [];
    const params = [];
    if (month) {
      clauses.push('date LIKE ?');
      params.push(`${month}-%`);
    }
    if (categoryId !== undefined && categoryId !== null) {
      clauses.push('category_id = ?');
      params.push(categoryId);
    }
    let sql = 'SELECT id, category_id, amount_cents, date, time, note FROM transactions';
    if (clauses.length > 0) {
      sql += ` WHERE ${clauses.join(' AND ')}`;
    }
    sql += ' ORDER BY date DESC, time DESC, id DESC';
    return this.#db.prepare(sql).all(...params).map(toTransaction);
  }

  // Get one transaction by id.
  findById(id) {
    const row = this.#db
      .prepare('SELECT id, category_id, amount_cents, date, time, note FROM transactions WHERE id = ?')
      .get(id);
    return row ? toTransaction(row) : null;
  }

  // Get all transactions for a year and month.
  findByMonth(year, month) {
    return this.findAll({ month: `${year}-${String(month).padStart(2, '0')}` });
  }

  // Insert a new transaction and return it.
  create({ categoryId, amountCents, date, time, note }) {
    const transaction = new Transaction({ categoryId, amountCents, date, time, note });
    const result = this.#db
      .prepare(
        'INSERT INTO transactions (category_id, amount_cents, date, time, note) VALUES (?, ?, ?, ?, ?)',
      )
      .run(
        transaction.categoryId,
        transaction.amountCents,
        transaction.date,
        transaction.time,
        transaction.note,
      );
    return new Transaction({
      id: Number(result.lastInsertRowid),
      categoryId: transaction.categoryId,
      amountCents: transaction.amountCents,
      date: transaction.date,
      time: transaction.time,
      note: transaction.note,
    });
  }

  // Update an existing transaction and return it, or null when missing.
  update(id, { categoryId, amountCents, date, time, note }) {
    const transaction = this.findById(id);
    if (!transaction) {
      return null;
    }
    transaction.update({ categoryId, amountCents, date, time, note });
    this.#db
      .prepare(
        'UPDATE transactions SET category_id = ?, amount_cents = ?, date = ?, time = ?, note = ? WHERE id = ?',
      )
      .run(
        transaction.categoryId,
        transaction.amountCents,
        transaction.date,
        transaction.time,
        transaction.note,
        id,
      );
    return transaction;
  }

  // Delete a transaction and report whether a row was removed.
  delete(id) {
    const result = this.#db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
    return result.changes > 0;
  }

  // Report whether any transaction uses the given category.
  existsByCategory(categoryId) {
    const row = this.#db
      .prepare('SELECT 1 AS found FROM transactions WHERE category_id = ? LIMIT 1')
      .get(categoryId);
    return row !== undefined;
  }
}
