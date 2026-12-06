import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_SECURITY_HEADERS,
  applyApiSecurityHeaders,
  configureHttpSecurity
} from '../../src/utils/httpSecurity.js';

test('HTTP security configuration removes Express fingerprint and sets API-safe headers', () => {
  const disabled = [];
  let middleware;
  const app = {
    disable(name) {
      disabled.push(name);
    },
    use(handler) {
      middleware = handler;
    }
  };
  const headers = {};
  let nextCalls = 0;

  configureHttpSecurity(app);
  middleware({}, {
    setHeader(name, value) {
      headers[name] = value;
    }
  }, () => {
    nextCalls += 1;
  });

  assert.deepEqual(disabled, ['x-powered-by']);
  assert.equal(nextCalls, 1);
  assert.deepEqual(headers, API_SECURITY_HEADERS);
});

test('security middleware sends the expected browser protection policies', () => {
  const headers = {};
  applyApiSecurityHeaders({}, { setHeader: (name, value) => { headers[name] = value; } }, () => {});
  assert.deepEqual(headers, {
    'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
});

test('security middleware continues the request exactly once after setting headers', () => {
  const calls = [];
  applyApiSecurityHeaders({}, { setHeader: (name) => calls.push(name) }, () => calls.push('next'));
  assert.equal(calls.filter((call) => call === 'next').length, 1);
  assert.equal(calls.at(-1), 'next');
  assert.equal(calls.length, Object.keys(API_SECURITY_HEADERS).length + 1);
});
