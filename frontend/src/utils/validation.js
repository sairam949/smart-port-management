export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CODE_REGEX = /^[A-Za-z0-9-]{3,50}$/;
export const CONTAINER_REGEX = /^[A-Za-z0-9-]{4,50}$/;
export const NAME_REGEX = /^[A-Za-z][A-Za-z\s.'-]{1,99}$/;

export function validateEmail(value) {
  const v = (value || '').trim();
  if (!v) return 'Email address is required.';
  if (v.length > 120) return 'Email address must be 120 characters or fewer.';
  if (!EMAIL_REGEX.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(value, { minLength = 6, requiredOnly = false } = {}) {
  const v = value || '';
  if (!v || !v.trim()) return 'Password is required.';
  if (!requiredOnly && v.length < minLength) {
    return `Password must be at least ${minLength} characters.`;
  }
  if (v.length > 128) return 'Password must be 128 characters or fewer.';
  return null;
}

export function validatePersonName(value, label = 'Full name') {
  const v = (value || '').trim();
  if (!v) return `${label} is required.`;
  if (v.length < 2) return `${label} must be at least 2 characters.`;
  if (v.length > 100) return `${label} must be 100 characters or fewer.`;
  if (!NAME_REGEX.test(v)) {
    return `${label} must start with a letter and contain only letters, spaces, '.', '-', or '''.`;
  }
  return null;
}

export function validateCode(value, label = 'Code', minLen = 3) {
  const v = (value || '').trim();
  if (!v) return `${label} is required.`;
  if (v.length < minLen || v.length > 50) {
    return `${label} must be between ${minLen} and 50 characters.`;
  }
  const regex = minLen >= 4 ? CONTAINER_REGEX : CODE_REGEX;
  if (!regex.test(v)) {
    return `${label} may only contain letters, numbers, and hyphens.`;
  }
  return null;
}

export function validateOptionalCode(value, label = 'Code', minLen = 4) {
  const v = (value || '').trim();
  if (!v) return null;
  return validateCode(v, label, minLen);
}

export function validateTextLength(value, { label = 'Field', required = false, min = 1, max = 255 } = {}) {
  const v = (value || '').trim();
  if (!v) return required ? `${label} is required.` : null;
  if (v.length < min) return `${label} must be at least ${min} characters.`;
  if (v.length > max) return `${label} must be ${max} characters or fewer.`;
  return null;
}

export function validateWeightTons(value) {
  const num = Number(value);
  if (value === '' || value === null || value === undefined || Number.isNaN(num)) {
    return 'Weight is required.';
  }
  if (num <= 0 || num > 100) {
    return 'Weight must be greater than 0 and at most 100 tons.';
  }
  return null;
}

export function extractApiError(err, fallback = 'Request failed') {
  const detail = err?.response?.data?.detail;
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : '';
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(' · ');
  }
  return fallback;
}
