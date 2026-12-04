export class AppError extends Error {
  constructor(message, statusCode = 500, type = 'AppError') {
    super(message);
    this.name = type;
    this.statusCode = statusCode;
    this.type = type;
  }
}
