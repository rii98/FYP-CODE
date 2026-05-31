const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const SPECIAL_CHAR_REGEX = /[^A-Za-z\d]/;

export const validateEmail = (email) => {
  const value = String(email || '').trim();
  if (!value) {
    return 'Email is required';
  }
  if (!EMAIL_REGEX.test(value)) {
    return 'Please enter a valid email address';
  }
  return '';
};

export const formatPhoneForForm = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
};

export const validatePhone = (phone, required = false) => {
  const value = String(phone || '').trim();
  if (!value && !required) {
    return '';
  }
  if (!value && required) {
    return 'Phone number is required';
  }
  if (!PHONE_REGEX.test(value)) {
    return 'Please enter a valid phone number';
  }
  return '';
};

export const getPasswordStrengthScore = (password = '') => {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (SPECIAL_CHAR_REGEX.test(password)) score += 1;
  return Math.max(0, score - 1);
};

export const validatePassword = (password) => {
  const value = String(password || '');

  if (!value) {
    return { isValid: false, message: 'Password is required' };
  }
  if (value.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long' };
  }
  if (!/[A-Z]/.test(value)) {
    return { isValid: false, message: 'Add at least one uppercase letter' };
  }
  if (!/[a-z]/.test(value)) {
    return { isValid: false, message: 'Add at least one lowercase letter' };
  }
  if (!/\d/.test(value)) {
    return { isValid: false, message: 'Add at least one number' };
  }
  if (!SPECIAL_CHAR_REGEX.test(value)) {
    return { isValid: false, message: 'Add at least one special character' };
  }

  return { isValid: true, message: '' };
};

export const validateName = (name) => {
  const value = String(name || '').trim();
  if (!value) {
    return 'Full name is required';
  }
  if (value.length < 2) {
    return 'Full name must be at least 2 characters';
  }
  return '';
};
