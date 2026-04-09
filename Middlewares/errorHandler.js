import { Prisma } from '@prisma/client';

/**
 * Global Error Handler Middleware
 * Intercepts common Prisma errors (P2002, P2003, etc.) and
 * returns user-friendly API messages.
 */
export const prismaErrorHandler = (err, req, res, next) => {
  console.error('[DATABASE_ERROR]', err);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // Unique constraint violation
    if (err.code === 'P2002') {
      const field = err.meta?.target?.[0] || 'Field';
      return res.status(400).json({ 
        message: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.` 
      });
    }

    // Foreign key constraint violation
    if (err.code === 'P2003') {
      return res.status(400).json({ 
        message: 'Related record not found or could not be assigned.' 
      });
    }

    // Record not found
    if (err.code === 'P2025') {
      return res.status(404).json({ 
        message: 'Record not found.' 
      });
    }
  }

  // Fallback for other errors
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error'
  });
};
