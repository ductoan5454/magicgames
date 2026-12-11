// k6 load scenarios for the Magic Games portal. Select with SCENARIO=smoke|baseline|stress|spike|soak.
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://127.0.0.1:3000';
const SCENARIOS = {
  smoke: { executor: 'constant-vus', vus: 2, duration: '30s' },
  baseline: { executor: 'constant-vus', vus: 20, duration: '1m' },
  stress: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '1m', target: 50 }, { duration: '2m', target: 100 }, { duration: '1m', target: 0 }] },
  spike: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '10s', target: 150 }, { duration: '30s', target: 150 }, { duration: '10s', target: 0 }] },
  soak: { executor: 'constant-vus', vus: 20, duration: '30m' },
};
const name = __ENV.SCENARIO || 'smoke';
export const options = {
  scenarios: { [name]: SCENARIOS[name] },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{type:page}': ['p(95)<800'],
    'http_req_duration{type:api}': ['p(95)<300'],
  },
};
const GAMES = ['glow-serpent', 'rune-memory', 'crystal-slide', 'arcane-merge', 'mana-sweeper', 'spell-breaker'];
const QUERIES = ['snake', 'puzzle', 'memry', 'brick', 'merge', 'sweeper'];

// Each VU acts as a distinct client IP (the web proxy forwards the last X-Forwarded-For hop, as nginx sets it),
// so per-client rate limits behave like real traffic instead of throttling the whole test as one client.
const params = (type, name) => ({ tags: { type, name }, headers: { 'X-Forwarded-For': `10.${(__VU >> 16) & 255}.${(__VU >> 8) & 255}.${__VU & 255}` } });

export default function () {
  const g = GAMES[Math.floor(Math.random() * GAMES.length)];
  group('pages', () => {
    check(http.get(`${BASE}/`, params('page', 'home')), { 'home 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/game/${g}`, params('page', 'game')), { 'game 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/category/puzzle`, params('page', 'category')), { 'category 200': (r) => r.status === 200 });
  });
  group('api', () => {
    const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
    check(http.get(`${BASE}/api/v1/search/suggest?q=${q}`, params('api', 'suggest')), { 'suggest 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/api/v1/games?limit=24`, params('api', 'list')), { 'list 200': (r) => r.status === 200 });
  });
  sleep(1);
}
