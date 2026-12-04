export class CategoryController {
  #service;

  constructor(service) {
    this.#service = service;
  }

  list = (req, res, next) => {
    try {
      res.json(this.#service.list().map((category) => category.toJSON()));
    } catch (error) {
      next(error);
    }
  };

  get = (req, res, next) => {
    try {
      res.json(this.#service.get(req.params.id).toJSON());
    } catch (error) {
      next(error);
    }
  };

  create = (req, res, next) => {
    try {
      res.status(201).json(this.#service.create(req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  update = (req, res, next) => {
    try {
      res.json(this.#service.update(req.params.id, req.body).toJSON());
    } catch (error) {
      next(error);
    }
  };

  remove = (req, res, next) => {
    try {
      this.#service.remove(req.params.id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}
