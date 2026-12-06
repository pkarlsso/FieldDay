# Sport marker tests - 2026-12-06

Tester: Uma Srinivas. Scope: issue #602, local frontend tests based on `dev`.

- `npm ci`: passed with a clean install.
- `npm run test --workspace frontend`: passed, 2 suites and 3 tests. The
  lookup tests cover capitalization, whitespace, custom and missing names;
  the component test renders MapScreen with a mixed-case basketball session
  and checks that the basketball icon is selected instead of the fallback.
- `npm run test:unit` and `npm run check:backend`: passed.
- The existing backend HTTP and integration scripts passed against an isolated
  local MongoDB and backend server.
- `npm run lint`: passed with six existing backend warnings.
- `npm run build`: passed for the frontend.

The component test mocks native map and icon components. It does not verify
marker appearance or interaction on a physical device; those remain separate
from this automated coverage.
