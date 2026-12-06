/* global __ENV */
import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Trend } from 'k6/metrics';

// Deliberately requires an explicit non-production endpoint. Load tests are
// only for a dedicated staging environment with an approved traffic budget.
const baseUrl = (__ENV.FIELD_DAY_LOAD_URL || '').replace(/\/$/, '');
if (!baseUrl) fail('Set FIELD_DAY_LOAD_URL to the approved staging API URL.');
const target = /^https?:\/\/([a-z0-9.-]+)(?::\d+)?(\/[^?#\s]*)?$/i.exec(baseUrl);
if (!target) fail('FIELD_DAY_LOAD_URL must be a complete staging URL.');
const host = target[1].toLowerCase();
const path = target[2] || '/';
const isLocal = host === 'localhost' || host === '127.0.0.1';
const looksLikeStaging = /(^|[.-])(?:staging|stage|test)([.-]|$)/.test(host)
  || (/^[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(host)
    && /^\/(?:staging|stage|test)(?:\/|$)/i.test(path));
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
