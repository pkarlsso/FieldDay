import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function assertSafeStagingTarget(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('TARGET_URL must be a complete https staging URL.');
  }

  const host = url.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  // API Gateway execution URLs use an opaque API id in the hostname. Permit
  // those only when the path explicitly selects a staging/test stage; this
  // keeps the production default stage unscannable.
  const looksLikeStaging = /(^|[.-])(?:staging|stage|test)([.-]|$)/.test(host)
    || (/^[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(host)
      && /^\/(?:staging|stage|test)(?:\/|$)/i.test(url.pathname));
  const knownProduction = [
    'sgbtn5pq84.execute-api.us-east-2.amazonaws.com',
    'fieldday-api-prod-v2'
  ];

  if (url.username || url.password || url.search || url.hash
    || (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:'))) {
    throw new Error('Only https staging targets are allowed outside local development.');
  }
  if (knownProduction.some((productionHost) => host.includes(productionHost))) {
    throw new Error('The known FieldDay production endpoint is never a permitted scan target.');
  }
  if (!isLocal && !looksLikeStaging) {
    throw new Error('TARGET_URL must clearly identify a staging or test host.');
  }
  return url.toString();
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const target = assertSafeStagingTarget(process.argv[2]);
    console.log(`Approved safe system-test target: ${target}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
