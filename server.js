const app = require('./src/app');
const env = require('./src/config/env.config');
const { connectDB, prisma } = require('./src/config/db.config');
const logger = require('./src/utils/logger.util');

// =============================================================================
// Server Entry Point
// =============================================================================
// Responsibilities:
//   1. Connect to the database
//   2. Start listening
//   3. Handle graceful shutdown on SIGTERM / SIGINT
//   4. Handle unhandled promise rejections and uncaught exceptions
// =============================================================================

const startServer = async () => {
  // Connect DB before accepting traffic
  await connectDB();

  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 Auth service started`, {
      port: env.PORT,
      environment: env.NODE_ENV,
      emailProvider: env.EMAIL_PROVIDER,
      smsProvider: env.SMS_PROVIDER,
    });
  });

  // ---------------------------------------------------------------------------
  // Graceful shutdown
  // ---------------------------------------------------------------------------
  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down gracefully`);

    server.close(async () => {
      logger.info('HTTP server closed');
      try {
        await prisma.$disconnect();
        logger.info('Database disconnected');
      } catch (err) {
        logger.error('Error disconnecting database', { error: err.message });
      }
      process.exit(0);
    });

    // Force exit if graceful shutdown takes too long
    setTimeout(() => {
      logger.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // ---------------------------------------------------------------------------
  // Safety nets — log and exit on unhandled errors
  // ---------------------------------------------------------------------------
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection', {
      reason: reason instanceof Error ? reason.message : reason,
      stack: reason instanceof Error ? reason.stack : undefined,
    });
    // Give the server a chance to finish in-flight requests
    server.close(() => process.exit(1));
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
    process.exit(1);
  });
};

startServer();
