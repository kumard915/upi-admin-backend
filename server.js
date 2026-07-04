// server.js
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const dotenv = require('dotenv');
const simulator = require('./database/simulator');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 40000;

// Enable Cross-Origin Resource Sharing (CORS)
app.use(cors());

// Configure body-parser
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Log requests
app.use((req, res, next) => {
  console.log(`[HTTP] ${req.method} ${req.originalUrl}`);
  next();
});

// Import route modules
const authRoutes = require('./routes/auth');
const merchantRoutes = require('./routes/merchants');
const accountRoutes = require('./routes/accounts');
const walletRoutes = require('./routes/wallets');
const transactionRoutes = require('./routes/transactions');
const ticketRoutes = require('./routes/tickets');
const settlementRoutes = require('./routes/settlements');
const configRoutes = require('./routes/configs');

// Mount routes
app.use('/', authRoutes);
app.use('/', merchantRoutes);
app.use('/', accountRoutes);
app.use('/', walletRoutes);
app.use('/', transactionRoutes);
app.use('/', ticketRoutes);
app.use('/', settlementRoutes);
app.use('/', configRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('💥 Unhandled Server Error:', err.stack);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// Start Express Server
app.listen(PORT, async () => {
  console.log(`=============================================================`);
  console.log(`🚀 UPI Admin Backend Mock Server is running on port ${PORT}`);
  console.log(`🌐 Base URL: http://localhost:${PORT}`);
  console.log(`=============================================================`);

  // Automatically execute database schema migration & seeding checks
  const autoMigrate = require('./database/auto_migrate');
  await autoMigrate();

  // Start the background transaction simulator
  simulator.start();
});
