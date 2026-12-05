const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('node:http');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-ecrop-zp-unit-tests';
process.env.NODE_ENV = 'test';

const createApp = require('../app');

function httpRequest(port, method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

test('ECROP-zp API health, auth protection, and static security rules', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();

  t.after(() => server.close());

  await t.test('GET /api/health returns 200', async () => {
    const res = await httpRequest(port, 'GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  await t.test('GET /api/cart without JWT returns 401', async () => {
    const res = await httpRequest(port, 'GET', '/api/cart');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  await t.test('GET /api/admin/stats without JWT returns 401', async () => {
    const res = await httpRequest(port, 'GET', '/api/admin/stats');
    assert.equal(res.status, 401);
  });

  await t.test('GET /backend/.env is blocked (404)', async () => {
    const res = await httpRequest(port, 'GET', '/backend/.env');
    assert.equal(res.status, 404);
  });
});
