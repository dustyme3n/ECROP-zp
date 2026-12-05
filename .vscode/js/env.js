/**
 * Frontend environment configuration for ECROP-zp.
 * Override API_BASE_URL here if deploying frontend and backend on separate origins.
 */
(function initEnv() {
  const isLocalBackend =
    window.location.protocol === 'http:' || window.location.protocol === 'https:'
      ? window.location.port === '5000'
      : false;

  const defaultApiUrl = isLocalBackend
    ? `${window.location.origin}/api`
    : 'http://localhost:5000/api';

  window.ECROP_ENV = Object.assign(
    {
      API_BASE_URL: defaultApiUrl
    },
    window.ECROP_ENV || {}
  );
})();
