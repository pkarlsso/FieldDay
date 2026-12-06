import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSafeStagingTarget } from '../scripts/assert-staging-target.mjs';

test('accepts clearly named HTTPS staging targets', () => {
  assert.equal(
    assertSafeStagingTarget('https://fieldday-api-staging.example.com/health'),
    'https://fieldday-api-staging.example.com/health'
  );
});

test('accepts an HTTPS API Gateway URL only when its path names the staging stage', () => {
  assert.equal(
    assertSafeStagingTarget('https://exampleid.execute-api.us-east-2.amazonaws.com/staging/health'),
    'https://exampleid.execute-api.us-east-2.amazonaws.com/staging/health'
  );
});

test('rejects the known FieldDay production API', () => {
  assert.throws(
    () => assertSafeStagingTarget('https://sgbtn5pq84.execute-api.us-east-2.amazonaws.com/graphql'),
    /production endpoint/
  );
});

test('rejects ambiguous non-local hosts', () => {
  for (const target of ['http://192.0.2.1', 'https://latest.example.com', 'https://backstage.example.com', 'https://api.example.com/staging']) {
    assert.throws(() => assertSafeStagingTarget(target));
  }
  assert.throws(() => assertSafeStagingTarget('https://api.example.com/graphql'), /staging or test host/);
});
