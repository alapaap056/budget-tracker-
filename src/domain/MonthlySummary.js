export class MonthlySummary {
  #month;
  #incomeCents;
  #expenseCents;
  #byCategory;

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

  get month() {
    return this.#month;
  }

  get incomeCents() {
    return this.#incomeCents;
  }

  get expenseCents() {
    return this.#expenseCents;
  }

  get balanceCents() {
    return this.#incomeCents - this.#expenseCents;
  }

  get byCategory() {
    return this.#byCategory;
  }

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
