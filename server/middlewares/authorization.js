import { isTokenValid } from '../utils/JwtUtils.js';


export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1];

  if (!token) {
    return next({ status: 401, message: 'Unauthorized' });
  }

  isTokenValid(token, (err, user) => {
    if (err) {
      return next({ status: 401, message: 'Unauthorized' });
    }
    req.user = user;
    next();
  });
}

/**
 * Lets the request through only if the authenticated user has one of the given roles.
 * Must be used after authenticateToken, which sets req.user.
 * Example: authorizeRoles(RoleType.DEVELOPER, RoleType.ADMIN)
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      return next({ status: 403, message: 'Forbidden' });
    }
    next();
  };
}