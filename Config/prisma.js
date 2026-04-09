import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  // Log queries in development
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

export default prisma;
