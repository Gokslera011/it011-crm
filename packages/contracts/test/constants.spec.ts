import { API_PREFIX, DEFAULT_TIMEZONE, HEALTH_PATHS, METRICS_PATH } from '../src/constants';
import { ApiErrorCode, REQUEST_ID_HEADER } from '../src/api-error';

describe('zakljucane konstante', () => {
  it('default timezone je Europe/Belgrade (OQ-26)', () => {
    expect(DEFAULT_TIMEZONE).toBe('Europe/Belgrade');
  });

  it('default timezone je validan IANA identifikator', () => {
    expect(() =>
      new Intl.DateTimeFormat('sr-RS', { timeZone: DEFAULT_TIMEZONE }).format(new Date()),
    ).not.toThrow();
  });

  it('API prefiks je "api" (DEC-03 same-origin)', () => {
    expect(API_PREFIX).toBe('api');
  });

  it('metrics putanja je izvan API prefiksa', () => {
    expect(METRICS_PATH.startsWith(API_PREFIX)).toBe(false);
  });

  it('health putanje su definisane', () => {
    expect(HEALTH_PATHS.live).toBe('health/live');
    expect(HEALTH_PATHS.ready).toBe('health/ready');
  });

  it('request id header je lowercase', () => {
    expect(REQUEST_ID_HEADER).toBe(REQUEST_ID_HEADER.toLowerCase());
  });

  it('svaki error kod je jednak svom kljucu', () => {
    for (const [key, value] of Object.entries(ApiErrorCode)) {
      expect(value).toBe(key);
    }
  });
});
