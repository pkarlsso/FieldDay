// Run against the actual backend HTTP server started by the CI backend job.
import assert from 'node:assert/strict';

const base = `http://127.0.0.1:${process.env.PORT || 4000}`;
const expected = {
  'content-security-policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY'
};

function checkHeaders(response) {
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(response.headers.get(name), value, `${response.status}: ${name}`);
  }
  assert.equal(response.headers.get('x-powered-by'), null);
}

const health = await fetch(`${base}/health`);
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), { status: 'ok' });
checkHeaders(health);

const graphql = await fetch(`${base}/graphql`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ query: '{ __typename }' })
});
assert.equal(graphql.status, 200);
assert.deepEqual(await graphql.json(), { data: { __typename: 'Query' } });
checkHeaders(graphql);

const blocked = await fetch(`${base}/graphql`, {
  method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://untrusted.example' },
  body: JSON.stringify({ query: '{ __typename }' })
});
assert.equal(blocked.status, 403);
assert.deepEqual(await blocked.json(), { error: 'Cross-origin request blocked' });
checkHeaders(blocked);

process.stdout.write('HTTP security headers verified on health, GraphQL and blocked requests\n');
