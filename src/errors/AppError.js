// Base error class that carries an HTTP status code and error type.
export class AppError extends Error {
  // Create an application error.
  constructor(message, statusCode = 500, type = 'AppError') {
    super(message);
    this.name = type;
    this.statusCode = statusCode;
    this.type = type;
  }
}
