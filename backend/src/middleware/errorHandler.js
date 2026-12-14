/**
 * Turns errors into JSON replies. Errors with a status (HttpError) show their
 * message; anything unexpected becomes a plain 500 without internal details (NFR-07).
 */
const { HttpError } = require('../errors');

/** Wraps async controller functions so their errors reach errorHandler. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ message: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...err.extra });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request body is not valid JSON.' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
}

module.exports = { asyncHandler, notFound, errorHandler };
