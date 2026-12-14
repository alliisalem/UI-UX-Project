/**
 * An error that carries an HTTP status code and a message the user can read.
 * Models throw it ("not found", "invalid input"); middleware/errorHandler.js
 * turns it into the JSON response.
 */
class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra || {};
  }
}

/** 422 with a list of { field, message } for the form to show. */
const invalid = (errors) => new HttpError(422, 'Please fix the highlighted fields.', { errors });

module.exports = { HttpError, invalid };
