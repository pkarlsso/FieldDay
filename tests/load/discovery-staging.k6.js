/* global __ENV */
import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Trend } from 'k6/metrics';

// Deliberately requires an explicit non-production endpoint. Load tests are
// only for a dedicated staging environment with an approved traffic budget.
const baseUrl = (__ENV.FIELD_DAY_LOAD_URL || '').replace(/\/$/, '');
if (!baseUrl) fail('Set FIELD_DAY_LOAD_URL to the approved staging API URL.');
if (!/^https?:\/\/[^/]+/i.test(baseUrl)) {
  fail('FIELD_DAY_LOAD_URL must be a complete staging URL.');
}
// k6 does not expose the browser/Node URL global, so parse only the host and
// path portions needed by this small safety guard.
const host = baseUrl.replace(/^https?:\/\//i, '').split('/')[0].split(':')[0].toLowerCase();
const path = baseUrl.replace(/^https?:\/\/[^/]+/i, '');
const isLocal = host === 'localhost' || host === '127.0.0.1';
const looksLikeStaging = host.includes('staging') || host.includes('stage') || host.includes('test')
  || /\/(?:staging|stage|test)(?:\/|$)/i.test(path);
const knownProduction = [
  'sgbtn5pq84.execute-api.us-east-2.amazonaws.com',
  'fieldday-api-prod',
  'elasticbeanstalk.com',
];
if (!isLocal && !/^https:\/\//i.test(baseUrl)) {
  fail('Refusing a non-HTTPS non-local target. Use approved staging.');
}
if (knownProduction.some((productionHost) => host.includes(productionHost)) || (!isLocal && !looksLikeStaging)) {
  fail('Refusing to load test a production or ambiguous URL. Use approved staging.');
}

const discoveryDuration = new Trend('discovery_duration', true);
const graphql = `${baseUrl}/graphql`;

export const options = {
  stages: [
    { duration: '30s', target: Number(__ENV.K6_START_VUS || 5) },
    { duration: '1m', target: Number(__ENV.K6_TARGET_VUS || 25) },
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
