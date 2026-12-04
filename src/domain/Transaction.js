import { ValidationError } from '../errors/ValidationError.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizePositiveInteger(value, field) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${field} must be a positive integer`);
  }
  return value;
}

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

  constructor({ id = null, categoryId, amountCents, date, note = null }) {
    this.#id = id;
    this.#categoryId = normalizePositiveInteger(categoryId, 'categoryId');
    this.#amountCents = normalizePositiveInteger(amountCents, 'amountCents');
    this.#date = normalizeDate(date);
    this.#note = normalizeNote(note);
  }

  get id() {
    return this.#id;
  }

  get categoryId() {
    return this.#categoryId;
  }

  get amountCents() {
    return this.#amountCents;
  }

  get date() {
    return this.#date;
  }

  get note() {
    return this.#note;
  }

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
