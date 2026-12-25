import app from './app';
import { closePool, verifyDatabaseConnection } from './config/db';
import { env } from './config/env';

async function startServer(): Promise<void> {
  try {
    await verifyDatabaseConnection();
  } catch (err) {
    process.stderr.write(
      `[startup] Database connection failed: ${err instanceof Error ? err.message : String(err)}\n`
    );
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    if (env.NODE_ENV !== 'production') {
      process.stdout.write(`[server] Listening on http://localhost:${env.PORT}\n`);
    }
  });

  const shutdown = async (signal: string) => {
    process.stderr.write(`[server] ${signal} received — shutting down\n`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
