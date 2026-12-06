import { ValidationError } from '../errors/ValidationError.js';

export class TransactionController {
  #service;

  // Store the transaction service.
  constructor(service) {
    this.#service = service;
  }

  // Handle GET /api/transactions with optional month and category filters.
  list = (req, res, next) => {
    try {
      const filters = {};
      if (req.query.month) {
        filters.month = req.query.month;
      }
      if (req.query.categoryId !== undefined) {
        const categoryId = Number(req.query.categoryId);
        if (!Number.isInteger(categoryId) || categoryId <= 0) {
          throw new ValidationError('categoryId must be a positive integer');
        }
        filters.categoryId = categoryId;
      }
      res.json(this.#service.list(filters).map((transaction) => transaction.toJSON()));
    } catch (error) {
      next(error);
    }
  };

  // Handle GET /api/transactions/:id.
  get = (req, res, next) => {
    try {
      res.json(this.#service.get(req.params.id).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle POST /api/transactions.
  create = (req, res, next) => {
    try {
      res.status(201).json(this.#service.create(req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle PUT /api/transactions/:id.
  update = (req, res, next) => {
    try {
      res.json(this.#service.update(req.params.id, req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle DELETE /api/transactions/:id.
  remove = (req, res, next) => {
    try {
      this.#service.remove(req.params.id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}
