import { DEFAULT_TIMEZONE } from '@it011/contracts';

/**
 * Formatiranje datuma i vremena.
 *
 * 07-UI-UX-SPECIFICATION.md par. 58:
 *   default prikaz je `25.08.2026 14:32`;
 *   default aplikaciona timezone je Europe/Belgrade (OQ-26);
 *   browser timezone NIJE autoritet za poslovno racunanje vremena.
 */

export function formatDateTime(value: Date | string, timeZone: string = DEFAULT_TIMEZONE): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new TypeError('Nevalidan datum: ' + String(value));
  }

  const parts = new Intl.DateTimeFormat('sr-RS', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  return (
    pick('day') +
    '.' +
    pick('month') +
    '.' +
    pick('year') +
    ' ' +
    pick('hour') +
    ':' +
    pick('minute')
  );
}
