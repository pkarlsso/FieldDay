import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_SECURITY_HEADERS,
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
