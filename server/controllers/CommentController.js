import { Comment, Issue, User } from '../data/Database.js';
import { toUserSummaryDTO } from '../dto/UserDTO.js';
import { ensureValidId, normalizeText } from '../utils/ValidationUtils.js';

const MAX_CONTENT_LENGTH = 500;

// The author of a comment is returned with these fields only
const COMMENT_INCLUDE = [
  { model: User, as: 'author', attributes: ['id', 'name', 'surname'] },
];

export class CommentController {

  // Comments are listed in chronological order, as in the comment section of the issue
  static async getCommentsByIssue(issueId) {
    await ensureIssueExists(issueId);

    const comments = await Comment.findAll({
      where: { issueId },
      include: COMMENT_INCLUDE,
      order: [['createdAt', 'ASC'], ['id', 'ASC']], // id makes the order stable for equal dates
    });

    return comments.map(toCommentDTO);
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  static async createComment(issueId, commentData = {}, userId) {
    const content = normalizeText(commentData.content);

    if (!content) {
      throw { status: 400, message: 'Content is required' };
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      throw { status: 400, message: `Content cannot exceed ${MAX_CONTENT_LENGTH} characters` };
    }

    await ensureIssueExists(issueId);

    let comment;
    try {
      comment = await Comment.create({ content, issueId, authorId: userId });
    } catch (err) {
      // The issue may have been deleted between the check above and the insert
      if (err.name === 'SequelizeForeignKeyConstraintError') {
        throw { status: 404, message: 'Issue not found' };
      }
      throw err;
    }

    await comment.reload({ include: COMMENT_INCLUDE });

    return toCommentDTO(comment);
  }

  /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

  static async deleteComment(issueId, commentId, userId) {
    ensureValidId(issueId, 'issue');
    ensureValidId(commentId, 'comment');

    // A comment is found only under its own issue: the URL must be consistent
    const comment = await Comment.findOne({ where: { id: commentId, issueId } });
    if (!comment) {
      throw { status: 404, message: 'Comment not found' };
    }

    if (comment.authorId !== userId) {
      throw { status: 403, message: 'Only the author of the comment can delete it' };
    }

    await comment.destroy();
  }
}

/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
/* Helpers                                                                   */
/* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */

async function ensureIssueExists(issueId) {
  ensureValidId(issueId, 'issue');

  const issue = await Issue.findByPk(issueId, { attributes: ['id'] });
  if (!issue) {
    throw { status: 404, message: 'Issue not found' };
  }
}

function toCommentDTO(comment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    author: toUserSummaryDTO(comment.author),
  };
}
