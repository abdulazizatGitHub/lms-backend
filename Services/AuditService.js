import prisma from '../Config/prisma.js';

/**
 * Enterprise Audit Service
 * Responsibility: Track critical user actions across the system.
 * Design: Non-blocking execution to ensure core business flow integrity.
 */
class AuditService {
  /**
   * Log an action in the background.
   * @param {Object} params - Audit parameters
   * @param {string} params.userId - The ID of the user performing the action
   * @param {string} params.action - Action constant (e.g., 'CREATE_PATIENT')
   * @param {string} params.entityType - Entity involved (e.g., 'patient')
   * @param {string} params.entityId - ID of the entity affected
   * @param {string} params.description - Human-readable detail
   */
  async log({ userId, action, entityType, entityId, description }) {
    try {
      // Fire and forget (executed in background conceptually since we don't 'await' it in services)
      await prisma.auditLog.create({
        data: {
          userId,
          action,
          entityType,
          entityId,
          description
        }
      });
      // console.log(`[AUDIT] ${action} by ${userId} on ${entityType}:${entityId}`);
    } catch (error) {
      // CAPTURE failure but do NOT BLOCK main operation
      console.error('[AUDIT_LOG_FAILURE]', {
        userId,
        action,
        error: error.message
      });
      // In production, you might send this to a dedicated logging service like Sentry or Winston
    }
  }
}

export default new AuditService();
