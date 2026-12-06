export class MonthlySummary {
  #month;
  #incomeCents;
  #expenseCents;
  #byCategory;

  // Build a monthly summary from transactions and categories.
  constructor({ month, transactions, categories }) {
    this.#month = month;
    const categoryMap = new Map(categories.map((category) => [category.id, category]));
    const totals = new Map();
    let incomeCents = 0;
    let expenseCents = 0;

    for (const transaction of transactions) {
      const category = categoryMap.get(transaction.categoryId);
      if (!category) {
        continue;
      }
      const entry = totals.get(category.id) ?? {
        categoryId: category.id,
        name: category.name,
        type: category.type,
        totalCents: 0,
      };
      entry.totalCents += transaction.amountCents;
      totals.set(category.id, entry);
      if (category.type === 'income') {
        incomeCents += transaction.amountCents;
      } else {
        expenseCents += transaction.amountCents;
      }
    }

    this.#incomeCents = incomeCents;
    this.#expenseCents = expenseCents;
    this.#byCategory = [...totals.values()].sort(
      (a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name),
    );
  }

  // Get the summary month in YYYY-MM format.
  get month() {
    return this.#month;
  }

  // Get the total income in cents.
  get incomeCents() {
    return this.#incomeCents;
  }

  // Get the total expense in cents.
  get expenseCents() {
    return this.#expenseCents;
  }

  // Get the income minus expense balance in cents.
  get balanceCents() {
    return this.#incomeCents - this.#expenseCents;
  }

  // Get the totals grouped by category.
  get byCategory() {
    return this.#byCategory;
  }

  // Convert the summary to a plain JSON object.
  toJSON() {
    return {
      month: this.#month,
      incomeCents: this.#incomeCents,
      expenseCents: this.#expenseCents,
      balanceCents: this.balanceCents,
      byCategory: this.#byCategory,
    };
  }
}
