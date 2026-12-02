/** Words that name personal or contact details (TASK-13.5 A-5), matched as whole words. */
export const PERSONAL_DATA_WORDS: readonly string[] = [
  'name',
  'email',
  'mail',
  'account',
  'login',
  'username',
  'address',
  'location',
  'city',
  'country',
  'postcode',
  'zip',
  'phone',
  'tel',
  'mobile',
  'contact',
  'latitude',
  'longitude',
  'geo',
];

const PERSONAL = new Set(PERSONAL_DATA_WORDS);

/** Lower-case words of `text`, split at camelCase humps and at every non-letter (`botName` → bot, name). */
export function words(text: string): string[] {
  return text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z]+/)
    .filter((word) => word !== '')
    .map((word) => word.toLowerCase());
}

export function isPersonalDataText(text: string): boolean {
  return words(text).some((word) => PERSONAL.has(word));
}

/**
 * Sorted, unique paths of every object key in a JSON-like value whose words name personal data. Array
 * indices collapse to `[]`, so `{ seats: [{ name }] }` gives `seats[].name`.
 */
export function personalDataKeys(value: unknown, path = ''): string[] {
  const found = new Set<string>();
  const walk = (node: unknown, at: string): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item, `${at}[]`);
    } else if (typeof node === 'object' && node !== null) {
      for (const [key, child] of Object.entries(node)) {
        const childPath = at === '' ? key : `${at}.${key}`;
        if (isPersonalDataText(key)) found.add(childPath);
        walk(child, childPath);
      }
    }
  };
  walk(value, path);
  return [...found].sort();
}
