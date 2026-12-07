import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);

describe('student ID OCR assets', () => {
  it('ships the English Tesseract model locally instead of relying on a runtime CDN fetch', () => {
    const languageDataPath = join(dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int');
    assert.equal(existsSync(join(languageDataPath, 'eng.traineddata.gz')), true);
  });
});
