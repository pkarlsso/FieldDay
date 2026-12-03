// The backend only serves JSON and WebSocket upgrade responses. These headers
// keep browser clients from treating API responses as a document while leaving
// GraphQL, native requests, CORS, and Socket.IO behavior unchanged.
export const API_SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY'
};

export function applyApiSecurityHeaders(_req, res, next) {
  for (const [name, value] of Object.entries(API_SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
  next();
}

export function configureHttpSecurity(app) {
  // Express exposes this by default. Removing it avoids advertising the
  // framework version to unauthenticated clients.
  app.disable('x-powered-by');
  app.use(applyApiSecurityHeaders);
}
