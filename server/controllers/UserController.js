import { Op } from 'sequelize';

import { database, User } from '../data/Database.js';
import { RoleType } from '../data/enums/RoleType.js';
import { toUserDTO } from '../dto/UserDTO.js';
import { toHttpError } from '../utils/HttpErrorUtils.js';
import {
  ensureValidId,
  hasValue,
  normalizeText,
  parseBoolean,
  parseEnumList,
  parseEnumValue,
} from '../utils/ValidationUtils.js';

// Integrity constraint "Regex nomi": letters (accented ones included), apostrophes and spaces
const NAME_REGEX = /^[\p{L}\p{M}' ]+$/u;
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 30;

// Integrity constraint "Regex password": at least 8 characters, one uppercase, one lowercase, one digit
const PASSWORD_REGEX = /^(?=.*\p{Ll})(?=.*\p{Lu})(?=.*\d).{8,}$/u;
// bcrypt ignores everything after the first 72 bytes: longer passwords are rejected instead of truncated
const PASSWORD_MAX_BYTES = 72;

const MAX_PAGE_SIZE = 50;

export class UserController {

  static async getAllUsers({ page = 1, limit = 10, role, active } = {}) {
    const validatedPage = Math.max(1, parseInt(page) || 1);
    const validatedLimit = Math.min(Math.max(1, parseInt(limit) || 10), MAX_PAGE_SIZE);
    const offset = (validatedPage - 1) * validatedLimit;

    // Dynamic filtering based on the query parameters
    const where = {};

    // Accepts one value or a comma-separated list, e.g. ?role=DEVELOPER,ADMIN
    const roles = parseEnumList(role, RoleType, 'role');
    if (roles) where.role = { [Op.in]: roles };

    const activeFilter = parseBoolean(active, 'active');
    if (activeFilter !== undefined) where.active = activeFilter;

    const { rows: users, count } = await User.findAndCountAll({
      where,
      // Grouped by role (enum declaration order: ADMIN, DEVELOPER, STAKEHOLDER), then by name and surname;
      order: [['role', 'ASC'], ['name', 'ASC'], ['surname', 'ASC'], ['id', 'ASC']],
      limit: validatedLimit,
      offset,
    });

    return {
      data: users.map(toUserDTO),
      pagination: {
        page: validatedPage,
        limit: validatedLimit,
        totalItems: count,
        totalPages: Math.ceil(count / validatedLimit),
        hasNextPage: offset + validatedLimit < count,
        hasPreviousPage: validatedPage > 1,
      },
    };
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  // Only an Admin can create users (checked by the router): the creator is always an Admin
  static async createUser(userData = {}, creatorId) {
    try {
      const name = normalizeText(userData.name);
      const surname = normalizeText(userData.surname);
      const email = normalizeText(userData.email);
      const password = userData.password;

      if (!name || !surname || !email || !hasValue(password)) {
        throw { status: 400, message: 'Name, surname, email and password are required' };
      }

      const newUser = {
        name: validateName(name, 'name'),
        surname: validateName(surname, 'surname'),
        email,
        password: validatePassword(password),
        createdBy: creatorId,
      };

      // Optional field: when missing, the model default applies (DEVELOPER)
      if (hasValue(userData.role)) newUser.role = parseEnumValue(userData.role, RoleType, 'role');

      const user = await User.create(newUser);

      return toUserDTO(user);
    } catch (err) {
      throw toUserHttpError(err, 'An unexpected error occurred while creating the user');
    }
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  // Deactivates (or reactivates) a user: users are never deleted, so their issues and comments stay valid
  static async updateUser(id, userData = {}) {
    try {
      ensureValidId(id, 'user');

      const { active } = userData;
      if (typeof active !== 'boolean') {
        throw { status: 400, message: 'The active field is required and must be a boolean' };
      }

      return await database.transaction(async (transaction) => {
        const user = await User.findByPk(id, { transaction });
        if (!user) {
          throw { status: 404, message: 'User not found' };
        }

        // Integrity constraint "Admin attivo": at least one Admin must remain active
        if (!active && user.role === RoleType.ADMIN) {
          // The active Admins are locked (always in the same order, so no deadlock): two concurrent
          // deactivations of the last two Admins cannot both pass the check
          const activeAdmins = await User.findAll({
            where: { role: RoleType.ADMIN, active: true },
            attributes: ['id'],
            order: [['id', 'ASC']],
            lock: transaction.LOCK.UPDATE,
            transaction,
          });

          const isActiveAdmin = activeAdmins.some(admin => admin.id === user.id);
          if (isActiveAdmin && activeAdmins.length <= 1) {
            throw { status: 400, message: 'At least one admin must remain active' };
          }
        }

        user.active = active;
        await user.save({ transaction });

        return toUserDTO(user);
      });
    } catch (err) {
      throw toUserHttpError(err, 'An unexpected error occurred while updating the user');
    }
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  static async changePassword(userId, { currentPassword, newPassword } = {}) {
    try {
      if (!hasValue(currentPassword) || !hasValue(newPassword)) {
        throw { status: 400, message: 'Current password and new password are required' };
      }

      // The default scope hides the password: load it explicitly to compare the hash
      const user = await User.scope('withPassword').findByPk(userId);
      if (!user) {
        throw { status: 404, message: 'User not found' };
      }

      if (!user.active) {
        throw { status: 403, message: 'Account deactivated' };
      }

      // 400 and not 401: the front-end interceptor would treat a 401 as an expired session
      if (typeof currentPassword !== 'string' || !(await user.checkPassword(currentPassword))) {
        throw { status: 400, message: 'Current password is incorrect' };
      }

      if (currentPassword === newPassword) {
        throw { status: 400, message: 'The new password must be different from the current one' };
      }

      user.password = validatePassword(newPassword); // Hashed by the model setter
      await user.save();
    } catch (err) {
      throw toUserHttpError(err, 'An unexpected error occurred while changing the password');
    }
  }
}

/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
/* Helpers                                                                   */
/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

function validateName(value, fieldName) {
  if (value.length < NAME_MIN_LENGTH || value.length > NAME_MAX_LENGTH) {
    throw { status: 400, message: `The ${fieldName} must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters` };
  }
  if (!NAME_REGEX.test(value)) {
    throw { status: 400, message: `The ${fieldName} can only contain letters, apostrophes and spaces` };
  }
  return value;
}

// The check must happen here: the model setter hashes the password before the model validation runs
function validatePassword(password) {
  if (typeof password !== 'string' || !PASSWORD_REGEX.test(password)) {
    throw {
      status: 400,
      message: 'The password must be at least 8 characters long and contain an uppercase letter, a lowercase letter and a digit',
    };
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw { status: 400, message: `The password cannot be longer than ${PASSWORD_MAX_BYTES} bytes` };
  }
  return password;
}

function toUserHttpError(err, fallbackMessage) {
  // Integrity constraint "Unicità email"
  if (err.name === 'SequelizeUniqueConstraintError') {
    return { status: 409, message: 'A user with this email already exists' };
  }
  // Name and surname are checked above, so a model validation error can only come from the email
  if (err.name === 'SequelizeValidationError' && err.errors?.some(e => e.path === 'email')) {
    return { status: 400, message: 'Invalid email' };
  }
  // The only foreign key of a user points to its creator
  return toHttpError(err, { entity: 'user', fallbackMessage, foreignKeyMessage: 'User not found' });
}
