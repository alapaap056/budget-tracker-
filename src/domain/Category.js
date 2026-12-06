import { ValidationError } from '../errors/ValidationError.js';

const TYPES = new Set(['income', 'expense']);

// Trim a category name and enforce the length limits.
function normalizeName(name) {
  if (typeof name !== 'string') {
    throw new ValidationError('name must be a string');
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 60) {
    throw new ValidationError('name must be between 1 and 60 characters');
  }
  return trimmed;
}

// Validate that a category type is income or expense.
function normalizeType(type) {
  if (!TYPES.has(type)) {
    throw new ValidationError("type must be 'income' or 'expense'");
  }
  return type;
}

export class Category {
  #id;
  #name;
  #type;

  // Create a category and validate its fields.
  constructor({ id = null, name, type }) {
    this.#id = id;
    this.#name = normalizeName(name);
    this.#type = normalizeType(type);
  }

  // Get the category id.
  get id() {
    return this.#id;
  }

  // Get the category name.
  get name() {
    return this.#name;
  }

  // Get the category type.
  get type() {
    return this.#type;
  }

  // Update only the provided fields and validate them.
  update({ name, type }) {
    if (name !== undefined) {
      this.#name = normalizeName(name);
    }
    if (type !== undefined) {
      this.#type = normalizeType(type);
    }
    return this;
  }

  // Convert the category to a plain JSON object.
  toJSON() {
    return { id: this.#id, name: this.#name, type: this.#type };
  }
}
