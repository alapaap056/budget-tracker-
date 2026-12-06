import { Router } from 'express';

// Create the summary routes.
export function createSummaryRoutes(controller) {
  const router = Router();
  router.get('/:year/:month', controller.get);
  return router;
}
