// database/init.js
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const dbName = process.env.DB_NAME || 'upi_db';
const connectionString = process.env.DATABASE_URL;
const isProduction = process.env.NODE_ENV === 'production' || (connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'));

async function init() {
  console.log('🔄 Initializing database structure...');
  
  let targetClient;

  if (connectionString) {
    console.log('ℹ️ Running in cloud environment. Connecting directly to database via connection string...');
    targetClient = new Client({
      connectionString,
      ssl: isProduction ? { rejectUnauthorized: false } : false
    });
  } else {
    // Step 1: Connect to default 'postgres' database to check/create the target database locally
    const client = new Client({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: 'postgres',
    });

    try {
      await client.connect();
      
      // Check if target database exists
      const res = await client.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);
      if (res.rowCount === 0) {
        console.log(`Database '${dbName}' does not exist. Creating...`);
        await client.query(`CREATE DATABASE "${dbName}"`);
        console.log(`✅ Database '${dbName}' created successfully.`);
      } else {
        console.log(`ℹ️ Database '${dbName}' already exists.`);
      }
    } catch (err) {
      console.error('❌ Error checking/creating database:', err.message);
      console.log('⚠️ Please verify your PostgreSQL connection or credentials in the .env file.');
      process.exit(1);
    } finally {
      await client.end();
    }

    // Step 2: Connect to the local target database
    targetClient = new Client({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: dbName,
    });
  }

  // Execute schema.sql
  try {
    await targetClient.connect();
    console.log(`Connected to target database. Executing schema.sql...`);
    
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    await targetClient.query(schemaSql);
    console.log('✅ schema.sql executed successfully. All tables initialized!');
  } catch (err) {
    console.error('❌ Error executing schema.sql:', err.message);
    process.exit(1);
  } finally {
    await targetClient.end();
  }
}

init();
