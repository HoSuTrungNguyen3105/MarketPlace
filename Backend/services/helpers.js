import { GraphQLError } from 'graphql';

// Shared GraphQL error factories + auth guards + basic input validation.
// Resolvers pass the Apollo context ({ req, user, loaders }); services
// receive the already-authenticated user document (or null).

export const unauthenticated = (message = 'Not authorized, please log in') =>
  new GraphQLError(message, { extensions: { code: 'UNAUTHENTICATED' } });

export const forbidden = (message = 'Not authorized') =>
  new GraphQLError(message, { extensions: { code: 'FORBIDDEN' } });

export const badInput = (message) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });

export const notFound = (message = 'Resource not found') =>
  new GraphQLError(message, { extensions: { code: 'NOT_FOUND' } });

// Auth guards — used by resolvers before delegating to services.
export const requireAuth = (context) => {
  if (!context || !context.user) {
    throw unauthenticated();
  }
  return context.user;
};

export const requireAdmin = (context) => {
  const user = requireAuth(context);
  if (!user.isAdmin) {
    throw forbidden('Not authorized as an admin');
  }
  return user;
};

// ---- validation helpers (throw BAD_USER_INPUT) ----

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateEmail = (email) => {
  if (!email || !EMAIL_RE.test(String(email).trim())) {
    throw badInput('A valid email address is required');
  }
  return String(email).trim().toLowerCase();
};

export const validatePassword = (password) => {
  if (!password || String(password).length < 6) {
    throw badInput('Password must be at least 6 characters long');
  }
};

export const requireNonEmpty = (value, field) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw badInput(`${field} is required`);
  }
  return String(value).trim();
};

export const validateRating = (rating) => {
  const r = Number(rating);
  if (!Number.isFinite(r) || r < 1 || r > 5) {
    throw badInput('Rating must be between 1 and 5');
  }
  return r;
};

export const validateQty = (qty) => {
  const q = Number(qty);
  if (!Number.isInteger(q) || q < 1) {
    throw badInput('Quantity must be a positive integer (>= 1)');
  }
  return q;
};

// Clamp pagination args: page >= 1, 1 <= limit <= 100.
export const clampPage = (page, limit) => {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  return { page: p, limit: l };
};

export const isOwnerOrAdmin = (user, ownerId) =>
  Boolean(
    user &&
      (user.isAdmin || String(ownerId) === String(user._id || user.id))
  );
