export class SummaryController {
  #service;

  constructor(service) {
    this.#service = service;
  }

  get = (req, res, next) => {
    try {
      const summary = this.#service.getMonthly(req.params.year, req.params.month);
      res.json(summary.toJSON());
    } catch (error) {
      next(error);
    }
  };
}
