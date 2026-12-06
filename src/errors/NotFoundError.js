import { AppError } from './AppError.js';

// Error for missing resources, returned as HTTP 404.
export class NotFoundError extends AppError {
  // Create a not-found error.
  constructor(message) {
    super(message, 404, 'NotFoundError');
  }
}
