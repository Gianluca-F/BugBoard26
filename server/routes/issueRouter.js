import express from 'express';
import { IssueController } from '../controllers/IssueController.js';
import { authorizeRoles } from '../middlewares/authorization.js';
import { uploadImage, UPLOAD_DIR } from '../middlewares/uploader.js';
import { RoleType } from '../data/enums/RoleType.js';

export const issueRouter = express.Router();

// Only Developers and Admins can report or modify issues: Stakeholders are read-only
const canEditIssues = authorizeRoles(RoleType.DEVELOPER, RoleType.ADMIN);

/**
 * @swagger
 * /api/issues:
 *   get:
 *     summary: List issues
 *     description: >
 *       Returns the issues with optional keyword search, filters, sorting and pagination.
 *       Filters accept a single value or a comma-separated list (e.g. `?status=TODO,IN_PROGRESS`).
 *       Closed issues (DONE, REJECTED) are always listed after the open ones. Without `sortBy`,
 *       issues are sorted by priority (highest first) and then by creation date (newest first).
 *       With `sortBy`, ties are broken by creation date (newest first).
 *     tags: [Issues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Keyword searched in title and description (case insensitive)
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           example: "BUG,FEATURE"
 *         description: Filter by type (BUG, FEATURE, DOCUMENTATION, QUESTION)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           example: "TODO"
 *         description: Filter by status (TODO, IN_PROGRESS, BLOCKED, DONE, REJECTED)
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           example: "HIGH,CRITICAL"
 *         description: Filter by priority (LOW, MEDIUM, HIGH, CRITICAL)
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [priority, status, type, title, createdAt, updatedAt]
 *         description: Sort field
 *       - in: query
 *         name: sortDirection
 *         schema:
 *           type: string
 *           enum: [ASC, DESC]
 *           default: DESC
 *         description: Sort direction, used together with sortBy
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Maximum issues per page
 *     responses:
 *       200:
 *         description: A page of issues
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Issue'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 10
 *                     totalItems:
 *                       type: integer
 *                       example: 11
 *                     totalPages:
 *                       type: integer
 *                       example: 2
 *                     hasNextPage:
 *                       type: boolean
 *                       example: true
 *                     hasPreviousPage:
 *                       type: boolean
 *                       example: false
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
issueRouter.get('/', async (req, res, next) => {
  try {
    const issues = await IssueController.getAllIssues(req.query);
    res.json(issues);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues/{issueId}:
 *   get:
 *     summary: Get an issue
 *     description: Returns the details of a single issue. The comments are available at `/api/issues/{issueId}/comments`.
 *     tags: [Issues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: issueId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: The requested issue
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Issue'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
issueRouter.get('/:issueId', async (req, res, next) => {
  try {
    const issue = await IssueController.getIssueById(req.params.issueId);
    res.json(issue);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues:
 *   post:
 *     summary: Report an issue
 *     description: >
 *       Creates a new issue, always in the TODO status. Title and description are required;
 *       priority (default LOW), type (default BUG) and an image are optional.
 *       Send the request as `multipart/form-data` to attach an image, or as JSON without it.
 *       Available to Developers and Admins only.
 *     tags: [Issues]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             $ref: '#/components/schemas/NewIssue'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NewIssue'
 *     responses:
 *       201:
 *         description: Issue created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Issue'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       413:
 *         description: Image larger than 5MB
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       415:
 *         description: Image format not supported (allowed JPEG, PNG, GIF, WEBP)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 * components:
 *   schemas:
 *     NewIssue:
 *       type: object
 *       required: [title, description]
 *       properties:
 *         title:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *           example: "Incorrect list"
 *         description:
 *           type: string
 *           minLength: 2
 *           maxLength: 500
 *           example: "The issue list is not sorted by priority after a refresh"
 *         priority:
 *           type: string
 *           enum: [LOW, MEDIUM, HIGH, CRITICAL]
 *         type:
 *           type: string
 *           enum: [BUG, FEATURE, DOCUMENTATION, QUESTION]
 *         image:
 *           type: string
 *           format: binary
 *           description: Only with multipart/form-data
 */
issueRouter.post('/', canEditIssues, uploadImage, async (req, res, next) => {
  try {
    const body = req.body ?? {}; // Express 5 leaves req.body undefined when the request has no body
    const issueData = {
      title: body.title,
      description: body.description,
      priority: body.priority,
      type: body.type,
      pathImg: req.file ? `${UPLOAD_DIR}/${req.file.filename}` : undefined,
    };
    const newIssue = await IssueController.createIssue(issueData, req.user.sub);
    res.status(201).json(newIssue);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues/{issueId}:
 *   put:
 *     summary: Modify an issue
 *     description: >
 *       Updates the fields sent in the request; the others are left unchanged. A new image
 *       replaces the previous one. The request must include the `version` read with the issue:
 *       if another user has modified the issue in the meantime the update is rejected with 409,
 *       and the client should reload the issue. A REJECTED status is allowed only for FEATURE
 *       and QUESTION issues. Available to Developers and Admins only.
 *     tags: [Issues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: issueId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             $ref: '#/components/schemas/IssueUpdate'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IssueUpdate'
 *     responses:
 *       200:
 *         description: Issue updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Issue'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       409:
 *         description: The issue has been modified by another user since it was read
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       413:
 *         description: Image larger than 5MB
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       415:
 *         description: Image format not supported (allowed JPEG, PNG, GIF, WEBP)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 * components:
 *   schemas:
 *     IssueUpdate:
 *       type: object
 *       required: [version]
 *       properties:
 *         version:
 *           type: integer
 *           description: The version of the issue as last read by the client
 *           example: 0
 *         title:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *         description:
 *           type: string
 *           minLength: 2
 *           maxLength: 500
 *         priority:
 *           type: string
 *           enum: [LOW, MEDIUM, HIGH, CRITICAL]
 *         type:
 *           type: string
 *           enum: [BUG, FEATURE, DOCUMENTATION, QUESTION]
 *         status:
 *           type: string
 *           enum: [TODO, IN_PROGRESS, BLOCKED, DONE, REJECTED]
 *         image:
 *           type: string
 *           format: binary
 *           description: Only with multipart/form-data
 */
issueRouter.put('/:issueId', canEditIssues, uploadImage, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const issueData = {
      version: body.version,
      title: body.title,
      description: body.description,
      priority: body.priority,
      type: body.type,
      status: body.status,
      pathImg: req.file ? `${UPLOAD_DIR}/${req.file.filename}` : undefined,
    };
    const updatedIssue = await IssueController.updateIssue(req.params.issueId, issueData, req.user.sub);
    res.json(updatedIssue);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues/{issueId}:
 *   delete:
 *     summary: Delete an issue
 *     description: >
 *       Deletes the issue together with its comments and its attached image.
 *       Allowed only to the Developer who reported the issue, or to an Admin.
 *     tags: [Issues]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: issueId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Issue deleted
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: The user is a Stakeholder, or a Developer who did not report the issue
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
issueRouter.delete('/:issueId', canEditIssues, async (req, res, next) => {
  try {
    await IssueController.deleteIssue(req.params.issueId, req.user.sub, req.user.role);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
