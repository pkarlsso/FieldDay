// Shared by the Node system-test guard and the k6 staging test. Keep this
// module free of Node-only APIs so k6 can import the same policy.
export function assertSafeStagingTarget(rawUrl) {
  const parsed = typeof rawUrl === 'string'
    && /^([a-z][a-z\d+.-]*):\/\/([^/?#\s]+)(\/[^?#\s]*)?$/i.exec(rawUrl);
  if (!parsed) {
    throw new Error('TARGET_URL must be a complete https staging URL.');
  }

  const [, protocolValue, authority, pathname = '/'] = parsed;
  const protocol = protocolValue.toLowerCase();
  const authorityParts = /^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::(\d+))?$/i.exec(authority);
  if (!authorityParts) throw new Error('TARGET_URL must be a complete https staging URL.');
  const host = authorityParts[1].toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  const apiGatewayHost = /^[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(host);
  const stagingHost = /(^|[.-])(?:staging|stage|test)([.-]|$)/.test(host);
  const stagingApiGatewayPath = /^\/(?:staging|stage|test)(?:\/|$)/i.test(pathname);
  const knownProductionApi = host === 'sgbtn5pq84.execute-api.us-east-2.amazonaws.com';
  const knownProductionEnvironment = host === 'fieldday-api-prod-v2' || host.startsWith('fieldday-api-prod-v2.');

  if (authority.includes('@') || /[?#]/.test(rawUrl)
    || (protocol !== 'https' && !(isLocal && protocol === 'http'))) {
    throw new Error('Only https staging targets are allowed outside local development.');
  }
  if (knownProductionApi || knownProductionEnvironment) {
    throw new Error('The known FieldDay production endpoint is never a permitted scan target.');
  }
  if (!isLocal && !(stagingHost || (apiGatewayHost && stagingApiGatewayPath))) {
    throw new Error('TARGET_URL must clearly identify a staging or test host.');
  }
  return `${protocol}://${host}${authorityParts[2] ? `:${authorityParts[2]}` : ''}${pathname}`;
}
