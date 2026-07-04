// routes/wallets.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// Get Merchant Wallet Balance
router.get('/api/v1/upi/merchant/wallet/get/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT payout_balance, settlement_balance FROM wallet_balances WHERE merchant_id = $1`,
      [id]
    );

    const row = result.rows[0];
    const payoutBalance = row ? parseFloat(row.payout_balance || '0') : 0.00;
    const settlementBalance = row ? parseFloat(row.settlement_balance || '0') : 0.00;

    res.json([
      {
        id: `${id}-payin`,
        mid: id,
        type: "payin",
        reseller: false,
        balance: settlementBalance,
        createdOn: new Date().toISOString(),
        version: 0
      },
      {
        id: `${id}-payout`,
        mid: id,
        type: "payout",
        reseller: false,
        balance: payoutBalance,
        createdOn: new Date().toISOString(),
        version: 0
      },
      {
        id: `${id}-reserve`,
        mid: id,
        type: "reserve",
        reseller: false,
        balance: 0.00,
        createdOn: new Date().toISOString(),
        version: 0
      }
    ]);
  } catch (err) {
    console.error('Get wallet error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Wallet Transactions List (Ledger Statement)
router.get('/api/v1/upi/merchant/wallet/transaction/:mid/:page', async (req, res) => {
  const { mid, page } = req.params;
  const pageNum = parseInt(page || '0', 10);
  const limit = 20;
  const offset = pageNum * limit;

  try {
    const result = await pool.query(
      `SELECT *, COUNT(*) OVER() as full_count FROM wallet_transactions 
       WHERE merchant_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [mid, limit, offset]
    );

    const totalCount = result.rows[0] ? parseInt(result.rows[0].full_count, 10) : 0;
    const totalPages = Math.ceil(totalCount / limit);

    const transactions = result.rows.map(row => {
      const { full_count, ...cleanRow } = row;
      return {
        ...cleanRow,
        createdOn: row.created_at ? new Date(row.created_at).toISOString() : null,
        updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : null
      };
    });

    res.json({
      pages: totalPages,
      pageNum: pageNum,
      perPage: limit,
      total: totalCount,
      transactions: transactions
    });
  } catch (err) {
    console.error('List wallet transactions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Payout Wallet - Credit (Manual Load Payout Wallet)
router.post('/api/v1/upi/merchant/wallet/payout/credit/:mid/:amount/:remark/:utr', async (req, res) => {
  const { mid, amount, remark, utr } = req.params;
  const amtVal = parseFloat(amount);

  try {
    // 1. Update balance
    await pool.query(
      `UPDATE wallet_balances 
       SET payout_balance = payout_balance + $1 
       WHERE merchant_id = $2`,
      [amtVal, mid]
    );

    // 2. Log ledger txn
    const logRes = await pool.query(
      `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [mid, amtVal, 'CREDIT', 'PAYOUT_CREDIT', utr, remark || 'Manual Load Payout Wallet']
    );

    res.json(logRes.rows[0]);
  } catch (err) {
    console.error('Payout credit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Payout Wallet - Debit (Manual Debit Payout Wallet)
router.post('/api/v1/upi/merchant/wallet/payout/debit/:mid/:amount/:remark/:utr', async (req, res) => {
  const { mid, amount, remark, utr } = req.params;
  const amtVal = parseFloat(amount);

  try {
    // 1. Update balance
    await pool.query(
      `UPDATE wallet_balances 
       SET payout_balance = payout_balance - $1 
       WHERE merchant_id = $2`,
      [amtVal, mid]
    );

    // 2. Log ledger txn
    const logRes = await pool.query(
      `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [mid, amtVal, 'DEBIT', 'PAYOUT_DEBIT', utr, remark || 'Manual Debit Payout Wallet']
    );

    res.json(logRes.rows[0]);
  } catch (err) {
    console.error('Payout debit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Settlement Wallet - Debit (Settlement Manual Debit)
router.post('/api/v1/upi/merchant/wallet/settlement/debit/:mid/:amount/:remark/:utr', async (req, res) => {
  const { mid, amount, remark, utr } = req.params;
  const amtVal = parseFloat(amount);

  try {
    // 1. Update balance
    await pool.query(
      `UPDATE wallet_balances 
       SET settlement_balance = settlement_balance - $1 
       WHERE merchant_id = $2`,
      [amtVal, mid]
    );

    // 2. Log ledger txn
    const logRes = await pool.query(
      `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [mid, amtVal, 'DEBIT', 'SETTLEMENT_DEBIT', utr, remark || 'Manual Debit Settlement Wallet']
    );

    res.json(logRes.rows[0]);
  } catch (err) {
    console.error('Settlement debit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reseller / Merchant Wallet - Inter-wallet Transfer
router.post('/api/v1/upi/merchant/wallet/transfer/:fromMid/:toMid/:amount/hash', async (req, res) => {
  const { fromMid, toMid, amount } = req.params;
  const amtVal = parseFloat(amount);

  try {
    // 1. Deduct from sender payout balance
    await pool.query(
      `UPDATE wallet_balances 
       SET payout_balance = payout_balance - $1 
       WHERE merchant_id = $2`,
      [amtVal, fromMid]
    );

    // 2. Add to recipient payout balance
    await pool.query(
      `UPDATE wallet_balances 
       SET payout_balance = payout_balance + $1 
       WHERE merchant_id = $2`,
      [amtVal, toMid]
    );

    const utr = `TRANSFER-${Date.now()}`;

    // 3. Log sender transaction
    await pool.query(
      `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [fromMid, amtVal, 'DEBIT', 'TRANSFER_OUT', utr, `Wallet Transfer to ${toMid}`]
    );

    // 4. Log recipient transaction
    await pool.query(
      `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [toMid, amtVal, 'CREDIT', 'TRANSFER_IN', utr, `Wallet Transfer from ${fromMid}`]
    );

    res.json({ success: true, utr, amount: amtVal });
  } catch (err) {
    console.error('Wallet transfer error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Wallet Statement Report CSV / Export endpoint
router.get('/api/v1/upi/merchant/wallet/report/:mid/:fromDate/:toDate', async (req, res) => {
  const { mid, fromDate, toDate } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM wallet_transactions 
       WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3
       ORDER BY created_at DESC`,
      [mid, fromDate, toDate]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Wallet report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
