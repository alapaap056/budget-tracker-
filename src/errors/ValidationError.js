import { AppError } from './AppError.js';

// Error for invalid input, returned as HTTP 400.
export class ValidationError extends AppError {
  // Create a validation error.
  constructor(message) {
    super(message, 400, 'ValidationError');
  }
}
