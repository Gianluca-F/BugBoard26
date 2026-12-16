import { toUserSummaryDTO } from './UserDTO.js';

// Shape of an issue in the API responses, independent of the model
export function toIssueDTO(issue) {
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
