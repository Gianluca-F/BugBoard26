import { DataTypes } from 'sequelize';
import bcrypt from 'bcrypt';

import { RoleType } from '../enums/RoleType.js';

export function createModel(database) {
  const User = database.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    surname: {
      type: DataTypes.TEXT,
      allowNull: false,
        validate: {
            len: [2, 30]
        }
    },
    name: {
      type: DataTypes.TEXT,
      allowNull: false,
        validate: {
            len: [2, 30]
        }
    },
    email: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
        validate: {
            isEmail: true
        }
    },
    password: {
      type: DataTypes.TEXT,
      allowNull: false,
      set(value) {
        const saltRounds = 10;
        const hashedPassword = bcrypt.hashSync(value, saltRounds);
        this.setDataValue('password', hashedPassword);
      }
    },
    role: {
      type: DataTypes.ENUM(...Object.values(RoleType)),
      allowNull: false,
      defaultValue: RoleType.DEVELOPER
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  }, {
    defaultScope: {
      attributes: { exclude: ['password'] },
    },
    scopes: {
      withPassword: { attributes: {} },
    },
  });

  User.prototype.checkPassword = function (plain) {
    return bcrypt.compare(plain, this.password);
  };

  return User;
}