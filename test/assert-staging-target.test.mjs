import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSafeStagingTarget } from '../scripts/assert-staging-target.mjs';

test('accepts clearly named HTTPS staging targets', () => {
  assert.equal(
    assertSafeStagingTarget('https://fieldday-api-staging.example.com/health'),
    'https://fieldday-api-staging.example.com/health'
  );
});

test('rejects the known FieldDay production API', () => {
  assert.throws(
    () => assertSafeStagingTarget('https://sgbtn5pq84.execute-api.us-east-2.amazonaws.com/graphql'),
    /production endpoint/
  );
});

test('rejects ambiguous non-local hosts', () => {
  assert.throws(() => assertSafeStagingTarget('https://api.example.com/graphql'), /staging or test host/);
});
