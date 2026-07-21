const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT NOW()');
  } finally {
    client.release();
  }
}

async function query(text, params) {
  const start = Date.now();
  const result = await pool.query(text, params);
  const duration = Date.now() - start;
  if (duration > 500) {
    console.warn(`Slow query (${duration}ms):`, text.substring(0, 100));
  }
  return result;
}

async function withTenant(fn, tenantId) {
  const client = await pool.connect();
  try {
    if (tenantId) {
      await client.query('SET app.current_tenant_id = $1', [tenantId]);
    }
    return await fn(client);
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTenant, testConnection };