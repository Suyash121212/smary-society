import fs from 'fs';
import path from 'path';
import { closePool, pool } from '../config/db';

async function runMigration(): Promise<void> {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    process.stdout.write('[migrate] Schema applied successfully.\n');
  } catch (error) {
    await client.query('ROLLBACK');
    process.stderr.write(
      `[migrate] Failed: ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exitCode = 1;
  } finally {
    client.release();
    await closePool();
  }
}

runMigration();
