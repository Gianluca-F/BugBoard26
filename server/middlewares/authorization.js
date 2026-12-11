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