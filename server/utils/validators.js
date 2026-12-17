export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function trimmedVal(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function isValidEmail(email) {
  return emailPattern.test(email);
}

export function isValidPassword(password) {
  return typeof password === "string" && password.length >= 6;
}
