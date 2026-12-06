import { ValidationError } from '../errors/ValidationError.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Validate that a value is a positive integer.
function normalizePositiveInteger(value, field) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${field} must be a positive integer`);
  }
  return value;
}

// Validate that a date is a real calendar date in YYYY-MM-DD format.
function normalizeDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    throw new ValidationError('date must use YYYY-MM-DD');
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  const valid =
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day;
  if (!valid) {
    throw new ValidationError('date must be a valid calendar date');
  }
  return value;
}

// Trim a note and enforce the maximum length.
function normalizeNote(value) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new ValidationError('note must be a string');
  }
  const trimmed = value.trim();
  if (trimmed.length > 200) {
    throw new ValidationError('note must be at most 200 characters');
  }
  return trimmed.length === 0 ? null : trimmed;
}

export class Transaction {
  #id;
  #categoryId;
  #amountCents;
  #date;
  #note;

  // Create a transaction and validate its fields.
  constructor({ id = null, categoryId, amountCents, date, note = null }) {
    this.#id = id;
    this.#categoryId = normalizePositiveInteger(categoryId, 'categoryId');
    this.#amountCents = normalizePositiveInteger(amountCents, 'amountCents');
    this.#date = normalizeDate(date);
    this.#note = normalizeNote(note);
  }

  // Get the transaction id.
  get id() {
    return this.#id;
  }

  // Get the category id.
  get categoryId() {
    return this.#categoryId;
  }

  // Get the amount in cents.
  get amountCents() {
    return this.#amountCents;
  }

  // Get the transaction date.
  get date() {
    return this.#date;
  }

  // Get the transaction note.
  get note() {
    return this.#note;
  }

  // Update only the provided fields and validate them.
  update({ categoryId, amountCents, date, note }) {
    if (categoryId !== undefined) {
      this.#categoryId = normalizePositiveInteger(categoryId, 'categoryId');
    }
    if (amountCents !== undefined) {
      this.#amountCents = normalizePositiveInteger(amountCents, 'amountCents');
    }
    if (date !== undefined) {
      this.#date = normalizeDate(date);
    }
    if (note !== undefined) {
      this.#note = normalizeNote(note);
    }
    return this;
  }

  // Convert the transaction to a plain JSON object.
  toJSON() {
    return {
      id: this.#id,
      categoryId: this.#categoryId,
      amountCents: this.#amountCents,
      date: this.#date,
      note: this.#note,
    };
  }
}
