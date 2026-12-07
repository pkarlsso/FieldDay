import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSafeStagingTarget } from '../scripts/assert-staging-target.mjs';

test('accepts clearly named HTTPS staging targets', () => {
  assert.equal(
    assertSafeStagingTarget('https://fieldday-api-staging.example.com/health'),
    'https://fieldday-api-staging.example.com/health'
  );
});

test('accepts localhost over HTTP for a local smoke test', () => {
  assert.equal(assertSafeStagingTarget('http://localhost:4000/health'), 'http://localhost:4000/health');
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
  for (const target of ['http://192.0.2.1', 'https://latest.example.com', 'https://contest.example.com', 'https://backstage.example.com', 'https://api.example.com/staging']) {
    assert.throws(() => assertSafeStagingTarget(target));
  }
  assert.throws(() => assertSafeStagingTarget('https://api.example.com/graphql'), /staging or test host/);
});

test('rejects URL credentials, query strings, and fragments', () => {
  for (const target of [
    'https://user:pass@fieldday-api-staging.example.com',
    'https://fieldday-api-staging.example.com?token=secret',
    'https://fieldday-api-staging.example.com#fragment'
  ]) assert.throws(() => assertSafeStagingTarget(target));
});
