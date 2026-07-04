// routes/settlements.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// List Suppliers / Bankers
router.get('/api/v1/upi/supplier/banker/list', async (req, res) => {
  const { minified } = req.query;
  const isMinified = minified === 'Y';

  try {
    const result = await pool.query('SELECT * FROM bankers ORDER BY name ASC');
    const bankers = result.rows.map(row => {
      const fullObj = {
        id: row.id,
        name: row.name,
        assignedUrl: "window.kezyizmemwannetwork.boutique",
        limit: parseFloat(row.limit || '1000000'),
        enabled: row.status === 'ACTIVE',
        payin: true,
        payout: true,
        mediatorId: "acb",
        payinMdr: [
          {
            from: 0,
            to: 9999999999,
            baseMdr: 3.5,
            mediatorMdr: 0
          }
        ],
        payoutMdr: [
          {
            from: 0,
            to: 9999999999,
            baseMdr: 1.5,
            mediatorMdr: 0
          }
        ],
        settlementMdr: [
          {
            from: 0,
            to: 9999999999,
            baseMdr: 1.5,
            mediatorMdr: 0
          }
        ],
        notes: [],
        statusUpdate: {
          "BLOCKED": "SYSTEM LOCATION BLOCKED | GEO FENCING: UAE on 2025-12-07T01:34:36.449843269",
          "2026-02-09 14:33:47": "ENABLED - Limit restored"
        },
        createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        updatedOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
      };

      if (isMinified) {
        return {
          id: fullObj.id,
          limit: fullObj.limit,
          enabled: fullObj.enabled,
          payin: fullObj.payin,
          payout: fullObj.payout,
          payinMdr: [],
          payoutMdr: [],
          settlementMdr: [],
          notes: [],
          statusUpdate: {}
        };
      }
      return fullObj;
    });

    res.json(bankers);
  } catch (err) {
    console.error('List bankers error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Settlement Accounts ---

// Add Account
router.post([
  '/api/v1/upi/supplier/settlement/account/add/:bankerOrDistId',
  '/api/v1/upi/supplier/settlement/account/add'
], async (req, res) => {
  const bankerId = req.params.bankerOrDistId || req.body.bankerId;
  const { bankName, accountNum, ifsc } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO settlement_accounts (banker_id, bank_name, account_number, ifsc, status) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [bankerId, bankName || 'Mock Bank', accountNum || '1234567890', ifsc || 'IFSC000123', 'ACTIVE']
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Add settlement account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Account
router.post('/api/v1/upi/supplier/settlement/account/update/:accountId', async (req, res) => {
  const { accountId } = req.params;
  const { bankName, accountNum, ifsc, status } = req.body;

  try {
    const result = await pool.query(
      `UPDATE settlement_accounts 
       SET bank_name = COALESCE($1, bank_name), 
           account_number = COALESCE($2, account_number), 
           ifsc = COALESCE($3, ifsc), 
           status = COALESCE($4, status)
       WHERE id = $5 RETURNING *`,
      [bankName, accountNum, ifsc, status, accountId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Settlement account not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update settlement account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Account
router.post([
  '/api/v1/upi/supplier/settlement/account/delete/:accountId',
  '/api/v1/upi/supplier/settlement/account/delete'
], async (req, res) => {
  const accountId = req.params.accountId || req.body.id;

  try {
    await pool.query('DELETE FROM settlement_accounts WHERE id = $1', [accountId]);
    res.json({ message: 'Settlement account deleted successfully' });
  } catch (err) {
    console.error('Delete settlement account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Withdraw Account status toggle
router.post('/api/v1/upi/supplier/settlement/account/withdraw/:accountId', async (req, res) => {
  const { accountId } = req.params;
  res.json({ message: 'Withdraw request approved' });
});

// Get Accounts by Banker ID
router.get('/api/v1/upi/supplier/settlement/account/get/:bankerId', async (req, res) => {
  const { bankerId } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM settlement_accounts WHERE banker_id = $1`,
      [bankerId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get settlement accounts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


// --- Banker Settlements Logs ---

const mapSettlementRow = async (row) => {
  if (!row) return null;
  
  // Try to fetch a banker settlement account to populate "from" and "to"
  let bankerAcc = null;
  try {
    const accRes = await pool.query('SELECT * FROM settlement_accounts WHERE banker_id = $1 LIMIT 1', [row.banker_id]);
    if (accRes.rowCount > 0) {
      bankerAcc = accRes.rows[0];
    }
  } catch (err) {
    console.error('Error fetching settlement account for mapping:', err);
  }

  const completed = row.status === 'COMPLETE';
  const approved = row.status === 'APPROVED' || completed;
  const rejected = row.status === 'REJECTED';
  const canceled = row.status === 'CANCELED';

  return {
    id: row.id,
    bankerId: row.banker_id,
    date: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    from: bankerAcc ? {
      id: bankerAcc.id,
      associationId: row.banker_id,
      bank: bankerAcc.bank_name,
      name: "Guruji Enterprises Source",
      number: bankerAcc.account_number,
      ifsc: bankerAcc.ifsc,
      withdrawn: false,
      deleted: false,
      maxLimit: 0,
      usedLimit: 0,
      holdLimit: 0,
      minTicketSize: 0,
      maxTicketSize: 0,
      randomAmount: 0
    } : {
      id: "B2ACC736624E4C9A8C0FF49F74FC55E3",
      associationId: row.banker_id,
      bank: "sbi new",
      name: "test sbi",
      number: "787878787676755",
      ifsc: "SBIN0001234",
      withdrawn: false,
      deleted: false,
      maxLimit: 0,
      usedLimit: 0,
      holdLimit: 0,
      minTicketSize: 0,
      maxTicketSize: 0,
      randomAmount: 0
    },
    to: {
      id: "D137DEC2EEFD496CA88FF3FF63857F65",
      associationId: "COMPANY",
      type: "to",
      txnType: "RTGS",
      bank: bankerAcc ? bankerAcc.bank_name : "ABC BANK",
      name: "AMIT ",
      number: bankerAcc ? bankerAcc.account_number : "89787878787878",
      ifsc: bankerAcc ? bankerAcc.ifsc : "SBIN0006756",
      withdrawn: false,
      deleted: false,
      maxLimit: 21000,
      usedLimit: 0,
      holdLimit: 7509,
      minTicketSize: 200,
      maxTicketSize: 2000,
      notes: [
        "dev@uat.com @ 94.140.8.105 has added the settlement account",
        "Max Limit Upd: 0 to 21000 | Max Ticket Upd: 0 to 20000 | Min Ticket Upd: 0 to 2000 |",
        "Max Ticket Upd: 20000 to 200 | Min Ticket Upd: 2000 to 2001 |",
        "Max Ticket Upd: 200 to 2000 | Min Ticket Upd: 2001 to 200 |"
      ],
      createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
      holds: {
        "E49DFA17CB5949ED93CF1E3A60C7A547": {
          "amount": 2336,
          "at": "2026-03-12T13:07:41.971"
        },
        "0E532B60D5014B4BA0F2FD8BF740607A": {
          "amount": 1349,
          "at": "2026-04-13T14:25:41.606"
        },
        "B3F8084471934309B94402BFFA280097": {
          "amount": 1175,
          "at": "2026-04-15T13:06:15.432"
        },
        "D7E8E09ABF514C3E843517693A953E4F": {
          "amount": 1164,
          "at": "2026-04-16T18:08:19.182"
        },
        "73418C3C5FB541539FF19FF3A7B3DA79": {
          "amount": 1485,
          "at": "2026-05-21T11:15:49.99"
        }
      },
      randomAmount: 0
    },
    txnId: "TXN" + row.id.substring(0, 8).toUpperCase(),
    amount: parseFloat(row.amount || '0'),
    type: "RTGS",
    debit: false,
    rate: 1,
    remark: "Settlement Transaction",
    imgUrl: row.img_url || "",
    imgText: "Mock OCR Text",
    completed: completed,
    rejected: rejected,
    canceled: canceled,
    approved: approved,
    notes: [
      `banker submitted the settlement transaction`,
      `admin updated status to ${row.status}`
    ],
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
};

// List Settlements
router.get('/api/v1/upi/supplier/banker/settlement/list/:bankerId/:date', async (req, res) => {
  const { bankerId, date } = req.params;

  try {
    let queryStr = `
      SELECT s.*, b.name as banker_name 
      FROM settlements s 
      LEFT JOIN bankers b ON s.banker_id = b.id
    `;
    let params = [];

    if (bankerId !== 'all') {
      queryStr += ` WHERE s.banker_id = $1 AND s.created_at::date = $2::date`;
      params.push(bankerId, date);
    } else {
      queryStr += ` WHERE s.created_at::date = $1::date`;
      params.push(date);
    }

    queryStr += ` ORDER BY s.created_at DESC`;
    const result = await pool.query(queryStr, params);
    
    // Map each row asynchronously
    const settlements = await Promise.all(result.rows.map(row => mapSettlementRow(row)));
    res.json(settlements);
  } catch (err) {
    console.error('List settlements error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Add Settlement request
router.post([
  '/api/v1/upi/supplier/banker/settlement/add/:bankerId',
  '/api/v1/upi/supplier/banker/settlement/create/:bankerId',
  '/api/v1/upi/supplier/banker/settlement/add',
  '/api/v1/upi/supplier/banker/settlement/create'
], async (req, res) => {
  const bankerId = req.params.bankerId || req.body.bankerId;
  const { amount, img_url } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO settlements (banker_id, amount, img_url, status) 
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [bankerId, parseFloat(amount || '0'), img_url || null, 'PENDING']
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Create settlement error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cancel Settlement
router.post('/api/v1/upi/supplier/banker/settlement/cancel/:bankerId', async (req, res) => {
  const { bankerId } = req.params;
  const { id } = req.body;

  try {
    await pool.query('UPDATE settlements SET status = \'CANCELED\' WHERE id = $1', [id]);
    res.json({ message: 'Settlement canceled successfully' });
  } catch (err) {
    console.error('Cancel settlement error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject Settlement
router.post('/api/v1/upi/supplier/banker/settlement/reject/:bankerId', async (req, res) => {
  const { bankerId } = req.params;
  const { id } = req.body;

  try {
    await pool.query('UPDATE settlements SET status = \'REJECTED\' WHERE id = $1', [id]);
    res.json({ message: 'Settlement rejected successfully' });
  } catch (err) {
    console.error('Reject settlement error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve Settlement
router.post('/api/v1/upi/supplier/banker/settlement/approve/:bankerId', async (req, res) => {
  const { bankerId } = req.params;
  const { id } = req.body;

  try {
    await pool.query('UPDATE settlements SET status = \'APPROVED\' WHERE id = $1', [id]);
    res.json({ message: 'Settlement approved successfully' });
  } catch (err) {
    console.error('Approve settlement error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Complete Settlement
router.post('/api/v1/upi/supplier/banker/settlement/complete/:bankerId', async (req, res) => {
  const { bankerId } = req.params;
  const { id } = req.body;

  try {
    await pool.query('UPDATE settlements SET status = \'COMPLETE\' WHERE id = $1', [id]);
    res.json({ message: 'Settlement completed successfully' });
  } catch (err) {
    console.error('Complete settlement error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


// --- File Asset Upload & Downloads ---

// File Upload
router.post('/api/v1/upi/file/upload/:uploadSeconds', (req, res) => {
  const fileId = `FILE-${Date.now()}`;
  res.json({ id: fileId });
});

// File Fetch base64 (Returns 1x1 transparent PNG to avoid frontend broken image icons)
router.get('/api/v1/upi/file/fetch/:fileId/base64', (req, res) => {
  res.send('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=');
});

// General File Fetch
router.get('/api/v1/upi/file/fetch', (req, res) => {
  res.json([]);
});

// List Files for VPA/date
router.get('/api/v1/upi/file/list', (req, res) => {
  res.json([]);
});

const extraLimits = {}; // bankerId -> extraLimit (numeric)

// Get Banker Limits
router.get('/api/v1/upi/supplier/banker/limit/get/:bankerId', async (req, res) => {
  const { bankerId } = req.params;

  try {
    const result = await pool.query('SELECT * FROM bankers WHERE id = $1', [bankerId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Banker not found' });
    
    const banker = result.rows[0];
    const creditLimit = parseFloat(banker.limit || '10000000.00');
    
    let used = 0;
    try {
      const payinRes = await pool.query(
        `SELECT COALESCE(SUM(tp.amount), 0) as total 
         FROM transactions_payin tp
         JOIN accounts a ON tp.vpa = a.vpa
         WHERE tp.status LIKE 'SUCCESS%' AND a.banker_id = $1 AND tp.created_at::date = CURRENT_DATE`,
        [bankerId]
      );
      const payoutRes = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM transactions_payout 
         WHERE status LIKE 'SUCCESS%' AND banker_id = $1 AND created_at::date = CURRENT_DATE`,
        [bankerId]
      );
      used = parseFloat(payinRes.rows[0].total) + parseFloat(payoutRes.rows[0].total);
    } catch (e) {
      console.error('Error fetching used banker limits:', e);
    }

    res.json({
      creditLimit: creditLimit,
      extraLimit: extraLimits[bankerId] || 0,
      used: used
    });
  } catch (err) {
    console.error('Get banker limit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Banker Extra Limit
const handleExtraLimitUpdate = (req, res) => {
  const { bankerId, limit } = req.params;
  extraLimits[bankerId] = parseFloat(limit || '0');
  res.json({ success: true, message: 'Extra limit updated successfully' });
};
router.post('/api/v1/upi/supplier/banker/limit/update/extra/:bankerId/:limit/:password', handleExtraLimitUpdate);
router.get('/api/v1/upi/supplier/banker/limit/update/extra/:bankerId/:limit/:password', handleExtraLimitUpdate);

module.exports = router;
