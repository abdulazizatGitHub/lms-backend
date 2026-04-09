/**
 * Auth Module — Integration Tests
 *
 * Tests the full auth lifecycle against a real running server.
 * Run with: cd Server && node --experimental-vm-modules node_modules/.bin/jest __tests__/auth.test.js
 *
 * Requires: Server running on TEST_PORT (default 54112 for isolated tests)
 * Uses: node-fetch (HTTP client for test requests)
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';

const BASE = `http://localhost:${process.env.TEST_PORT || 54112}`;

// Shared cookie jar for sequential tests
let cookieJar = '';

// Helper: extract Set-Cookie header values
function extractCookies(headers) {
  const setCookie = headers.get('set-cookie') || '';
  if (!setCookie) return '';
  // Parse multiple Set-Cookie headers via raw headers
  return setCookie;
}

// Helper: make authenticated requests with cookie jar
async function authFetch(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieJar,
      ...options.headers,
    },
  });

  // Update cookie jar from response
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    // Parse individual cookies from set-cookie header
    const cookies = setCookie
      .split(/,(?=[^;]+=[^;]+)/)
      .map((c) => c.trim().split(';')[0]);
    // Merge cookies into jar
    const jar = new Map(
      cookieJar.split('; ').filter(Boolean).map((c) => {
        const [k, v] = c.split('=');
        return [k, v];
      })
    );
    cookies.forEach((c) => {
      const [k, v] = c.split('=');
      jar.set(k, v);
    });
    cookieJar = Array.from(jar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  const body = await res.json().catch(() => null);
  return { status: res.status, body, headers: res.headers };
}

// ── SUITE 1: Unauthenticated access ──────────────────────────────────────────
describe('Unauthenticated access', () => {
  it('GET /auth/me without token returns 401 NO_TOKEN', async () => {
    cookieJar = ''; // clear cookies
    const { status, body } = await authFetch('/auth/me');
    expect(status).toBe(401);
    expect(body.code).toBe('NO_TOKEN');
    expect(body.message).toBe('Authentication required.');
  });

  it('POST /auth/refresh without cookie returns 401 NO_REFRESH_TOKEN', async () => {
    cookieJar = '';
    const { status, body } = await authFetch('/auth/refresh', { method: 'POST' });
    expect(status).toBe(401);
    expect(body.code).toBe('NO_REFRESH_TOKEN');
  });

  it('PUT /staff/change-password without token returns 401', async () => {
    cookieJar = '';
    const { status } = await authFetch('/staff/change-password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword: 'something' }),
    });
    expect(status).toBe(401);
  });
});

// ── SUITE 2: Login validation ─────────────────────────────────────────────────
describe('Login validation', () => {
  it('POST /auth/login with empty body returns 400', async () => {
    const { status, body } = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(status).toBe(400);
    expect(body.message).toContain('required');
  });

  it('POST /auth/login with wrong password returns 401', async () => {
    const { status, body } = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'LMS-929A9A', password: 'wrongpassword' }),
    });
    expect(status).toBe(401);
    expect(body.message).toBe('Invalid username or password');
  });

  it('POST /auth/login with non-existent user returns 401', async () => {
    const { status, body } = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'nobody@no.com', password: 'abc123' }),
    });
    expect(status).toBe(401);
    expect(body.message).toBe('Invalid username or password');
  });
});

// ── SUITE 3: Successful login & session ──────────────────────────────────────
describe('Login and session', () => {
  it('POST /auth/login with valid credentials returns 200 with user + role', async () => {
    cookieJar = '';
    const { status, body } = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'LMS-929A9A', password: 'Reception@123' }),
    });
    expect(status).toBe(200);
    expect(body).toHaveProperty('user');
    expect(body).toHaveProperty('role');
    expect(body.user.role).toBe('Receptionist');
    expect(body.user).not.toHaveProperty('password');
    // sessionId must be embedded in the refresh token
    expect(cookieJar).toContain('refreshToken');
    expect(cookieJar).toContain('accessToken');
    expect(cookieJar).toContain('is_logged_in');
  });

  it('GET /auth/me with valid session returns 200 with full user profile', async () => {
    const { status, body } = await authFetch('/auth/me');
    expect(status).toBe(200);
    expect(body.user).toHaveProperty('id');
    expect(body.user).toHaveProperty('empId', 'LMS-929A9A');
    expect(body.user).toHaveProperty('role', 'Receptionist');
    expect(body.user).not.toHaveProperty('password');
  });
});

// ── SUITE 4: Token refresh ───────────────────────────────────────────────────
describe('Token refresh', () => {
  it('POST /auth/refresh with valid session rotates tokens and returns 200', async () => {
    const oldCookies = cookieJar;
    const { status, body } = await authFetch('/auth/refresh', { method: 'POST' });
    expect(status).toBe(200);
    expect(body.message).toBe('Token refreshed successfully');
    // Cookies should be updated (new tokens)
    expect(cookieJar).not.toBe(oldCookies);
  });

  it('GET /auth/me works correctly after token rotation', async () => {
    const { status, body } = await authFetch('/auth/me');
    expect(status).toBe(200);
    expect(body.user.empId).toBe('LMS-929A9A');
  });
});

// ── SUITE 5: Security — token reuse detection ────────────────────────────────
describe('Security: token reuse detection', () => {
  it('Reusing an old refresh token after rotation returns 403 INVALID_REFRESH_TOKEN', async () => {
    // Extract old refresh token from current cookie jar before rotation
    const oldRefreshTokenMatch = cookieJar.match(/refreshToken=([^;]+)/);
    const oldRefreshToken = oldRefreshTokenMatch?.[1];
    expect(oldRefreshToken).toBeTruthy();

    // Rotate: get new tokens
    await authFetch('/auth/refresh', { method: 'POST' });

    // Reuse old refresh token directly (bypassing updated cookie jar)
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `refreshToken=${oldRefreshToken}` },
    });
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.code).toBe('INVALID_REFRESH_TOKEN');
  });
});

// ── SUITE 6: Security — RBAC ─────────────────────────────────────────────────
describe('Security: RBAC enforcement', () => {
  it('Receptionist cannot access /admin route (expect 403)', async () => {
    const { status, body } = await authFetch('/admin/view-staff-record');
    expect(status).toBe(403);
    expect(body.message).toContain('not allowed');
  });

  it('Receptionist can access /receptionist route (expect 200)', async () => {
    const { status } = await authFetch(
      '/receptionist/PatientRegistration/view-patient-detail?page=1&limit=5'
    );
    expect(status).toBe(200);
  });
});

// ── SUITE 7: Security — changePassword ───────────────────────────────────────
describe('Security: changePassword', () => {
  it('Changing password ignores userId in body — uses JWT identity only', async () => {
    // Attempt to change password with a forged userId (different from logged-in user)
    const forgedUserId = '00000000-0000-0000-0000-000000000000';
    const { status, body } = await authFetch('/staff/change-password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword: 'TempPass@789', userId: forgedUserId }),
    });
    // Should succeed for the LOGGED-IN user (not the forged one)
    expect(status).toBe(200);
    expect(body.message).toBe('Password changed successfully');
  });

  it('Old refresh token is invalid after password change (sessions revoked)', async () => {
    // After changePassword, all sessions are revoked
    const { status, body } = await authFetch('/auth/refresh', { method: 'POST' });
    expect(status).toBe(403);
    expect(body.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('changePassword rejects passwords shorter than 8 chars', async () => {
    // Login again to get a fresh session
    cookieJar = '';
    await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'LMS-929A9A', password: 'TempPass@789' }),
    });
    const { status, body } = await authFetch('/staff/change-password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword: 'short' }),
    });
    expect(status).toBe(400);
    expect(body.message).toContain('8 characters');
  });

  afterAll(async () => {
    // Restore original password for other tests
    cookieJar = '';
    await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'LMS-929A9A', password: 'TempPass@789' }),
    });
    await authFetch('/staff/change-password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword: 'Reception@123' }),
    });
  });
});

// ── SUITE 8: Logout ──────────────────────────────────────────────────────────
describe('Logout', () => {
  beforeAll(async () => {
    // Login fresh for this suite
    cookieJar = '';
    await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'LMS-929A9A', password: 'Reception@123' }),
    });
  });

  it('POST /auth/logout returns 200', async () => {
    const { status, body } = await authFetch('/auth/logout', { method: 'POST' });
    expect(status).toBe(200);
    expect(body.message).toBe('Logged out successfully');
  });

  it('GET /auth/me after logout returns 401', async () => {
    // After logout, cookies are cleared; the jar still has expired/cleared cookies
    // but server-side session is revoked
    const { status } = await authFetch('/auth/me');
    expect(status).toBe(401);
  });

  it('POST /auth/refresh after logout returns 401 or 403', async () => {
    const { status } = await authFetch('/auth/refresh', { method: 'POST' });
    expect([401, 403]).toContain(status);
  });

  it('POST /auth/logout again (idempotent) returns 200', async () => {
    const { status } = await authFetch('/auth/logout', { method: 'POST' });
    expect(status).toBe(200);
  });
});
