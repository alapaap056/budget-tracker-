import { AppError } from './AppError.js';

// Error for conflicting state, returned as HTTP 409.
export class ConflictError extends AppError {
  // Create a conflict error.
  constructor(message) {
    super(message, 409, 'ConflictError');
  }
}
