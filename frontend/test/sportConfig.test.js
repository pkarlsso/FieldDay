/* global test, expect */
import { fallbackSport, getSportConfig, sports } from '../src/fieldday/theme';

test('recognizes sport names regardless of capitalization and surrounding whitespace', () => {
  expect(getSportConfig('  bAsKeTbAlL  ')).toBe(sports.Basketball);
  expect(getSportConfig('SOCCER')).toBe(sports.Soccer);
  expect(getSportConfig('Tennis')).toBe(sports.Tennis);
});

test('uses the generic sport icon for unknown or missing values', () => {
  for (const value of ['custom sport', '', '  ', null, undefined, 42, '__proto__']) {
    expect(getSportConfig(value)).toBe(fallbackSport);
  }
});
