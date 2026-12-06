import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { assertSafeStagingTarget } from './staging-target.mjs';

export { assertSafeStagingTarget };

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const target = assertSafeStagingTarget(process.argv[2]);
    console.log(`Approved safe system-test target: ${target}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
