const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ensureValidId(id, entity = 'resource') {
  if (!UUID_REGEX.test(id ?? '')) {
    throw { status: 400, message: `Invalid ${entity} ID` };
  }
}

export function hasValue(value) {
  return value !== undefined && value !== null && value !== '';
}

// Trimmed string, or undefined if the value is not a string (e.g. a number sent in the JSON)
export function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : undefined;
}

// Returns the value itself, so it can be used inline when building an object
export function validateLength(value, fieldName, { min, max }) {
  if (value.length < min || value.length > max) {
    throw { status: 400, message: `The ${fieldName} must be between ${min} and ${max} characters` };
  }
  return value;
}

// Query parameters are strings: accepts only "true" or "false"
export function parseBoolean(value, fieldName) {
  if (!hasValue(value)) return undefined;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw { status: 400, message: `Invalid ${fieldName}: allowed values are true, false` };
}

// % and _ are wildcards in LIKE: escape them so they are searched as plain characters
export function escapeLikePattern(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

export function parseEnumValue(value, enumObject, fieldName) {
  const normalized = String(value).trim().toUpperCase();
  const allowed = Object.values(enumObject);
  if (!allowed.includes(normalized)) {
    throw { status: 400, message: `Invalid ${fieldName}: allowed values are ${allowed.join(', ')}` };
  }
  return normalized;
}

// Accepts "A,B" or a repeated query parameter (?status=A&status=B, which Express turns into an array)
export function parseEnumList(value, enumObject, fieldName) {
  if (!hasValue(value)) return undefined;
  const values = String(value).split(',').filter(item => item.trim() !== '');
  return values.length > 0
    ? values.map(item => parseEnumValue(item, enumObject, fieldName))
    : undefined;
}