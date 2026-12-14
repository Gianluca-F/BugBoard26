import express from 'express';
import { CommentController } from '../controllers/CommentController.js';
import { authorizeRoles } from '../middlewares/authorization.js';
import { RoleType } from '../data/enums/RoleType.js';

// Mounted on /api/issues/:issueId/comments: mergeParams exposes issueId in req.params
export const commentRouter = express.Router({ mergeParams: true });

// Everyone can read the comments, only Developers and Admins can write them
const canWriteComments = authorizeRoles(RoleType.DEVELOPER, RoleType.ADMIN);

/**
 * @swagger
 * /api/issues/{issueId}/comments:
 *   get:
 *     summary: List the comments of an issue
 *     description: Returns all the comments of the issue, from the oldest to the newest.
 *     tags: [Comments]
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
 *         description: The comments of the issue
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Comment'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 * components:
 *   schemas:
 *     Comment:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         content:
 *           type: string
 *           example: "I can reproduce it: the sorting is lost after the refresh"
 *         createdAt:
 *           type: string
 *           format: date-time
 *         author:
 *           $ref: '#/components/schemas/IssueUser'
 */
commentRouter.get('/', async (req, res, next) => {
  try {
    const comments = await CommentController.getCommentsByIssue(req.params.issueId);
    res.json(comments);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues/{issueId}/comments:
 *   post:
 *     summary: Write a comment
 *     description: >
 *       Adds a comment to the issue, written by the authenticated user. The content is required
 *       and can have at most 500 characters. Available to Developers and Admins only.
 *     tags: [Comments]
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
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 500
 *                 example: "I can reproduce it: the sorting is lost after the refresh"
 *     responses:
 *       201:
 *         description: Comment created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Comment'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
commentRouter.post('/', canWriteComments, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const newComment = await CommentController.createComment(
      req.params.issueId,
      { content: body.content },
      req.user.sub
    );
    res.status(201).json(newComment);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/issues/{issueId}/comments/{commentId}:
 *   delete:
 *     summary: Delete a comment
 *     description: >
 *       Deletes a comment of the issue. Allowed only to the author of the comment.
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: issueId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Comment deleted
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: The user is a Stakeholder, or a Developer/Admin who did not write the comment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: The comment does not exist, or it does not belong to the issue
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
commentRouter.delete('/:commentId', canWriteComments, async (req, res, next) => {
  try {
    await CommentController.deleteComment(req.params.issueId, req.params.commentId, req.user.sub);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
