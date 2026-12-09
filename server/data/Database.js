import { Sequelize } from 'sequelize';
import 'dotenv/config.js'; // Load environment variables from .env file

import { createModel as createUserModel } from "./models/User.js";
import { createModel as createIssueModel } from "./models/Issue.js";
import { createModel as createCommentModel } from "./models/Comment.js";

export const database = new Sequelize(process.env.DB_CONNECTION_URI, {
  dialect: process.env.DIALECT || "postgres",
});

// // create models
createUserModel(database);
createIssueModel(database);
createCommentModel(database);

export const { User, Issue, Comment } = database.models;


// associations configuration

// User 1 — 0..* User (create)
User.Creator = User.belongsTo(User, {
  as: 'creator',
  foreignKey: { name: 'createdBy', allowNull: true },  // il primo admin non ha creatore
  onDelete: 'RESTRICT'
});
User.CreatedUsers = User.hasMany(User, {
  as: 'createdUsers',
  foreignKey: { name: 'createdBy', allowNull: true },
  onDelete: 'RESTRICT'
});

// User 1 — 0..* Issue (report)
Issue.Reporter = Issue.belongsTo(User, {
  as: 'reporter',
  foreignKey: { name: 'reportedBy', allowNull: false },
  onDelete: 'RESTRICT'
});
User.ReportedIssues = User.hasMany(Issue, {
  as: 'reportedIssues',
  foreignKey: { name: 'reportedBy', allowNull: false },
  onDelete: 'RESTRICT'
});

// User 1 — 0..* Issue (update)
Issue.Updater = Issue.belongsTo(User, {
  as: 'updater',
  foreignKey: { name: 'updatedBy', allowNull: false },  // alla creazione = reportedBy
  onDelete: 'RESTRICT'
});
User.UpdatedIssues = User.hasMany(Issue, {
  as: 'updatedIssues',
  foreignKey: { name: 'updatedBy', allowNull: false },
  onDelete: 'RESTRICT'
});

// User 1 — 0..* Comment (write)
Comment.Author = Comment.belongsTo(User, {
  as: 'author',
  foreignKey: { name: 'authorId', field: 'author', allowNull: false },
  onDelete: 'RESTRICT'
});
User.Comments = User.hasMany(Comment, {
  as: 'comments',
  foreignKey: { name: 'authorId', field: 'author', allowNull: false },
  onDelete: 'RESTRICT'
});

// Issue 1 — 0..* Comment (belongs to)
Comment.Issue = Comment.belongsTo(Issue, {
  as: 'issue',
  foreignKey: { name: 'issueId', field: 'issue', allowNull: false },
  onDelete: 'CASCADE'
});
Issue.Comments = Issue.hasMany(Comment, {
  as: 'comments',
  foreignKey: { name: 'issueId', field: 'issue', allowNull: false },
  onDelete: 'CASCADE'
});

// synchronize schema (creates missing tables)
database.sync({ alter: true }) // Use { alter: true } to update existing tables
  .then(() => {
    console.log("Database synced correctly");
  })
  .catch(err => {
    console.error("Error with database synchronization: " + err.message);
  });