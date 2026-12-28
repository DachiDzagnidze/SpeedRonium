const { Pool } = require('pg');

if(!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing');
}

const pool = new Pool({
    connectionString:
    process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: true
    },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
});

// Neon closes connections that rest for a while. Without this the whole server would stop with them.
pool.on('error', (err) => console.warn('A database connection was closed:', err.message));

module.exports = pool;
