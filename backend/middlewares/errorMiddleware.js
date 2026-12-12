class AppError extends Error {
  constructor(message, statusCode = 500, code = 'SERVER_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const mapErrorDetails = (err) => {
  // Explicit operational error
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
    };
  }

  // Malformed JSON payload from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Invalid JSON syntax in request body.',
    };
  }

  // Payload too large
  if (err.type === 'entity.too.large') {
    return {
      statusCode: 400,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload is too large.',
    };
  }

  // Invalid MongoDB ObjectId
  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      code: 'INVALID_ID',
      message: 'Invalid identifier format.',
    };
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {})
      .map((item) => item?.message)
      .filter(Boolean);
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: messages[0] || 'Invalid input data provided.',
    };
  }

  // MongoDB duplicate key
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = fields.length > 0 ? fields.join(', ') : 'value';
    return {
      statusCode: 400,
      code: 'DUPLICATE_KEY',
      message: `A record with that ${fieldLabel} already exists.`,
    };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Your session has expired or is invalid. Please sign in again.',
    };
  }

  // Multer upload errors
  if (err.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size.'
        : 'File upload failed. Please check the file type and size.';
    return {
      statusCode: 400,
      code: err.code || 'UPLOAD_ERROR',
      message: msg,
    };
  }

  // Custom file filter error thrown from multer
  if (typeof err.message === 'string' && err.message.startsWith('Unsupported file type')) {
    return {
      statusCode: 400,
      code: 'UNSUPPORTED_FILE',
      message: err.message,
    };
  }

  // MongoDB Atlas connectivity / timeout issues -> 503 Service Temporarily Unavailable
  const dbErrorNames = new Set([
    'MongooseServerSelectionError',
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoServerSelectionError',
    'MongoTimeoutError',
  ]);
  if (
    dbErrorNames.has(err.name) ||
    (typeof err.message === 'string' &&
      (err.message.includes('buffering timed out') ||
        err.message.includes('Topology is closed') ||
        err.message.includes('ECONNREFUSED')))
  ) {
    return {
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable. Please try again in a moment.',
    };
  }

  return null;
};

const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

const errorHandler = (err, req, res, _next) => {
  const mapped = mapErrorDetails(err);

  let statusCode = mapped?.statusCode;
  if (!statusCode) {
    statusCode =
      err.statusCode ||
      err.status ||
      (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  }
  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
  }

  const code =
    mapped?.code ||
    (statusCode === 400
      ? 'BAD_REQUEST'
      : statusCode === 401
      ? 'UNAUTHORIZED'
      : statusCode === 403
      ? 'FORBIDDEN'
      : statusCode === 404
      ? 'NOT_FOUND'
      : statusCode === 429
      ? 'RATE_LIMITED'
      : statusCode === 503
      ? 'SERVICE_UNAVAILABLE'
      : 'INTERNAL_SERVER_ERROR');

  // Never expose raw internal exceptions, DB strings, or stack traces in 500/503 client responses
  let clientMessage = mapped?.message;
  if (!clientMessage) {
    if (statusCode >= 500) {
      clientMessage =
        statusCode === 503
          ? 'Service temporarily unavailable. Please try again.'
          : 'Something went wrong on our end. Please try again.';
    } else {
      clientMessage = err.message || 'Request could not be processed.';
    }
  }

  // Safe server-side logging (never sent to client)
  const logPrefix = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${statusCode} (${code})`;
  if (statusCode >= 500) {
    console.error(`${logPrefix}: ${err.message}`);
    if (process.env.NODE_ENV !== 'production' && err.stack) {
      console.error(err.stack);
    }
  } else {
    console.warn(`${logPrefix}: ${clientMessage}`);
  }

  if (res.headersSent) {
    return;
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    code,
    message: clientMessage,
  });
};

module.exports = { AppError, errorHandler, notFound };
