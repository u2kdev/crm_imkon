'use client';
// Form validation utilities

export interface ValidationRule {
  validate: (value: string) => boolean;
  message: string;
}

export const validators = {
  required: (label: string): ValidationRule => ({
    validate: (v) => v.trim().length > 0,
    message: `${label} kiritish majburiy`,
  }),

  email: (): ValidationRule => ({
    validate: (v) =>
      !v || /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v),
    message: "Email formati noto'g'ri (masalan: user@example.com)",
  }),

  password: (): ValidationRule => ({
    validate: (v) =>
      !v || (v.length >= 8 && /[A-Z]/.test(v) && /[0-9]/.test(v)),
    message: "Parol kamida 8 belgi, 1 katta harf va 1 raqam bo'lishi kerak",
  }),

  phone: (): ValidationRule => ({
    validate: (v) => !v || /^\+998\d{9}$/.test(v.replace(/[\s()-]/g, '')),
    message: "Telefon +998XXXXXXXXX formatida bo'lishi kerak",
  }),

  countryCode: (): ValidationRule => ({
    validate: (v) => !v || /^[A-Z]{2,3}$/.test(v),
    message: "Davlat kodi 2-3 ta katta harf bo'lishi kerak (masalan: UZ)",
  }),

  minLength: (min: number): ValidationRule => ({
    validate: (v) => !v || v.length >= min,
    message: `Kamida ${min} ta belgi kiritish kerak`,
  }),

  maxLength: (max: number): ValidationRule => ({
    validate: (v) => !v || v.length <= max,
    message: `Maksimum ${max} ta belgi kiritish mumkin`,
  }),

  number: (): ValidationRule => ({
    validate: (v) => !v || !isNaN(Number(v)),
    message: 'Faqat raqam kiritish mumkin',
  }),

  salaryRange: (salaryFrom: number, salaryTo: number): ValidationRule => ({
    validate: () => !salaryFrom || !salaryTo || salaryFrom <= salaryTo,
    message: "Minimal maosh maksimaldan katta bo'lmasligi kerak",
  }),
};

export function validateField(
  value: string,
  rules: ValidationRule[],
): string | null {
  for (const rule of rules) {
    if (!rule.validate(value)) {
      return rule.message;
    }
  }
  return null;
}

export function validateForm(
  data: Record<string, string>,
  fieldRules: Record<string, ValidationRule[]>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [field, rules] of Object.entries(fieldRules)) {
    const error = validateField(data[field] || '', rules);
    if (error) errors[field] = error;
  }
  return errors;
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('998')) {
    const rest = digits.slice(3);
    if (rest.length <= 2) return `+998 ${rest}`;
    if (rest.length <= 5) return `+998 ${rest.slice(0, 2)} ${rest.slice(2)}`;
    if (rest.length <= 7)
      return `+998 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5)}`;
    return `+998 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 7)} ${rest.slice(7, 9)}`;
  }
  if (digits.length === 0) return '+998 ';
  return `+998 ${digits.slice(0, 9)}`;
}
