// Turns any error into one the errorHandler can send, without exposing database details
export function toHttpError(err, { entity = 'resource', fallbackMessage = 'An unexpected error occurred', foreignKeyMessage = 'Referenced resource not found' } = {}) {
  if (err.status) {
    return err; // Already an HTTP error thrown on purpose
  }
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    return { status: 400, message: err.errors?.map(e => e.message).join(', ') || `Invalid ${entity} data` };
  }
  if (err.name === 'SequelizeOptimisticLockError') {
    return { status: 409, message: `The ${entity} has been modified by another user` };
  }
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return { status: 400, message: foreignKeyMessage };
  }
  console.error(err);
  return { status: 500, message: fallbackMessage };
}
