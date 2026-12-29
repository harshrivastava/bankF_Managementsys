/**
 * Parse and clamp pagination query parameters. The returned integers are
 * safe to inline as LIMIT / OFFSET (they are never user strings).
 */
function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  let limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : defaultLimit;
  limit = Math.min(limit, maxLimit);

  return { page, limit, offset: (page - 1) * limit };
}

function paginationMeta(total, page, limit) {
  const safePage = Number.isFinite(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  return {
    page: safePage,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Escape LIKE wildcards so user search text is matched literally.
 * MySQL's default LIKE escape character is a backslash.
 */
function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

function likePattern(value) {
  return `%${escapeLike(String(value).trim())}%`;
}

/**
 * Interpret a human-readable reference such as "A-0014", "TXN-00045",
 * "ACC-0003", "CUS-0001" or "USR-003" (or a plain number) and return the
 * numeric primary key it points at. Returns null when the term is not an ID,
 * so free-text searches keep working unchanged.
 */
function parseReferenceId(value, prefixes = []) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  const upper = prefixes.map((prefix) => String(prefix).toUpperCase());
  const prefixGroup = upper.length ? `((?:${upper.join('|')})[-_ ]?)?` : '()';
  const match = new RegExp(`^${prefixGroup}0*(\\d{1,9})$`, 'i').exec(trimmed);
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const prefix = String(match[1] || '').replace(/[-_ ]+$/, '').toUpperCase();
  return { prefix, id };
}

function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

/** Trim a value and return null when it is empty. */
function optionalText(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

/** Convert a boolean-ish database TINYINT(1) value to a real boolean. */
function toBool(value) {
  return value === true || value === 1 || value === '1';
}

module.exports = {
  parsePagination,
  paginationMeta,
  escapeLike,
  likePattern,
  parseReferenceId,
  normalizeEmail,
  optionalText,
  toBool,
};
