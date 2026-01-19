export default function globalErrorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const isProd = process.env.NODE_ENV === 'production';
  let status = Number(err.statusCode) || 500;
  let message = err.message || 'Internal server error';
  let details;

  // Mongoose: validation errors
  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors || {}).map((e) => e.message);
  }

  // Mongoose: invalid ObjectId
  if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path || 'field'} value`;
  }

  // Mongo duplicate key
  if (err.code === 11000) {
    status = 409;
    message = 'Duplicate key';
    details = Object.keys(err.keyValue || {});
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    status = 401;
    message = 'Invalid token';
  }
  if (err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token expired';
  }

  // Basic logging
  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    success: false,
    status,
    message,
    ...(details && { details }),
    ...(isProd ? {} : { stack: err.stack }),
  });
}
