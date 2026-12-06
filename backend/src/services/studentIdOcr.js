import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const englishLanguageDataPath = join(dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int');

// OCR runs inside the FieldDay backend process. It receives a checked image
// buffer, returns plain text to the caller, and does not write an image or the
// recognized text to MongoDB, object storage, logs, or Gorse.
const OCR_TIMEOUT_MS = 45_000;
let workerPromise;
let recognitionQueue = Promise.resolve();

function withTimeout(promise) {
  let timeout;
  const timed = new Promise((_, reject) => {
    timeout = setTimeout(() => reject(new Error('Student ID reading timed out. Try a clearer image.')), OCR_TIMEOUT_MS);
  });
  return Promise.race([promise, timed]).finally(() => clearTimeout(timeout));
}

export async function readStudentIdText(imageBytes) {
  // Keep one English model per backend process. Its files ship as a backend
  // dependency, so the first scan does not need a runtime CDN request.
  workerPromise ||= import('tesseract.js').then(({ createWorker }) => createWorker('eng', undefined, {
    logger: () => {},
    langPath: englishLanguageDataPath,
    // Language data is not user evidence, but it still belongs in ephemeral
    // server storage rather than the application checkout.
    cachePath: join(tmpdir(), 'fieldday-tesseract')
  })).catch((error) => {
    workerPromise = undefined;
    throw error;
  });
  const job = recognitionQueue.then(async () => {
    const worker = await workerPromise;
    const result = await withTimeout(worker.recognize(imageBytes));
    return String(result?.data?.text || '');
  });
  // Serialize recognition because one Tesseract worker is not a safe parallel
  // execution pool. A rejected request must not block the next one.
  recognitionQueue = job.catch(() => {});
  return job;
}
