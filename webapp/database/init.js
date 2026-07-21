require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function init() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('🔌 Connecting to Neon database...');
    const client = await pool.connect();
    
    console.log('📦 Running schema...');
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(schema);
    
    console.log('✅ Database initialized successfully!');
    client.release();
    await pool.end();
  } catch (err) {
    console.error('❌ Database init failed:', err.message);
    process.exit(1);
  }
}

init();