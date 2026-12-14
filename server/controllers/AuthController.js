import { User } from '../data/Database.js';
import { normalizeText } from '../utils/ValidationUtils.js';

export class AuthController {

  static async checkCredentials({ email, password } = {}) {
    const normalizedEmail = normalizeText(email);

    // Non-string values (e.g. a number in the JSON) are treated as missing
    if (!normalizedEmail || typeof password !== 'string' || !password) {
      throw { status: 400, message: 'Email and password are required' };
    }

    // The default scope hides the password: load it explicitly to compare the hash
    const user = await User.scope('withPassword').findOne({ where: { email: normalizedEmail } });

    // Same message for unknown email and wrong password, so emails cannot be enumerated
    if (!user || !(await user.checkPassword(password))) {
      throw { status: 401, message: 'Invalid email or password' };
    }

    if (!user.active) {
      throw { status: 403, message: 'Account deactivated' };
    }

    return user;
  }
}
