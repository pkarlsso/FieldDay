import { isIP } from 'node:net';

export function assertSafeStagingTarget(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('TARGET_URL must be a complete https staging URL.');
  }

  const host = url.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || isIP(host) !== 0;
  const looksLikeStaging = host.includes('staging') || host.includes('stage') || host.includes('test');
  const knownProduction = [
    'sgbtn5pq84.execute-api.us-east-2.amazonaws.com',
    'fieldday-api-prod-v2'
  ];

  if (url.protocol !== 'https:' && !isLocal) {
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

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const target = assertSafeStagingTarget(process.argv[2]);
    console.log(`Approved safe system-test target: ${target}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
