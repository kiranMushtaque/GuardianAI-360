export function normalizePhone(input: string): string | null {
  const cleaned = input.replace(/[\s\-()]/g, "");
  if (/^03\d{9}$/.test(cleaned)) return cleaned;
  if (/^(\+92|0092)3\d{9}$/.test(cleaned)) return "0" + cleaned.replace(/^(\+92|0092)/, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  return null;
}

export const isValidPhone = (input: string): boolean => normalizePhone(input) !== null;
