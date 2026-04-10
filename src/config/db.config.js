const { PrismaClient } = require('@prisma/client');
const env = require('./env.config');

// =============================================================================
// DATABASE — Prisma Client Singleton
// =============================================================================
// A single PrismaClient instance is reused across the app to avoid
// exhausting the connection pool.
// =============================================================================

const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development'
    ? [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ]
    : [{ emit: 'stdout', level: 'error' }],
});

// Log slow queries in development
if (env.NODE_ENV === 'development') {
  prisma.$on('query', (e) => {
    if (e.duration > 500) {
      console.warn(`⚠️  Slow query (${e.duration}ms): ${e.query}`);
    }
  });
}

const connectDB = async () => {
  const logger = require('../utils/logger.util');
  try {
    await prisma.$connect();
    logger.info('✅ Database connected');
  } catch (error) {
    logger.error('❌ Database connection failed', { error: error.message });
    process.exit(1);
  }
};

module.exports = { prisma, connectDB };
