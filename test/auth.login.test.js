import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express, { Router } from 'express';
import session from 'express-session';
import { csrfProtection } from '../src/featuers/auth/csrf.middleware.js';
import { createLoginHandler, createMeHandler } from '../src/featuers/auth/auth.router.js';
import { requireAuth } from '../src/featuers/auth/auth.middleware.js';

const csrfToken = 'test-csrf-token';
const user = {
  id: 'user-123',
  email: 'person@example.com',
  name: 'Test Person',
  password_hash: 'hashed-password',
};

class FailingStore extends session.MemoryStore {
  failWrites = false;

  set(sessionId, sessionData, callback) {
    if (this.failWrites) {
      this.failWrites = false;
      callback(new Error('Simulated session store failure'));
      return;
    }
    super.set(sessionId, sessionData, callback);
  }
}

function createApp(store, calls) {
  const app = express();
  app.use(express.json());
  app.use(session({
    name: 'test.sid',
    secret: 'test-session-secret',
    store,
    resave: false,
    saveUninitialized: false,
  }));
  app.use((req, res, next) => {
    if (!req.session.csrfToken) req.session.csrfToken = csrfToken;
    next();
  });
  app.use(csrfProtection);
  app.get('/auth/csrf-token', (req, res) => {
    res.json({ csrfToken: req.session.csrfToken });
  });

  const router = Router();
  router.post('/login', createLoginHandler({
    findUserByEmail: async (email) => {
      calls.findUserByEmail += 1;
      return email === user.email ? user : null;
    },
    verifyPassword: async (password, passwordHash) => {
      calls.verifyPassword += 1;
      return password === 'correct-password' && passwordHash === user.password_hash;
    },
  }));
  router.get('/me', requireAuth, createMeHandler({
    findUserById: async (id) => id === user.id
      ? { id: user.id, email: user.email, name: user.name }
      : null,
  }));
  app.use('/auth', router);

  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ error: err.message });
  });
  return app;
}

async function withServer(run, store = new session.MemoryStore()) {
  const calls = { findUserByEmail: 0, verifyPassword: 0 };
  const server = createApp(store, calls).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await run(`http://127.0.0.1:${port}`, store, calls);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((err) => err ? reject(err) : resolve());
    });
  }
}

function cookiePair(response) {
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie, 'expected a Set-Cookie response header');
  return setCookie.split(';', 1)[0];
}

function sessionId(cookie) {
  const value = decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1));
  assert.ok(value.startsWith('s:'), 'expected a signed session cookie');
  return value.slice(2, value.lastIndexOf('.'));
}

async function createPreLoginSession(baseUrl) {
  const response = await fetch(`${baseUrl}/auth/csrf-token`);
  assert.equal(response.status, 200);
  return {
    cookie: cookiePair(response),
    csrfToken: (await response.json()).csrfToken,
  };
}

function login(baseUrl, { cookie, token = csrfToken, password = 'correct-password' } = {}) {
  const headers = {
    'content-type': 'application/json',
    'x-csrf-token': token,
  };
  if (cookie) headers.cookie = cookie;

  return fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: user.email, password }),
  });
}

test('login without an incoming session creates a new session', async () => {
  await withServer(async (baseUrl) => {
    const response = await login(baseUrl);

    assert.equal(response.status, 200);
    assert.ok(cookiePair(response));
    assert.deepEqual(await response.json(), {
      user: { id: user.id, email: user.email, name: user.name },
    });
  });
});

test('login regenerates the session ID and rotates the CSRF token', async () => {
  await withServer(async (baseUrl) => {
    const before = await createPreLoginSession(baseUrl);
    const response = await login(baseUrl, {
      cookie: before.cookie,
      token: before.csrfToken,
    });

    assert.equal(response.status, 200);
    const afterCookie = cookiePair(response);
    assert.notEqual(sessionId(afterCookie), sessionId(before.cookie));

    const meResponse = await fetch(`${baseUrl}/auth/me`, {
      headers: { cookie: afterCookie },
    });
    assert.equal(meResponse.status, 200);
    const me = await meResponse.json();
    assert.deepEqual(me.user, { id: user.id, email: user.email, name: user.name });
    assert.equal(typeof me.csrfToken, 'string');
    assert.notEqual(me.csrfToken, before.csrfToken);

    const csrfResponse = await fetch(`${baseUrl}/auth/csrf-token`, {
      headers: { cookie: afterCookie },
    });
    assert.equal((await csrfResponse.json()).csrfToken, me.csrfToken);

    const staleTokenResponse = await login(baseUrl, {
      cookie: afterCookie,
      token: before.csrfToken,
    });
    assert.equal(staleTokenResponse.status, 403);
  });
});

test('bad password returns 401 without regenerating the session', async () => {
  await withServer(async (baseUrl, _store, calls) => {
    const before = await createPreLoginSession(baseUrl);
    const response = await login(baseUrl, {
      cookie: before.cookie,
      token: before.csrfToken,
      password: 'wrong-password',
    });

    assert.equal(response.status, 401);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(calls.findUserByEmail, 1);
    assert.equal(calls.verifyPassword, 1);

    const after = await fetch(`${baseUrl}/auth/csrf-token`, {
      headers: { cookie: before.cookie },
    });
    assert.equal((await after.json()).csrfToken, before.csrfToken);
  });
});

test('bad CSRF header is rejected before the login handler runs', async () => {
  await withServer(async (baseUrl, _store, calls) => {
    const before = await createPreLoginSession(baseUrl);
    const response = await login(baseUrl, {
      cookie: before.cookie,
      token: 'wrong-csrf-token',
    });

    assert.equal(response.status, 403);
    assert.equal(calls.findUserByEmail, 0);
    assert.equal(calls.verifyPassword, 0);
  });
});

test('session store write failure returns 500 instead of a successful login', async () => {
  const store = new FailingStore();
  await withServer(async (baseUrl, activeStore) => {
    const before = await createPreLoginSession(baseUrl);
    activeStore.failWrites = true;

    const response = await login(baseUrl, {
      cookie: before.cookie,
      token: before.csrfToken,
    });

    assert.equal(response.status, 500);
  }, store);
});
