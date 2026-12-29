const AppError = require('../utils/AppError');

/**
 * Backend role check. Must be used after `authenticate`.
 * Usage: router.delete('/:id', authorize('ADMIN'), handler)
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required. Please sign in.', 'UNAUTHENTICATED');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to perform this action.', 'FORBIDDEN');
    }
    next();
  };
}

module.exports = { authorize };
