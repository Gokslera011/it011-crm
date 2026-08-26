import { Logger } from '@nestjs/common';

/**
 * Nest logger se utisava u testovima.
 *
 * Testovi error putanja namerno izazivaju greske; njihovi stack trace-ovi
 * u izlazu testova samo prikrivaju stvarne padove.
 */
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
});

afterAll(() => {
  jest.restoreAllMocks();
});
