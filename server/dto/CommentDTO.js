import { toUserSummaryDTO } from './UserDTO.js';

// Shape of a comment in the API responses, independent of the model
export function toCommentDTO(comment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    author: toUserSummaryDTO(comment.author),
  };
}
