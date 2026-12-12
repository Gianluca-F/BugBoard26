import { DataTypes } from 'sequelize';

import { IssuePriority } from '../enums/IssuePriority.js';
import { IssueStatus } from '../enums/IssueStatus.js';
import { IssueType } from '../enums/IssueType.js';

export function createModel(database) {
  database.define('Issue', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    title: {
      type: DataTypes.TEXT,
      allowNull: false,
        validate: {
            len: [2, 100]
        }
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
        validate: {
            len: [2, 500]
        }
    },
    priority: {
      type: DataTypes.ENUM(...Object.values(IssuePriority)),
      allowNull: false,
      defaultValue: IssuePriority.LOW
    },
    status: {
      type: DataTypes.ENUM(...Object.values(IssueStatus)),
      allowNull: false,
      defaultValue: IssueStatus.TODO
    },
    type: {
      type: DataTypes.ENUM(...Object.values(IssueType)),
      allowNull: false,
      defaultValue: IssueType.BUG
    },
    pathImg: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true
    },
    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    // Optimistic locking: every save() increments version and fails with
    // SequelizeOptimisticLockError if another user saved the issue in the meantime
    version: true
  });
}   