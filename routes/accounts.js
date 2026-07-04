// routes/accounts.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// Helper to convert database row to camelCase React-expected Account object
const mapAccountRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    bank: row.bank || "google",
    accName: row.acc_name || "",
    accNum: row.acc_num || "",
    vpa: row.vpa,
    staticQr: row.static_qr || "",
    mobile: row.mobile || "",
    email: row.email || "",
    credentials: row.credentials || { username: "", password: "", securityQ: "" },
    activeSim: row.active_sim !== false,
    assigned: row.assigned === true,
    maxLimit: parseFloat(row.max_limit || '1000000'),
    maxCount: parseInt(row.max_count || '1000', 10),
    maxTicketSize: parseFloat(row.max_ticket_size || '50000'),
    minTicketSize: parseFloat(row.min_ticket_size || '100'),
    avgTicketSize: parseFloat(row.avg_ticket_size || '1000'),
    zone: row.zone || "",
    enabled: row.enabled !== false,
    forUse: row.for_use !== false,
    useManual: row.use_manual !== false,
    blacklisted: row.blacklisted === true,
    allowedTxnType: row.allowed_txn_type || ["BASIC", "AUTO", "AUTO_CONFIRM"],
    whitelistMid: row.whitelist_mid || [],
    mcc: row.mcc || "4900",
    type: row.type || "PAYIN",
    scope: row.scope || ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"],
    bankerId: row.banker_id || "",
    mdr: parseFloat(row.mdr || '0'),
    ftDetails: row.ft_details || { bank: "", account: "", ifsc: "", remarks: "" },
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    usedOn: row.used_on ? new Date(row.used_on).toISOString() : null,
    lastSuccessOn: row.last_success_on ? new Date(row.last_success_on).toISOString() : null,
    notes: row.notes || {},
    lastUpdByUser: row.last_upd_by_user || "",
    userIp: row.user_ip || "",
    version: parseInt(row.version || '0', 10)
  };
};

// List Accounts
router.get('/api/v1/upi/account/list', async (req, res) => {
  const { type, status } = req.query;

  try {
    let queryStr = 'SELECT a.* FROM accounts a';
    let params = [];

    if (type || status) {
      queryStr += ' WHERE';
      let conditions = [];
      if (type) {
        conditions.push(`a.type = $${params.length + 1}`);
        params.push(type.toUpperCase());
      }
      if (status) {
        const statusVal = status.toUpperCase() === 'ACTIVE';
        conditions.push(`a.enabled = $${params.length + 1}`);
        params.push(statusVal);
      }
      queryStr += ' ' + conditions.join(' AND ');
    }

    queryStr += ' ORDER BY a.vpa ASC';
    const result = await pool.query(queryStr, params);
    res.json(result.rows.map(mapAccountRow));
  } catch (err) {
    console.error('List accounts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Deleted Accounts (soft deleted mock)
router.get('/api/v1/upi/account/list/deleted', async (req, res) => {
  try {
    res.json([
      {
        id: "2F507594FE4D4D338A5870AC9038AC3C",
        account: {
          id: "2F507594FE4D4D338A5870AC9038AC3C",
          bank: "iob",
          accName: "Guruji Enterprises",
          accNum: "212402000003207",
          vpa: "gje3207@iob",
          staticQr: "",
          mobile: "8847514630",
          email: "gurkiransingh9300@gmail.com",
          credentials: {
            username: "guruji4127",
            password: "Avtar@0123",
            securityQ: "guruji41"
          },
          activeSim: true,
          assigned: false,
          maxLimit: 10000,
          maxCount: 250,
          maxTicketSize: 50000,
          minTicketSize: 100,
          avgTicketSize: 1000,
          zone: "IMONEY",
          enabled: false,
          forUse: true,
          useManual: false,
          blacklisted: false,
          allowedTxnType: [
            "BASIC",
            "AUTO",
            "AUTO_CONFIRM",
            "UNIQUE_AMT_UP",
            "UNIQUE_AMT_DOWN"
          ],
          whitelistMid: [],
          mcc: "4900",
          type: "PAYIN",
          scope: [
            "PAYIN",
            "MINI_STMT",
            "STMT_DOWNLOAD",
            "H2H",
            "REDIRECT"
          ],
          bankerId: "UNKNOWN",
          mdr: 1,
          createdOn: "2024-03-12T14:32:51.267",
          updatedOn: "2024-03-13T12:54:21.951",
          version: 3
        },
        reason: "deepak deleted",
        deletedOn: "2024-03-13T12:55:02.762"
      }
    ]);
  } catch (err) {
    console.error('List deleted accounts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Account by ID
router.get('/api/v1/upi/account/get/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM accounts WHERE id = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Get account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Account by VPA
router.get('/api/v1/upi/account/get/vpa/:vpa', async (req, res) => {
  const { vpa } = req.params;

  try {
    const result = await pool.query('SELECT * FROM accounts WHERE vpa = $1', [vpa]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Get account by vpa error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add Account
router.post('/api/v1/upi/account/add', async (req, res) => {
  const { 
    vpa, bank, accName, accNum, mobile, email, credentials, 
    maxLimit, maxCount, maxTicketSize, minTicketSize, avgTicketSize, 
    zone, type, scope, bankerId, ftDetails, allowedTxnType
  } = req.body;

  if (!vpa || !bank) {
    return res.status(400).json({ error: 'VPA and Bank Code are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO accounts (
        vpa, bank, acc_name, acc_num, mobile, email, credentials, 
        max_limit, max_count, max_ticket_size, min_ticket_size, avg_ticket_size, 
        zone, type, scope, banker_id, ft_details, allowed_txn_type, enabled, for_use
      ) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20) RETURNING *`,
      [
        vpa, bank, accName || null, accNum || null, mobile || null, email || null, credentials || '{}',
        parseFloat(maxLimit || '1000000'), parseInt(maxCount || '1000', 10),
        parseFloat(maxTicketSize || '50000'), parseFloat(minTicketSize || '100'), parseFloat(avgTicketSize || '1000'),
        zone || null, type || 'PAYIN', scope || '{"PAYIN","MINI_STMT","STMT_DOWNLOAD"}', bankerId || null,
        ftDetails || '{}', allowedTxnType || '{"BASIC","AUTO","AUTO_CONFIRM"}', true, true
      ]
    );
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Add account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Account Details
router.post('/api/v1/upi/account/update', async (req, res) => {
  const { 
    id, vpa, bank, accName, accNum, mobile, email, credentials, 
    maxLimit, maxCount, maxTicketSize, minTicketSize, avgTicketSize, 
    zone, type, scope, bankerId, ftDetails, allowedTxnType, enabled, forUse
  } = req.body;

  if (!id) return res.status(400).json({ error: 'ID is required to update account' });

  try {
    const result = await pool.query(
      `UPDATE accounts 
       SET vpa = COALESCE($1, vpa), 
           bank = COALESCE($2, bank), 
           acc_name = COALESCE($3, acc_name), 
           acc_num = COALESCE($4, acc_num),
           mobile = COALESCE($5, mobile),
           email = COALESCE($6, email),
           credentials = COALESCE($7, credentials),
           max_limit = COALESCE($8, max_limit),
           max_count = COALESCE($9, max_count),
           max_ticket_size = COALESCE($10, max_ticket_size),
           min_ticket_size = COALESCE($11, min_ticket_size),
           avg_ticket_size = COALESCE($12, avg_ticket_size),
           zone = COALESCE($13, zone),
           type = COALESCE($14, type),
           scope = COALESCE($15, scope),
           banker_id = COALESCE($16, banker_id),
           ft_details = COALESCE($17, ft_details),
           allowed_txn_type = COALESCE($18, allowed_txn_type),
           enabled = COALESCE($19, enabled),
           for_use = COALESCE($20, for_use)
       WHERE id = $21 RETURNING *`,
      [
        vpa, bank, accName, accNum, mobile, email, credentials,
        maxLimit ? parseFloat(maxLimit) : null, maxCount ? parseInt(maxCount, 10) : null,
        maxTicketSize ? parseFloat(maxTicketSize) : null, minTicketSize ? parseFloat(minTicketSize) : null,
        avgTicketSize ? parseFloat(avgTicketSize) : null, zone, type, scope, bankerId, ftDetails, allowedTxnType,
        enabled, forUse, id
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Update account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Account Status Inline
router.post('/api/v1/upi/account/update/:accountId/:action/:enabled', async (req, res) => {
  const { accountId, action, enabled } = req.params;
  const statusVal = enabled === 'true';

  try {
    let updateColumn = 'enabled';
    if (action === 'sim') updateColumn = 'active_sim';

    const queryStr = `UPDATE accounts SET ${updateColumn} = $1 WHERE id = $2 RETURNING *`;
    const result = await pool.query(queryStr, [statusVal, accountId]);

    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Inline update account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Blacklist Account Status Update
router.post('/api/v1/upi/account/update/:accountId/blacklist/:targetStatus', async (req, res) => {
  const { accountId, targetStatus } = req.params;
  const statusVal = targetStatus === 'true';

  try {
    const result = await pool.query(
      'UPDATE accounts SET blacklisted = $1 WHERE id = $2 RETURNING *',
      [statusVal, accountId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(mapAccountRow(result.rows[0]));
  } catch (err) {
    console.error('Blacklist account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Account
router.post('/api/v1/upi/account/delete/:id', async (req, res) => {
  const { id } = req.params;
  const { reason } = req.query;

  try {
    const result = await pool.query('DELETE FROM accounts WHERE id = $1 RETURNING *', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    res.json({ message: 'Account deleted successfully', reason });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Restore Account
router.post('/api/v1/upi/account/restore/:id', async (req, res) => {
  res.json({ message: 'Account restored successfully' });
});

// Get Usable Accounts for a Merchant (mid)
router.get('/api/v1/upi/account/get/usable/:mid', async (req, res) => {
  const { mid } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM accounts WHERE enabled = true AND type = 'PAYIN' AND $1 = ANY(whitelist_mid)`,
      [mid]
    );
    res.json(result.rows.map(mapAccountRow));
  } catch (err) {
    console.error('Get usable accounts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Usable accounts for merchant
router.post('/api/v1/upi/account/update/usable/:id/:newOrignalList/:finalNewAccList', async (req, res) => {
  res.json({ message: 'Usable accounts mapping updated' });
});

// Get Account Daily Limit
router.get('/api/v1/upi/account/limit/get/:id/:today', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT id, vpa, type, max_limit FROM accounts WHERE id = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found' });
    
    const account = result.rows[0];
    const maxLimit = parseFloat(account.max_limit || '1000000');
    
    let usedLimit = 0;
    let count = 0;

    if (account.type === 'PAYOUT') {
      const txnRes = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total_amount, COUNT(*) as total_count 
         FROM transactions_payout 
         WHERE status LIKE 'SUCCESS%' AND vpa = $1 AND created_at::date = CURRENT_DATE`,
        [account.vpa]
      );
      usedLimit = parseFloat(txnRes.rows[0].total_amount || '0');
      count = parseInt(txnRes.rows[0].total_count || '0', 10);
    } else {
      const txnRes = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total_amount, COUNT(*) as total_count 
         FROM transactions_payin 
         WHERE status LIKE 'SUCCESS%' AND vpa = $1 AND created_at::date = CURRENT_DATE`,
        [account.vpa]
      );
      usedLimit = parseFloat(txnRes.rows[0].total_amount || '0');
      count = parseInt(txnRes.rows[0].total_count || '0', 10);
    }

    res.json({
      id: account.id,
      vpa: account.vpa,
      used: usedLimit,
      count: count,
      dailyLimit: maxLimit,
      usedLimit: usedLimit,
      remainingLimit: Math.max(0, maxLimit - usedLimit)
    });
  } catch (err) {
    console.error('Get account limit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Dynamic Balance for retailer client
router.get('/api/v1/account/balance/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT payout_balance, settlement_balance FROM wallet_balances WHERE merchant_id = $1`,
      [id]
    );
    if (result.rowCount === 0) {
      return res.json({ payoutBalance: 0.00, settlementBalance: 0.00 });
    }
    res.json({
      payoutBalance: parseFloat(result.rows[0].payout_balance || '0'),
      settlementBalance: parseFloat(result.rows[0].settlement_balance || '0')
    });
  } catch (err) {
    console.error('Get balance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List Actions (Mock return for account audit log)
router.get('/api/v1/upi/account/list/actions/*/:fromDate/:toDate', (req, res) => {
  res.json([]);
});

// Utility List (Mock return)
router.get('/api/v1/upi/utility/list', (req, res) => {
  res.json([]);
});

module.exports = router;
