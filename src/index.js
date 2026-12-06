import { createApp } from './app.js';

import { Database } from './db/Database.js';

import { CategoryRepository } from './repositories/CategoryRepository.js';
import { TransactionRepository } from './repositories/TransactionRepository.js';

import { CategoryService } from './services/CategoryService.js';
import { TransactionService } from './services/TransactionService.js';
import { SummaryService } from './services/SummaryService.js';

import { CategoryController } from './controllers/CategoryController.js';
import { TransactionController } from './controllers/TransactionController.js';
import { SummaryController } from './controllers/SummaryController.js';

const port = Number(process.env.PORT ?? 3000);
const database = new Database(process.env.DB_PATH ?? './data/budget.db');
database.initialize();

const categoryRepository = new CategoryRepository(database.connection);
const transactionRepository = new TransactionRepository(database.connection);

const categoryService = new CategoryService(categoryRepository, transactionRepository);
const transactionService = new TransactionService(
  transactionRepository,
  categoryRepository,
);
const summaryService = new SummaryService(transactionRepository, categoryRepository);

const app = createApp({
  categoryController: new CategoryController(categoryService),
  transactionController: new TransactionController(transactionService),
  summaryController: new SummaryController(summaryService),
});

// Start the HTTP server.
app.listen(port, () => {
  console.log(`Budget tracker listening on port ${port}`);
});
