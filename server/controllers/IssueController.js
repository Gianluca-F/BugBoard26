import { Op } from 'sequelize';

import { database, Issue, User } from '../data/Database.js';
import { IssuePriority } from '../data/enums/IssuePriority.js';
import { IssueStatus } from '../data/enums/IssueStatus.js';
import { IssueType } from '../data/enums/IssueType.js';
import { RoleType } from '../data/enums/RoleType.js';
import { toUserSummaryDTO } from '../dto/UserDTO.js';
import { deleteImage } from '../utils/FileUtils.js';
import {
  ensureValidId,
  escapeLikePattern,
  hasValue,
  normalizeText,
  parseEnumList,
  parseEnumValue,
} from '../utils/ValidationUtils.js';

// Finished issues: in the list they always come after the open ones, whatever their priority
const CLOSED_STATUSES = [IssueStatus.DONE, IssueStatus.REJECTED];

// Integrity constraint "Rejected Issue": only these types can be REJECTED
const REJECTABLE_TYPES = [IssueType.FEATURE, IssueType.QUESTION];

// Same limits as the model: checked here so the client gets a clear message instead of a Sequelize one
const TITLE_LENGTH = { min: 2, max: 100 };
const DESCRIPTION_LENGTH = { min: 2, max: 500 };

const SORTABLE_FIELDS = ['priority', 'status', 'type', 'title', 'createdAt', 'updatedAt'];

const MAX_PAGE_SIZE = 50;

// Users linked to an issue are returned with these fields only
const USER_ATTRIBUTES = ['id', 'name', 'surname'];

const ISSUE_INCLUDE = [
  { model: User, as: 'reporter', attributes: USER_ATTRIBUTES },
  { model: User, as: 'updater', attributes: USER_ATTRIBUTES },
];

export class IssueController {

  static async getAllIssues({ page = 1, limit = 10, search, type, status, priority, sortBy, sortDirection = 'DESC' } = {}) {
    const validatedPage = Math.max(1, parseInt(page) || 1);
    const validatedLimit = Math.min(Math.max(1, parseInt(limit) || 10), MAX_PAGE_SIZE);
    const offset = (validatedPage - 1) * validatedLimit;

    // Dynamic filtering based on the query parameters
    const where = {};

    const keyword = normalizeText(search);
    if (keyword) {
      const pattern = `%${escapeLikePattern(keyword)}%`;
      where[Op.or] = [
        { title: { [Op.iLike]: pattern } },
        { description: { [Op.iLike]: pattern } },
      ];
    }

    // Each filter accepts one value or a comma-separated list, e.g. ?status=TODO,IN_PROGRESS
    const types = parseEnumList(type, IssueType, 'type');
    const statuses = parseEnumList(status, IssueStatus, 'status');
    const priorities = parseEnumList(priority, IssuePriority, 'priority');

    if (types) where.type = { [Op.in]: types };
    if (statuses) where.status = { [Op.in]: statuses };
    if (priorities) where.priority = { [Op.in]: priorities };

    const { rows: issues, count } = await Issue.findAndCountAll({
      where,
      include: ISSUE_INCLUDE,
      order: buildOrder(sortBy, sortDirection),
      limit: validatedLimit,
      offset,
    });

    return {
      data: issues.map(toIssueDTO),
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

  static async getIssueById(id) {
    ensureValidId(id, 'issue');

    const issue = await Issue.findByPk(id, { include: ISSUE_INCLUDE });
    if (!issue) {
      throw { status: 404, message: 'Issue not found' };
    }

    return toIssueDTO(issue);
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  static async createIssue(issueData = {}, userId) {
    const pathImg = issueData.pathImg;

    try {
      const title = normalizeText(issueData.title);
      const description = normalizeText(issueData.description);

      if (!title || !description) {
        throw { status: 400, message: 'Title and description are required' };
      }

      const newIssue = {
        title: validateLength(title, 'title', TITLE_LENGTH),
        description: validateLength(description, 'description', DESCRIPTION_LENGTH),
        status: IssueStatus.TODO, // New issues always start as TODO, whatever the client sends
        reportedBy: userId,
        updatedBy: userId,        // On creation the last updater is the reporter
      };

      // Optional fields: when missing, the model defaults apply (priority LOW, type BUG)
      if (hasValue(issueData.priority)) newIssue.priority = parseEnumValue(issueData.priority, IssuePriority, 'priority');
      if (hasValue(issueData.type)) newIssue.type = parseEnumValue(issueData.type, IssueType, 'type');
      if (pathImg) newIssue.pathImg = pathImg;

      const issue = await Issue.create(newIssue);
      await issue.reload({ include: ISSUE_INCLUDE }); // Loads reporter and updater for the response

      return toIssueDTO(issue);
    } catch (err) {
      // The image has already been saved by the upload middleware: remove it
      await deleteImage(pathImg);
      throw err;
    }
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  static async updateIssue(id, issueData = {}, userId) {
    const { pathImg } = issueData;

    try {
      ensureValidId(id, 'issue');

      // Optimistic locking: the client sends the version it has read
      const version = Number(issueData.version);
      if (!hasValue(issueData.version) || !Number.isInteger(version)) {
        throw { status: 400, message: 'Issue version is required' };
      }

      const changes = {};

      if (issueData.title !== undefined) {
        changes.title = normalizeText(issueData.title);
        if (!changes.title) throw { status: 400, message: 'Title cannot be empty' };
        validateLength(changes.title, 'title', TITLE_LENGTH);
      }
      if (issueData.description !== undefined) {
        changes.description = normalizeText(issueData.description);
        if (!changes.description) throw { status: 400, message: 'Description cannot be empty' };
        validateLength(changes.description, 'description', DESCRIPTION_LENGTH);
      }
      if (hasValue(issueData.priority)) changes.priority = parseEnumValue(issueData.priority, IssuePriority, 'priority');
      if (hasValue(issueData.type)) changes.type = parseEnumValue(issueData.type, IssueType, 'type');
      if (hasValue(issueData.status)) changes.status = parseEnumValue(issueData.status, IssueStatus, 'status');
      if (pathImg) changes.pathImg = pathImg;

      if (Object.keys(changes).length === 0) {
        throw { status: 400, message: 'No fields to update' };
      }

      const issue = await Issue.findByPk(id);
      if (!issue) {
        throw { status: 404, message: 'Issue not found' };
      }

      if (issue.version !== version) {
        throw { status: 409, message: 'The issue has been modified by another user in the meantime' };
      }

      // The constraint is checked on the final state: the request may change only the type or only the status
      const finalType = changes.type ?? issue.type;
      const finalStatus = changes.status ?? issue.status;
      if (finalStatus === IssueStatus.REJECTED && !REJECTABLE_TYPES.includes(finalType)) {
        throw { status: 400, message: 'Only FEATURE and QUESTION issues can be rejected' };
      }

      const previousImage = pathImg ? issue.pathImg : null;

      issue.set({ ...changes, updatedBy: userId });
      await issue.save(); // Throws SequelizeOptimisticLockError if someone saved after our read

      // Delete the old image only after the database update succeeds
      await deleteImage(previousImage);

      await issue.reload({ include: ISSUE_INCLUDE }); // Loads the new updater for the response

      return toIssueDTO(issue);
    } catch (err) {
      // The new image has already been saved by the upload middleware: remove it
      await deleteImage(pathImg);
      throw err;
    }
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  // Only the Developer who reported the issue, or an Admin, can delete it
  static async deleteIssue(id, userId, userRole) {
    ensureValidId(id, 'issue');

    const issue = await Issue.findByPk(id);
    if (!issue) {
      throw { status: 404, message: 'Issue not found' };
    }

    if (userRole !== RoleType.ADMIN && issue.reportedBy !== userId) {
      throw { status: 403, message: 'Only the reporter of the issue or an admin can delete it' };
    }

    // The comments of the issue are deleted by the database (ON DELETE CASCADE)
    await issue.destroy();

    // Delete the image only after the database delete succeeds
    await deleteImage(issue.pathImg);
  }
}

/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
/* Helpers                                                                   */
/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

// Data Transfer Object: the shape of an issue in the API responses, independent of the model
function toIssueDTO(issue) {
  return {
    id: issue.id,
    title: issue.title,
    description: issue.description,
    priority: issue.priority,
    status: issue.status,
    type: issue.type,
    pathImg: issue.pathImg,
    version: issue.version,
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
    reporter: toUserSummaryDTO(issue.reporter),
    updater: toUserSummaryDTO(issue.updater),
  };
}

function validateLength(value, fieldName, { min, max }) {
  if (value.length < min || value.length > max) {
    throw { status: 400, message: `The ${fieldName} must be between ${min} and ${max} characters` };
  }
  return value;
}

function buildOrder(sortBy, sortDirection) {
  // Open issues first, then the closed ones (the status values are constants, not user input)
  const closedStatuses = CLOSED_STATUSES.map(status => `'${status}'`).join(', ');
  const closedLast = [database.literal(`CASE WHEN "Issue"."status" IN (${closedStatuses}) THEN 1 ELSE 0 END`), 'ASC'];

  // Default: higher priority first, then newest first.
  // PostgreSQL sorts ENUM values in declaration order, so LOW < MEDIUM < HIGH < CRITICAL
  let main = [['priority', 'DESC'], ['createdAt', 'DESC']];

  if (sortBy !== undefined) {
    if (!SORTABLE_FIELDS.includes(sortBy)) {
      throw { status: 400, message: `Invalid sortBy: allowed values are ${SORTABLE_FIELDS.join(', ')}` };
    }
    const direction = String(sortDirection).toUpperCase();
    if (!['ASC', 'DESC'].includes(direction)) {
      throw { status: 400, message: 'Invalid sortDirection: allowed values are ASC, DESC' };
    }
    main = [[sortBy, direction], ['createdAt', 'DESC']];
  }

  // id as last criterion makes the order stable, so pages never overlap
  return [closedLast, ...main, ['id', 'ASC']];
}
