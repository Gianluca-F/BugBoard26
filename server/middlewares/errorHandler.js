export function errorHandler(err, req, res, next) {
  const { status, message } = toHttpError(err);
  res.status(status).json({ code: status, error: message });
}

function toHttpError(err) {
  if (err.status) {
    // Already an HTTP error thrown on purpose
    return { status: err.status, message: err.message || 'An error occurred' };
  }

  switch (err.name) {
    case 'SequelizeValidationError':
    case 'SequelizeUniqueConstraintError':
      return { status: 400, message: err.errors?.map(e => e.message).join(', ') || 'Invalid data' };
    case 'SequelizeOptimisticLockError':
      return { status: 409, message: 'The issue has been modified by another user in the meantime' };
    case 'SequelizeForeignKeyConstraintError':
      return { status: 400, message: 'Referenced resource not found' };
  }

  console.error(err);
  return { status: 500, message: 'An unexpected error occurred' };
}
