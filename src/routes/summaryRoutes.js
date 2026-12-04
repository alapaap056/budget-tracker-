import { Router } from 'express';

export function createSummaryRoutes(controller) {
  const router = Router();
  router.get('/:year/:month', controller.get);
  return router;
}
