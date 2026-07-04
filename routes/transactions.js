// routes/transactions.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// --- Helper for formatting dates ---
const formatDate = (d) => new Date(d).toISOString().slice(0, 19).replace('T', ' ');

// --- Map database payin row to rich production JSON format ---
const mapPayinRow = (row) => {
  if (!row) return null;
  return {
    id: row.txn_id,
    seqNum: row.id,
    merchantId: row.merchant_id,
    requestId: "REQ" + (row.txn_id ? row.txn_id.replace(/[^0-9]/g, '') : String(row.id)),
    customer: {
      id: row.merchant_id,
      name: "Mock Customer",
      mobile: "9999999999",
      email: "customer@mock.com",
      address: "India"
    },
    transaction: {
      amount: parseFloat(row.amount || '0'),
      type: "BASIC",
      successUrl: "https://demo.paytom.online/success",
      failUrl: "https://demo.paytom.online/failed",
      pendingUrl: "https://stage-gw.multipay.vip/",
      cancelUrl: "https://demo.paytom.online/cancel",
      callbackUrl: "http://api.merchant.com/redirect/callback"
    },
    refundTo: {
      bank: "",
      ifsc: "",
      account: "",
      vpa: ""
    },
    sessionId: "0691630C686A4C40A35092B7450C9A70",
    additional: {
      key1: "value1",
      METHOD: "REDIRECT",
      CHANNEL: "P2P",
      REDIRECT_TYPE: "INTERNAL",
      FLOW_TYPE: "NORMAL",
      MID_SPECIFIC_URL: "https://pg.intellimate.xyz",
      REDIRECT_URL: "https://pg.intellimate.xyz/payment",
      MERCHANT_ORDER_CODE: "NA",
      VPA: row.vpa,
      PROCESSOR_ID: "COMPANY_136",
      SYS_ORDER_CODE: "A5PZ96",
      "CUSTOMER-IP": "127.0.0.1",
      INTERSYS: "false"
    },
    orderCode: "A5PZ96",
    intentUrl: `upi://pay?cu=INR&pa=${row.vpa}&am=${row.amount}`,
    receivingVpa: row.vpa,
    bank: "google",
    zone: "COMPANY_136",
    apiChannel: false,
    userEnteredUtr: row.utr || "",
    utr: row.utr,
    processedAmount: parseFloat(row.amount || '0'),
    amountInPaisa: parseFloat(row.amount || '0') * 100,
    status: row.status,
    foundInStmt: false,
    matchedWith: "NO-MATCH",
    statusUpdates: {
      [row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()]: "ACCEPTED",
      [row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()]: row.status
    },
    remarks: {
      [row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()]: "Validating session",
      [row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()]: "Updated by user"
    },
    bankMdr: 0,
    merchantMdr: 0,
    rollingReserve: 0,
    uniqueAmount: 0,
    version: 1,
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
};

// --- Map database payout row to rich production JSON format ---
const mapPayoutRow = (row) => {
  if (!row) return null;

  const amount = parseFloat(row.amount || '0');
  let split = false;
  let subTxnList = [];

  // Simulate split payouts for amounts > 1000 dynamically
  const rowIdStr = String(row.id || '');
  if (amount > 1000 && rowIdStr && rowIdStr.charCodeAt(rowIdStr.length - 1) % 2 === 0) {
    split = true;
    const amount1 = Math.floor(amount * 0.85);
    const amount2 = amount - amount1;
    subTxnList = [
      {
        type: "P2P",
        linkedTxnId: row.txn_id,
        status: "SUCCESS",
        utr: row.utr ? row.utr + "-1" : "MOCKUTR" + row.id + "1",
        amount: amount1,
        sender: row.banker_name || "company137-manual@api",
        receiptUrl: "RECEIPT" + row.id + "1",
        createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
      },
      {
        type: "P2P",
        linkedTxnId: row.txn_id,
        status: "SUCCESS",
        utr: row.utr ? row.utr + "-2" : "MOCKUTR" + row.id + "2",
        amount: amount2,
        sender: row.banker_name || "company137-manual@api",
        receiptUrl: "RECEIPT" + row.id + "2",
        createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
      }
    ];
  }

  return {
    id: row.txn_id,
    seqNum: row.id,
    merchantId: row.merchant_id,
    transaction: {
      amount: amount,
      type: "IMPS",
      callbackUrl: "https://yourdomain.com/payout/callback"
    },
    requestId: "REQ" + (row.txn_id ? row.txn_id.replace(/[^0-9]/g, '') : String(row.id)),
    customer: {
      id: "USER1001",
      name: "John Doe",
      mobile: "9999999999",
      email: "john@example.com",
      address: "Mumbai India"
    },
    account: {
      bank: "SBI",
      ifsc: "SBIN0001706",
      account: "12345678901",
      vpa: row.vpa || ""
    },
    additional: {
      DESCRIPTION: "Payout Test Transaction",
      CREATED_BY: "API",
      CREATED_IP: "0.0.0.0",
      PAYOUT_TYPE: "MANUAL_PAYOUT",
      PAYOUT_ATTEMPT: "1",
      MERCHANT_NAME: row.merchant_name || "SURFGATE"
    },
    utr: row.utr,
    requestedAmount: amount,
    processedAmount: row.status === 'SUCCESS' ? amount : 0,
    bank: row.banker_name || "LOW_BALANCE_PARK",
    status: row.status,
    paisaVal: amount * 100,
    prioritize: false,
    debited: row.status === 'SUCCESS',
    split: split,
    statusUpdates: {
      [row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()]: "ACCEPTED",
      [row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()]: row.status
    },
    remarks: {
      [row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()]: "Validating session",
      [row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()]: "Processed"
    },
    subTxnList: subTxnList,
    version: 3,
    createdOn: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    manualPayoutExp: row.created_at ? new Date(new Date(row.created_at).getTime() + 24 * 60 * 60 * 1000).toISOString() : new Date().toISOString()
  };
};

// --- Payin History ---
router.post(['/api/v1/upi/q/payin/history', '/api/v1/billpay/order/history'], async (req, res) => {
  const { pageNum, perPage, statusList, fromDate, toDate, mid, requestId, orderCode, txnId, utr, vpa } = req.body;
  const page = pageNum || 0;
  const limit = perPage || 20;
  const offset = page * limit;

  try {
    let queryStr = 'SELECT t.*, a.vpa as account_vpa, m.name as merchant_name, COUNT(*) OVER() as full_count FROM transactions_payin t LEFT JOIN accounts a ON t.vpa = a.vpa LEFT JOIN merchants m ON t.merchant_id = m.id';
    let params = [];
    let conditions = [];

    if (mid) {
      conditions.push(`t.merchant_id = $${params.length + 1}`);
      params.push(mid);
    }
    if (txnId) {
      conditions.push(`t.txn_id = $${params.length + 1}`);
      params.push(txnId);
    }
    if (utr) {
      conditions.push(`t.utr = $${params.length + 1}`);
      params.push(utr);
    }
    if (vpa) {
      conditions.push(`t.vpa = $${params.length + 1}`);
      params.push(vpa);
    }
    if (statusList && statusList.length > 0) {
      conditions.push(`t.status = ANY($${params.length + 1})`);
      params.push(statusList);
    }
    if (fromDate && toDate) {
      conditions.push(`t.created_at::date BETWEEN $${params.length + 1} AND $${params.length + 2}`);
      params.push(fromDate, toDate);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' ORDER BY t.created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);

    const result = await pool.query(queryStr, params);
    const totalCount = result.rows[0] ? parseInt(result.rows[0].full_count, 10) : 0;
    const totalPages = Math.ceil(totalCount / limit);

    // Format results to rich nested format
    const transactions = result.rows.map(mapPayinRow);
    
    // Check if query wants wrap response (billpay structure)
    if (req.originalUrl.includes('/billpay/order/history')) {
      return res.json({
        content: transactions,
        totalElements: totalCount,
        totalPages: totalPages
      });
    }

    res.json({
      pages: totalPages,
      pageNum: page,
      perPage: limit,
      totalCount: totalCount,
      transactions: transactions,
      error: false,
      errorMsg: 'N.A',
      traceId: null
    });
  } catch (err) {
    console.error('Payin history error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Payout History ---
router.post('/api/v1/upi/q/payout/history', async (req, res) => {
  const { pageNum, perPage, statusList, fromDate, toDate, mid, requestId, orderCode, txnId, utr, vpa } = req.body;
  const page = pageNum || 0;
  const limit = perPage || 20;
  const offset = page * limit;

  try {
    let queryStr = 'SELECT t.*, m.name as merchant_name, b.name as banker_name, COUNT(*) OVER() as full_count FROM transactions_payout t LEFT JOIN merchants m ON t.merchant_id = m.id LEFT JOIN bankers b ON t.banker_id = b.id';
    let params = [];
    let conditions = [];

    if (mid) {
      conditions.push(`t.merchant_id = $${params.length + 1}`);
      params.push(mid);
    }
    if (txnId) {
      conditions.push(`t.txn_id = $${params.length + 1}`);
      params.push(txnId);
    }
    if (utr) {
      conditions.push(`t.utr = $${params.length + 1}`);
      params.push(utr);
    }
    if (vpa) {
      conditions.push(`t.vpa = $${params.length + 1}`);
      params.push(vpa);
    }
    if (statusList && statusList.length > 0) {
      conditions.push(`t.status = ANY($${params.length + 1})`);
      params.push(statusList);
    }
    if (fromDate && toDate) {
      conditions.push(`t.created_at::date BETWEEN $${params.length + 1} AND $${params.length + 2}`);
      params.push(fromDate, toDate);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' ORDER BY t.created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);

    const result = await pool.query(queryStr, params);
    const totalCount = result.rows[0] ? parseInt(result.rows[0].full_count, 10) : 0;
    const totalPages = Math.ceil(totalCount / limit);

    // Format results to rich nested format
    const transactions = result.rows.map(mapPayoutRow);

    res.json({
      pages: totalPages,
      pageNum: page,
      perPage: limit,
      totalCount: totalCount,
      transactions: transactions,
      error: false,
      errorMsg: 'N.A',
      traceId: null
    });
  } catch (err) {
    console.error('Payout history error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- MIS / Performance Reporting - Payin ---
router.post('/api/v1/upi/reporting/mis/payin', async (req, res) => {
  const { banker, reseller, fromDate, toDate } = req.body;

  try {
    let queryStr = `
      SELECT 
        COALESCE(a.bank, 'UPI') as split_by, 
        t.status, 
        SUM(t.amount) as total_amount, 
        COUNT(*) as total_count 
      FROM transactions_payin t
      LEFT JOIN accounts a ON t.vpa = a.vpa
    `;
    let params = [];
    let conditions = [];

    if (banker) {
      conditions.push(`a.bank = $${params.length + 1}`);
      params.push(banker);
    }
    if (fromDate && toDate) {
      conditions.push(`t.created_at::date BETWEEN $${params.length + 1} AND $${params.length + 2}`);
      params.push(fromDate, toDate);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' GROUP BY a.bank, t.status';
    
    const result = await pool.query(queryStr, params);

    const transformed = result.rows.map(row => ({
      id: {
        splitBy: row.split_by,
        status: row.status
      },
      amount: parseFloat(row.total_amount),
      processedAmount: parseFloat(row.total_amount),
      count: parseInt(row.total_count, 10)
    }));

    res.json(transformed);
  } catch (err) {
    console.error('MIS reporting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- MIS / Performance Reporting - Payout ---
router.post('/api/v1/upi/reporting/mis/payout', async (req, res) => {
  const { banker, reseller, fromDate, toDate } = req.body;

  try {
    let queryStr = `
      SELECT 
        COALESCE(b.name, 'UPI') as split_by, 
        t.status, 
        SUM(t.amount) as total_amount, 
        COUNT(*) as total_count 
      FROM transactions_payout t
      LEFT JOIN bankers b ON t.banker_id = b.id
    `;
    let params = [];
    let conditions = [];

    if (banker) {
      conditions.push(`b.id = $${params.length + 1}`);
      params.push(banker);
    }
    if (fromDate && toDate) {
      conditions.push(`t.created_at::date BETWEEN $${params.length + 1} AND $${params.length + 2}`);
      params.push(fromDate, toDate);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' GROUP BY b.name, t.status';
    
    const result = await pool.query(queryStr, params);

    const transformed = result.rows.map(row => ({
      id: {
        splitBy: row.split_by,
        status: row.status
      },
      amount: parseFloat(row.total_amount),
      processedAmount: parseFloat(row.total_amount),
      count: parseInt(row.total_count, 10)
    }));

    res.json({
      first: transformed,
      second: []
    });
  } catch (err) {
    console.error('MIS reporting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- MIS / Performance Reporting - Payout (Get version with query params) ---
router.get('/api/v1/upi/reporting/mis/payout', async (req, res) => {
  const { fromDate, toDate, mid, vpaList } = req.query;

  try {
    let queryStr = `
      SELECT 
        status, 
        SUM(amount) as total_amount, 
        COUNT(*) as total_count 
      FROM transactions_payout
    `;
    let params = [];
    let conditions = [];

    if (mid) {
      conditions.push(`merchant_id = $${params.length + 1}`);
      params.push(mid);
    }
    if (fromDate && toDate) {
      conditions.push(`created_at::date BETWEEN $${params.length + 1} AND $${params.length + 2}`);
      params.push(fromDate, toDate);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' GROUP BY status';
    const result = await pool.query(queryStr, params);

    const transformed = result.rows.map(row => ({
      id: {
        splitBy: vpaList || 'PAYOUT',
        status: row.status
      },
      amount: parseFloat(row.total_amount),
      processedAmount: parseFloat(row.total_amount),
      count: parseInt(row.total_count, 10)
    }));

    res.json(transformed);
  } catch (err) {
    console.error('MIS reporting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Payin Manual Update / Override ---
router.post('/api/v1/upi/payin/update/manual/admin', async (req, res) => {
  const { id, utr, status } = req.body;
  const user = req.query.user || 'admin';

  try {
    const checkRes = await pool.query('SELECT * FROM transactions_payin WHERE id = $1', [id]);
    if (checkRes.rowCount === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const txn = checkRes.rows[0];
    const updateRes = await pool.query(
      `UPDATE transactions_payin 
       SET utr = COALESCE($1, utr), status = COALESCE($2, status) 
       WHERE id = $3 RETURNING *`,
      [utr, status || 'SUCCESS', id]
    );

    // If changing to success and wasn't success, credit wallet balance
    if ((status === 'SUCCESS' || status === 'PAYMENT_PROCESSED') && txn.status !== 'SUCCESS' && txn.status !== 'PAYMENT_PROCESSED') {
      await pool.query(
        `UPDATE wallet_balances SET settlement_balance = settlement_balance + $1 WHERE merchant_id = $2`,
        [txn.amount, txn.merchant_id]
      );
      await pool.query(
        `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [txn.merchant_id, txn.amount, 'CREDIT', 'SETTLEMENT', utr || txn.utr, `Manual Payin UTR Override by ${user}`]
      );
    }

    res.json(mapPayinRow(updateRes.rows[0]));
  } catch (err) {
    console.error('Manual payin update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Payout Manual Update ---
router.post('/api/v1/upi/payout/update/manual/admin', async (req, res) => {
  const { id, utr, status } = req.body;
  const user = req.query.user || 'admin';

  try {
    const checkRes = await pool.query('SELECT * FROM transactions_payout WHERE id = $1', [id]);
    if (checkRes.rowCount === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const txn = checkRes.rows[0];
    const updateRes = await pool.query(
      `UPDATE transactions_payout 
       SET utr = COALESCE($1, utr), status = COALESCE($2, status) 
       WHERE id = $3 RETURNING *`,
      [utr, status || 'SUCCESS', id]
    );

    // If changing to failed and wasn't failed, refund wallet balance
    if (status === 'FAILED' && txn.status !== 'FAILED') {
      await pool.query(
        `UPDATE wallet_balances SET payout_balance = payout_balance + $1 WHERE merchant_id = $2`,
        [txn.amount, txn.merchant_id]
      );
      await pool.query(
        `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [txn.merchant_id, txn.amount, 'CREDIT', 'PAYOUT_REFUND', utr || txn.utr, `Manual Payout Fail Refund by ${user}`]
      );
    }

    res.json(mapPayoutRow(updateRes.rows[0]));
  } catch (err) {
    console.error('Manual payout update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Query Payin Status ---
router.get('/api/v1/upi/q/payin/status/:txnId', async (req, res) => {
  const { txnId } = req.params;

  try {
    const result = await pool.query('SELECT * FROM transactions_payin WHERE txn_id = $1', [txnId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transaction not found' });
    res.json(mapPayinRow(result.rows[0]));
  } catch (err) {
    console.error('Get payin status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Callback Simulators ---
router.post('/api/v1/upi/payin/merchant/callback/:id', (req, res) => {
  res.json({ message: 'Callback sent to merchant successfully' });
});

router.post('/api/v1/upi/payout/merchant/callback/:id', (req, res) => {
  res.json({ message: 'Callback sent to merchant successfully' });
});

// --- Manual prioritizes/releases/requests payout banker routing (Mock successful returns) ---
router.post('/api/v1/upi/payout/update/manual/prioritize', (req, res) => res.json({ success: true }));
router.get('/api/v1/upi/payout/get/manual/stats', (req, res) => res.json({ totalCount: 0, totalAmount: 0 }));
router.post('/api/v1/upi/payout/release/manual/:bankerId/:txnId', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/payout/request/manual/:bankerId', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/payout/request/bulk/:bankerId', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/connector/payout/file/callback', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/connector/payout/file/callback/admin', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/connector/payout/file/callback/admin', (req, res) => res.json({ success: true }));
router.post('/api/v1/upi/reporting/mis/payin/regenerate/:from/:to', (req, res) => res.json({ success: true }));

// --- NOC Summary ---
router.get('/api/v1/upi/noc/payin/sr-mis/summary', (req, res) => res.json([]));
router.get('/api/v1/upi/noc/payin/sr-mis/accounts', (req, res) => res.json([]));
router.get('/api/v1/upi/noc/user/presence', (req, res) => res.json([]));

// --- Supplier PnL list ---
router.get('/api/v1/upi/supplier/pnl/list/:fromDate/:toDate', (req, res) => res.json([]));

module.exports = router;
