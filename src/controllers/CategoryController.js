export class CategoryController {
  #service;

  // Store the category service.
  constructor(service) {
    this.#service = service;
  }

  // Handle GET /api/categories.
  list = (req, res, next) => {
    try {
      res.json(this.#service.list().map((category) => category.toJSON()));
    } catch (error) {
      next(error);
    }
  };

  // Handle GET /api/categories/:id.
  get = (req, res, next) => {
    try {
      res.json(this.#service.get(req.params.id).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle POST /api/categories.
  create = (req, res, next) => {
    try {
      res.status(201).json(this.#service.create(req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle PUT /api/categories/:id.
  update = (req, res, next) => {
    try {
      res.json(this.#service.update(req.params.id, req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  // Handle DELETE /api/categories/:id.
  remove = (req, res, next) => {
    try {
      this.#service.remove(req.params.id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}
