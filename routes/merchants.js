// routes/merchants.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// Helper to convert database row to minified React-expected reseller object
const mapResellerRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    alias: row.alias || row.name,
    contactName: row.contact_name || "",
    contactMobile: row.contact_mobile || "",
    contactEmail: row.contact_email || "",
    limit: parseFloat(row.limit || '500000'),
    enabled: row.enabled !== false,
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
};

// Helper to convert database row to camelCase React-expected merchant object
const mapMerchantRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    alias: row.alias || row.name,
    url: row.url || "",
    logo: row.logo || "",
    contactName: row.contact_name || "",
    contactMobile: row.contact_mobile || "",
    contactEmail: row.contact_email || "",
    limit: parseFloat(row.limit || '500000'),
    minTicketSize: parseFloat(row.min_ticket_size || '1'),
    maxTicketSize: parseFloat(row.max_ticket_size || '250000'),
    minTicketSizePayout: parseFloat(row.min_ticket_size_payout || '100'),
    maxTicketSizePayout: parseFloat(row.max_ticket_size_payout || '250000'),
    enabled: row.enabled !== false,
    secret: row.secret || "MOCK_SECRET_KEY",
    payin: row.payin !== false,
    payout: row.payout !== false,
    payinReserve: parseFloat(row.payin_reserve || '0'),
    reserveDuration: parseInt(row.reserve_duration || '50', 10),
    payinMdr: parseFloat(row.payin_mdr || '0'),
    payoutMdr: parseFloat(row.payout_mdr || '0'),
    dtMdr: parseFloat(row.dt_mdr || '0'),
    p2p: {
      minTicketSize: 1,
      maxTicketSize: 200000,
      enabled: true,
      weight: 1
    },
    api: {
      minTicketSize: 1,
      maxTicketSize: 50000,
      enabled: true,
      weight: 1
    },
    manualPayout: row.manual_payout !== false,
    hybrid: row.hybrid !== false,
    redirectType: row.redirect_type || "INTERNAL",
    flowType: row.flow_type || "NORMAL",
    reseller: row.reseller_name || row.reseller || "",
    validateHash: row.validate_hash === true,
    isAgent: row.is_agent === true,
    blacklist: [],
    statusUpdate: {},
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    dtAdd: row.dt_add || "",
    dtNet: row.dt_net || "",
    dt: row.dt === true
  };
};

// List All Merchants
router.get('/api/v1/upi/merchant/list', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT m.*, r.name as reseller_name 
      FROM merchants m 
      LEFT JOIN merchants r ON m.reseller_id = r.id 
      ORDER BY m.name ASC
    `);
    const merchants = result.rows.map(mapMerchantRow);
    res.json(merchants);
  } catch (err) {
    console.error('List merchants error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Single Merchant Details
router.get('/api/v1/upi/merchant/get', async (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Merchant ID (id) query param is required' });

  try {
    const result = await pool.query(`
      SELECT m.*, r.name as reseller_name 
      FROM merchants m 
      LEFT JOIN merchants r ON m.reseller_id = r.id 
      WHERE m.id = $1
    `, [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant not found' });
    res.json(mapMerchantRow(result.rows[0]));
  } catch (err) {
    console.error('Get merchant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add Merchant
router.post('/api/v1/upi/merchant/add', async (req, res) => {
  const { 
    name, mid, type, reseller_id, alias, url, logo, 
    contactName, contactMobile, contactEmail, limit, secret 
  } = req.body;
  
  if (!name || !mid) {
    return res.status(400).json({ error: 'Name and MID are required' });
  }

  try {
    const resNew = await pool.query(
      `INSERT INTO merchants (
        name, mid, type, reseller_id, status, alias, url, logo, 
        contact_name, contact_mobile, contact_email, "limit", secret
      ) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [
        name, mid, type || 'BASIC', reseller_id || null, 'ACTIVE', 
        alias || name, url || null, logo || null, 
        contactName || null, contactMobile || null, contactEmail || null, 
        parseFloat(limit || '500000'), secret || null
      ]
    );
    const newMerchant = resNew.rows[0];

    // Initialize wallet balance
    await pool.query(
      `INSERT INTO wallet_balances (merchant_id, payout_balance, settlement_balance) VALUES ($1, $2, $3)`,
      [newMerchant.id, 0.00, 0.00]
    );

    res.json(mapMerchantRow(newMerchant));
  } catch (err) {
    console.error('Add merchant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Merchant Details
router.post('/api/v1/upi/merchant/update', async (req, res) => {
  const { 
    id, name, mid, status, type, reseller_id, alias, url, logo,
    contactName, contactMobile, contactEmail, limit, secret
  } = req.body;
  
  if (!id) return res.status(400).json({ error: 'ID is required to update merchant' });

  try {
    const result = await pool.query(
      `UPDATE merchants 
       SET name = COALESCE($1, name), 
           mid = COALESCE($2, mid), 
           status = COALESCE($3, status), 
           type = COALESCE($4, type), 
           reseller_id = COALESCE($5, reseller_id),
           alias = COALESCE($6, alias),
           url = COALESCE($7, url),
           logo = COALESCE($8, logo),
           contact_name = COALESCE($9, contact_name),
           contact_mobile = COALESCE($10, contact_mobile),
           contact_email = COALESCE($11, contact_email),
           "limit" = COALESCE($12, "limit"),
           secret = COALESCE($13, secret)
       WHERE id = $14 RETURNING *`,
      [
        name, mid, status, type, reseller_id, alias, url, logo,
        contactName, contactMobile, contactEmail, limit ? parseFloat(limit) : null, secret, id
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant not found' });
    res.json(mapMerchantRow(result.rows[0]));
  } catch (err) {
    console.error('Update merchant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Merchant Status Inline
router.post('/api/v1/upi/merchant/update/:id/status/:status', async (req, res) => {
  const { id, status } = req.params;

  try {
    const result = await pool.query(
      'UPDATE merchants SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant not found' });
    res.json(mapMerchantRow(result.rows[0]));
  } catch (err) {
    console.error('Update merchant status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Merchant
router.post('/api/v1/upi/merchant/delete/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM merchants WHERE id = $1 RETURNING *', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant not found' });
    res.json({ message: 'Merchant deleted successfully' });
  } catch (err) {
    console.error('Delete merchant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List All Resellers (Returns Reseller objects)
router.get('/api/v1/upi/merchant/reseller/listall', async (req, res) => {
  try {
    // A reseller is stored in the merchants table
    const result = await pool.query(`
      SELECT m.*, r.name as reseller_name 
      FROM merchants m 
      LEFT JOIN merchants r ON m.reseller_id = r.id 
      ORDER BY m.name ASC
    `);
    res.json(result.rows.map(mapResellerRow));
  } catch (err) {
    console.error('List resellers error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add Reseller
router.post('/api/v1/upi/merchant/reseller/add', async (req, res) => {
  const { name, mid, type, alias, contactName, contactMobile, contactEmail, limit } = req.body;
  if (!name || !mid) {
    return res.status(400).json({ error: 'Name and MID are required' });
  }

  try {
    const resNew = await pool.query(
      `INSERT INTO merchants (
        name, mid, type, status, alias, contact_name, contact_mobile, contact_email, "limit"
      ) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        name, mid, type || 'BASIC', 'ACTIVE', alias || name,
        contactName || null, contactMobile || null, contactEmail || null, parseFloat(limit || '500000')
      ]
    );
    const newReseller = resNew.rows[0];

    // Initialize wallet
    await pool.query(
      `INSERT INTO wallet_balances (merchant_id, payout_balance, settlement_balance) VALUES ($1, $2, $3)`,
      [newReseller.id, 0.00, 0.00]
    );

    res.json(mapMerchantRow(newReseller));
  } catch (err) {
    console.error('Add reseller error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Reseller
router.post('/api/v1/upi/merchant/reseller/update', async (req, res) => {
  const { id, name, mid, status, type, alias, contactName, contactMobile, contactEmail, limit } = req.body;
  if (!id) return res.status(400).json({ error: 'ID is required to update reseller' });

  try {
    const result = await pool.query(
      `UPDATE merchants 
       SET name = COALESCE($1, name), 
           mid = COALESCE($2, mid), 
           status = COALESCE($3, status), 
           type = COALESCE($4, type),
           alias = COALESCE($5, alias),
           contact_name = COALESCE($6, contact_name),
           contact_mobile = COALESCE($7, contact_mobile),
           contact_email = COALESCE($8, contact_email),
           "limit" = COALESCE($9, "limit")
       WHERE id = $10 RETURNING *`,
      [name, mid, status, type, alias, contactName, contactMobile, contactEmail, limit ? parseFloat(limit) : null, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Reseller not found' });
    res.json(mapMerchantRow(result.rows[0]));
  } catch (err) {
    console.error('Update reseller error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Reseller status (inline)
router.post('/api/v1/upi/merchant/reseller/update/:id/status/:status', async (req, res) => {
  const { id, status } = req.params;

  try {
    const result = await pool.query(
      'UPDATE merchants SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Reseller not found' });
    res.json(mapMerchantRow(result.rows[0]));
  } catch (err) {
    console.error('Update reseller status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Merchant Users routes
router.get('/api/v1/upi/merchant/user/list', async (req, res) => {
  const { mid } = req.query;
  if (!mid) return res.status(400).json({ error: 'Merchant ID (mid) is required' });

  try {
    const result = await pool.query(
      `SELECT mu.id, mu.username, mu.created_at, mu.merchant_id 
       FROM merchant_users mu 
       WHERE mu.merchant_id = $1`,
      [mid]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('List merchant users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add Merchant User
router.post('/api/v1/upi/merchant/user/add', async (req, res) => {
  const { mid, username, password } = req.body;
  
  try {
    const sha256Hex = (str) => require('crypto').createHash('sha256').update(str).digest('hex');
    const hash = sha256Hex(password || 'merchant123');
    const result = await pool.query(
      `INSERT INTO merchant_users (merchant_id, username, password_hash) 
       VALUES ($1, $2, $3) RETURNING id, username, created_at, merchant_id`,
      [mid, username, hash]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Add merchant user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Merchant User
router.post('/api/v1/upi/merchant/user/update', async (req, res) => {
  const { id, username, password } = req.body;
  if (!id) return res.status(400).json({ error: 'User ID (id) is required' });

  try {
    const sha256Hex = (str) => require('crypto').createHash('sha256').update(str).digest('hex');
    let queryStr = 'UPDATE merchant_users SET username = COALESCE($1, username)';
    let params = [username];

    if (password) {
      const hash = sha256Hex(password);
      queryStr += ', password_hash = $2 WHERE id = $3 RETURNING id, username, merchant_id';
      params.push(hash, id);
    } else {
      queryStr += ' WHERE id = $2 RETURNING id, username, merchant_id';
      params.push(id);
    }

    const result = await pool.query(queryStr, params);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant user not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update merchant user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Merchant User
router.post('/api/v1/upi/merchant/user/delete/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM merchant_users WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Merchant user not found' });
    res.json({ message: 'Merchant user deleted successfully' });
  } catch (err) {
    console.error('Delete merchant user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
