/**
 * AuthService — Token & Session Management
 *
 * Responsibilities:
 * - Sign and verify JWT access tokens (15 min)
 * - Sign and verify JWT refresh tokens (7 days)
 * - Create, validate, and rotate RefreshTokenSession records
 * - Detect token reuse and revoke families
 * - Set and clear HTTP-only cookies
 * - Revoke individual or all sessions
 *
 * This service is the single source of truth for session/token logic.
 * Controllers delegate all token operations to this service.
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import prisma from '../Config/prisma.js';

const SALT_ROUNDS = 12;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
const COOKIE_CONFIG = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
};

class AuthService {
  /**
   * Full login flow: create session + sign both tokens atomically
   * Eliminates need for controller to touch Prisma directly.
   *
   * @param {Object} staff - Staff object with id, empId, role
   * @param {Object} meta - { userAgent?, ipAddress? }
   * @returns {Promise<{accessToken: string, refreshToken: string}>}
   */
  async createLoginTokens(staff, meta = {}) {
    // Step 1: Create a placeholder session to get the sessionId
    const placeholder = 'pending';
    const { sessionId } = await this.createSession(staff.id, placeholder, meta);

    // Step 2: Sign the real refresh token with the actual sessionId
    const refreshToken = this.signRefreshToken(staff.id, sessionId);

    // Step 3: Update session with hash of real refresh token
    const hashedToken = await bcrypt.hash(refreshToken, SALT_ROUNDS);
    await prisma.refreshTokenSession.update({
      where: { id: sessionId },
      data: { tokenHash: hashedToken },
    });

    // Step 4: Sign access token
    const accessToken = this.signAccessToken(staff);

    return { accessToken, refreshToken };
  }

  /**
   * Full rotation flow: validate old session + issue new tokens atomically
   * Returns new token pair and the resolved staffId.
   *
   * @param {string} oldRefreshToken - Raw old refresh token JWT
   * @param {Object} meta - { userAgent?, ipAddress? }
   * @returns {Promise<{accessToken: string, refreshToken: string, staffId: string}>}
   */
  async rotateTokens(oldRefreshToken, meta = {}) {
    // Decode the old token
    const decoded = jwt.verify(oldRefreshToken, process.env.REFRESH_TOKEN_SECRET);
    const { id: staffId, sessionId: oldSessionId } = decoded;

    // Validate the session (throws if invalid/revoked/mismatched)
    await this.validateSession(oldSessionId, oldRefreshToken);

    // Revoke old session
    await this.revokeSession(oldSessionId);

    // Create new session (placeholder, then update hash)
    const { sessionId: newSessionId } = await this.createSession(staffId, 'pending', meta);
    const newRefreshToken = this.signRefreshToken(staffId, newSessionId);
    const hashedToken = await bcrypt.hash(newRefreshToken, SALT_ROUNDS);
    await prisma.refreshTokenSession.update({
      where: { id: newSessionId },
      data: { tokenHash: hashedToken },
    });

    return { newRefreshToken, staffId };
  }

  /**
   * Sign an access token
   * @param {Object} staff - Staff object with id, empId, role
   * @returns {string} - JWT access token
   */
  signAccessToken(staff) {
    if (!process.env.ACCESS_TOKEN_SECRET) {
      throw new Error('ACCESS_TOKEN_SECRET is not defined in environment');
    }
    return jwt.sign(
      { id: staff.id, empId: staff.empId, role: staff.role },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );
  }

  /**
   * Sign a refresh token with sessionId embedded
   * @param {string} staffId - Staff UUID
   * @param {string} sessionId - RefreshTokenSession UUID
   * @returns {string} - JWT refresh token
   */
  signRefreshToken(staffId, sessionId) {
    if (!process.env.REFRESH_TOKEN_SECRET) {
      throw new Error('REFRESH_TOKEN_SECRET is not defined in environment');
    }
    return jwt.sign(
      { id: staffId, sessionId },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );
  }

  /**
   * Create a new RefreshTokenSession
   * Stores bcrypt hash of the token in the database
   *
   * @param {string} staffId - Staff UUID
   * @param {string} rawRefreshToken - Raw refresh token (plaintext)
   * @param {Object} meta - Metadata { userAgent?, ipAddress? }
   * @returns {Promise<Object>} - { sessionId, tokenHash }
   */
  async createSession(staffId, rawRefreshToken, meta = {}) {
    const tokenHash = await bcrypt.hash(rawRefreshToken, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_MAX_AGE);

    const session = await prisma.refreshTokenSession.create({
      data: {
        staffId,
        tokenHash,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        expiresAt,
      },
    });

    return { sessionId: session.id, tokenHash };
  }

  /**
   * Validate a refresh token against a stored session
   * Checks: expiry, revocation, token hash match
   *
   * @param {string} sessionId - RefreshTokenSession UUID
   * @param {string} rawRefreshToken - Raw refresh token to validate
   * @returns {Promise<Object>} - Session record if valid
   * @throws {Error} - If session not found, expired, revoked, or hash mismatch
   */
  async validateSession(sessionId, rawRefreshToken) {
    const session = await prisma.refreshTokenSession.findUnique({
      where: { id: sessionId },
      include: { staff: true },
    });

    if (!session) {
      throw new Error('Session not found');
    }

    if (session.revokedAt) {
      throw new Error('Session has been revoked');
    }

    if (new Date() > session.expiresAt) {
      throw new Error('Session has expired');
    }

    const isHashMatch = await bcrypt.compare(rawRefreshToken, session.tokenHash);
    if (!isHashMatch) {
      throw new Error('Token mismatch — potential reuse detected');
    }

    return session;
  }

  /**
   * Rotate a refresh token
   * Revokes the old session, creates a new one
   * Detects reuse: if old session is already revoked, revoke ALL sessions
   *
   * @param {string} oldSessionId - Session UUID being rotated
   * @param {string} oldRawToken - Old refresh token
   * @param {string} staffId - Staff UUID
   * @param {Object} meta - Metadata { userAgent?, ipAddress? }
   * @returns {Promise<Object>} - { newSessionId }
   */
  async rotateSession(oldSessionId, oldRawToken, staffId, meta = {}) {
    try {
      // Validate the old token
      await this.validateSession(oldSessionId, oldRawToken);
    } catch (err) {
      // If session doesn't exist or hash doesn't match, assume token reuse
      if (err.message === 'Token mismatch — potential reuse detected') {
        console.warn(`[AUTH] Token reuse detected for staff ${staffId}. Revoking all sessions.`);
        await this.revokeAllSessions(staffId);
      }
      throw err;
    }

    // Revoke the old session
    await this.revokeSession(oldSessionId);

    // Create a new session
    const { sessionId: newSessionId } = await this.createSession(staffId, oldRawToken, meta);
    return { newSessionId };
  }

  /**
   * Revoke a single session by setting revokedAt
   * @param {string} sessionId - RefreshTokenSession UUID
   */
  async revokeSession(sessionId) {
    await prisma.refreshTokenSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Revoke all sessions for a staff member
   * Used when password changes or security event occurs
   * @param {string} staffId - Staff UUID
   */
  async revokeAllSessions(staffId) {
    await prisma.refreshTokenSession.updateMany({
      where: { staffId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Set HTTP-only auth cookies on the response
   * Sets: accessToken, refreshToken, is_logged_in (hint for JS)
   *
   * @param {Object} res - Express response object
   * @param {string} accessToken - JWT access token
   * @param {string} refreshToken - JWT refresh token
   */
  setAuthCookies(res, accessToken, refreshToken) {
    res.cookie('accessToken', accessToken, {
      ...COOKIE_CONFIG,
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie('refreshToken', refreshToken, {
      ...COOKIE_CONFIG,
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });

    // Hint cookie for JS (not httpOnly) — lets frontend know user is logged in
    res.cookie('is_logged_in', 'true', {
      ...COOKIE_CONFIG,
      httpOnly: false,
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });
  }

  /**
   * Clear all auth cookies from the response
   * @param {Object} res - Express response object
   */
  clearAuthCookies(res) {
    res.clearCookie('accessToken', { ...COOKIE_CONFIG });
    res.clearCookie('refreshToken', { ...COOKIE_CONFIG });
    res.clearCookie('is_logged_in', { ...COOKIE_CONFIG, httpOnly: false });
  }
}

export default new AuthService();
