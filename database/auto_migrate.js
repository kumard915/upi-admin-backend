// database/auto_migrate.js
const { pool } = require('../config/db');
const fs = require('fs');
const path = require('path');
const { seedDatabase } = require('./auto_seed');

async function autoMigrate() {
  console.log('🔄 Checking database schema status...');
  try {
    // 1. Check if 'users' table exists in database
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'users'
      )
    `);
    
    const schemaExists = tableCheck.rows[0].exists;
    
    if (!schemaExists) {
      console.log('ℹ️ Table "users" not found. Initializing database schema from schema.sql...');
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await pool.query(schemaSql);
      console.log('✅ Database schema initialized successfully.');
    } else {
      console.log('ℹ️ Database schema is already initialized.');
    }
    
    // 2. Check if default data (admin user) is seeded
    const adminCheck = await pool.query("SELECT COUNT(*) FROM users WHERE username = 'admin'");
    const adminCount = Number(adminCheck.rows[0].count);
    
    if (adminCount === 0) {
      console.log('🌱 Default admin user missing. Triggering database seeding...');
      await seedDatabase();
      console.log('✅ Database seeding finished.');
    } else {
      console.log('ℹ️ Default admin user exists. Seeding skipped.');
    }
  } catch (err) {
    console.error('❌ Database migration/seeding failed:', err.message);
  }
}

module.exports = autoMigrate;
