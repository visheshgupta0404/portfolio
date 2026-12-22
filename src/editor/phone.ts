/** A run of 10 to 13 digits, written the way people write phone numbers. */
export function findPhone(text: string): string | null {
  for (const m of text.matchAll(/(?<![\w./-])\+?\(?\d[\d\s().-]{8,17}\d(?![\w/-])/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13 && !/^(19|20)\d\d\s*-/.test(m[0])) return digits;
  }
  return null;
}
