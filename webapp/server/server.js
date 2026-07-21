require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const app = require('./src/app');
const { testConnection } = require('./src/services/db');

const PORT = 3001;

async function start() {
  try {
    await testConnection();
    console.log('Database connected');
    app.listen(PORT, () => console.log('Lanework running: http://localhost:' + PORT));
  } catch (err) {
    console.error('Start failed:', err.message);
    process.exit(1);
  }
}

start();