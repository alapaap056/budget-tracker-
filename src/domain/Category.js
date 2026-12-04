import { ValidationError } from '../errors/ValidationError.js';

const TYPES = new Set(['income', 'expense']);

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

  constructor({ id = null, name, type }) {
    this.#id = id;
    this.#name = normalizeName(name);
    this.#type = normalizeType(type);
  }

  get id() {
    return this.#id;
  }

  get name() {
    return this.#name;
  }

  get type() {
    return this.#type;
  }

  update({ name, type }) {
    if (name !== undefined) {
      this.#name = normalizeName(name);
    }
    if (type !== undefined) {
      this.#type = normalizeType(type);
    }
    return this;
  }

  toJSON() {
    return { id: this.#id, name: this.#name, type: this.#type };
  }
}
