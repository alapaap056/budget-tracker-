import express from 'express';
import { AppError } from './errors/AppError.js';
import { NotFoundError } from './errors/NotFoundError.js';
import { createCategoryRoutes } from './routes/categoryRoutes.js';
import { createTransactionRoutes } from './routes/transactionRoutes.js';
import { createSummaryRoutes } from './routes/summaryRoutes.js';

export function createApp({
  categoryController,
  transactionController,
  summaryController,
} = {}) {
  const app = express();
  app.use(express.json());
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  if (categoryController) {
    app.use('/api/categories', createCategoryRoutes(categoryController));
  }
  if (transactionController) {
    app.use('/api/transactions', createTransactionRoutes(transactionController));
  }
  if (summaryController) {
    app.use('/api/summary', createSummaryRoutes(summaryController));
  }

  app.use((req, res, next) => next(new NotFoundError('route not found')));

  app.use((error, req, res, next) => {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        error: { type: error.type, message: error.message },
      });
    }
    if (error.status && error.status < 500) {
      return res.status(400).json({
        error: { type: 'ValidationError', message: error.message },
      });
    }
    console.error(error);
    return res.status(500).json({
      error: { type: 'InternalError', message: 'internal server error' },
    });
  });

  return app;
}
