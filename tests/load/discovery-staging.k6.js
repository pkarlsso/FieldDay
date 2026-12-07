/* global __ENV */
import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { assertSafeStagingTarget } from '../../scripts/staging-target.mjs';

// Deliberately requires an explicit non-production endpoint. Load tests are
// only for a dedicated staging environment with an approved traffic budget.
const baseUrl = (__ENV.FIELD_DAY_LOAD_URL || '').replace(/\/$/, '');
if (!baseUrl) fail('Set FIELD_DAY_LOAD_URL to the approved staging API URL.');
try {
  assertSafeStagingTarget(baseUrl);
} catch (error) {
  fail(error.message);
}

const discoveryDuration = new Trend('discovery_duration', true);
const graphql = `${baseUrl}/graphql`;

export const options = {
  maxRedirects: 0,
  stages: [
    { duration: '30s', target: Number(__ENV.K6_START_VUS || 5) },
    { duration: '1m', target: Number(__ENV.K6_TARGET_VUS || 5) },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    discovery_duration: ['p(95)<1000'],
  },
};

const discoveryQuery = JSON.stringify({
  query: 'query LoadDiscovery { getSessions(status: "upcoming") { id sport location startsAt } }',
});

export default function () {
  const health = http.get(`${baseUrl}/health`);
  check(health, { 'health is successful': (response) => response.status === 200 });

  const discovery = http.post(graphql, discoveryQuery, {
    headers: { 'Content-Type': 'application/json' },
  });
  discoveryDuration.add(discovery.timings.duration);
  check(discovery, {
    'discovery responds successfully': (response) => response.status === 200,
    'discovery returns no GraphQL errors': (response) => !response.json('errors'),
  });
  sleep(1);
}
