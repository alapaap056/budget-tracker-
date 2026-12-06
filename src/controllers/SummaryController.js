export class SummaryController {
  #service;

  // Store the summary service.
  constructor(service) {
    this.#service = service;
  }

  // Handle GET /api/summary/:year/:month.
  get = (req, res, next) => {
    try {
      const summary = this.#service.getMonthly(req.params.year, req.params.month);
      res.json(summary.toJSON());
    } catch (error) {
      next(error);
    }
  };
}
