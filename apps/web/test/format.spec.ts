import { formatDateTime } from '../src/lib/format';

describe('formatDateTime', () => {
  it('formatira u dd.MM.yyyy HH:mm (07 par. 58)', () => {
    // 2026-08-25T12:32:00Z  ->  14:32 u Europe/Belgrade (CEST, UTC+2)
    const result = formatDateTime('2026-08-25T12:32:00.000Z');
    expect(result).toBe('25.08.2026 14:32');
  });

  it('koristi Europe/Belgrade kao default timezone (OQ-26)', () => {
    const explicit = formatDateTime('2026-08-25T12:32:00.000Z', 'Europe/Belgrade');
    expect(formatDateTime('2026-08-25T12:32:00.000Z')).toBe(explicit);
  });

  it('postuje eksplicitnu timezone vrednost umesto default-a', () => {
    const utc = formatDateTime('2026-08-25T12:32:00.000Z', 'UTC');
    expect(utc).toBe('25.08.2026 12:32');
  });

  it('ispravno obradjuje zimsko racunanje vremena', () => {
    // Januar: Europe/Belgrade je CET (UTC+1).
    expect(formatDateTime('2026-01-15T12:00:00.000Z')).toBe('15.01.2026 13:00');
  });

  it('prihvata Date instancu', () => {
    const date = new Date('2026-08-25T12:32:00.000Z');
    expect(formatDateTime(date)).toBe('25.08.2026 14:32');
  });

  it('puca na nevalidnom datumu', () => {
    expect(() => formatDateTime('nije-datum')).toThrow(TypeError);
  });
});
