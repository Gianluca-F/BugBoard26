import { User } from '../data/Database.js';
import { verifyToken } from '../utils/JwtUtils.js';


export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1];

  if (!token) {
    return next({ status: 401, message: 'Unauthorized' });
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next({ status: 401, message: 'Unauthorized' });
  }

  try {
    const user = await User.findByPk(payload.sub, { attributes: ['id', 'role', 'active'] });
    if (!user?.active) {
      return next({ status: 401, message: 'Unauthorized' });
    }

    req.user = { sub: user.id, role: user.role };
    next();
  } catch (err) {
    next(err); 
  }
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