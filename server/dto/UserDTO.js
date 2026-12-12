// Minimal shape, used when a user is embedded in another resource (e.g. reporter of an issue)
export function toUserSummaryDTO(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    surname: user.surname,
  };
}

// Full shape, for the user management API (admin only)
export function toUserDTO(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    surname: user.surname,
    email: user.email,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
