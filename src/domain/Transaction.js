import { ValidationError } from '../errors/ValidationError.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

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

// Validate an optional time in 24-hour HH:MM format.
function normalizeTime(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' || !TIME_PATTERN.test(value)) {
    throw new ValidationError('time must use HH:MM');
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
  #time;
  #note;

  // Create a transaction and validate its fields.
  constructor({ id = null, categoryId, amountCents, date, time = null, note = null }) {
    this.#id = id;
    this.#categoryId = normalizePositiveInteger(categoryId, 'categoryId');
    this.#amountCents = normalizePositiveInteger(amountCents, 'amountCents');
    this.#date = normalizeDate(date);
    this.#time = normalizeTime(time);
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

  // Get the transaction time.
  get time() {
    return this.#time;
  }

  // Get the transaction note.
  get note() {
    return this.#note;
  }

  // Update only the provided fields and validate them.
  update({ categoryId, amountCents, date, time, note }) {
    if (categoryId !== undefined) {
      this.#categoryId = normalizePositiveInteger(categoryId, 'categoryId');
    }
    if (amountCents !== undefined) {
      this.#amountCents = normalizePositiveInteger(amountCents, 'amountCents');
    }
    if (date !== undefined) {
      this.#date = normalizeDate(date);
    }
    if (time !== undefined) {
      this.#time = normalizeTime(time);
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
      time: this.#time,
      note: this.#note,
    };
  }
}
