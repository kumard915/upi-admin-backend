// database/simulator.js
const { pool } = require('../config/db');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const isEnabled = process.env.SIMULATOR_AUTO === 'true';
const txnsPerHour = parseInt(process.env.SIMULATOR_TXN_PER_HOUR || '10000', 10);

// Helper to generate UTR (12-digit number)
function generateUtr() {
  let utr = '';
  for (let i = 0; i < 12; i++) {
    utr += Math.floor(Math.random() * 10).toString();
  }
  return utr;
}

// Helper to generate custom transaction IDs
function generateTxnId(prefix = 'TXN') {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 100000)}`;
}

let accountsList = [];
let merchantsList = [];
let bankersList = [];

// Refresh active references from DB
async function refreshMetadata() {
  try {
    const accs = await pool.query("SELECT vpa, whitelist_mid[1] as merchant_id FROM accounts WHERE enabled = true");
    accountsList = accs.rows.filter(r => r.merchant_id);

    const mrcs = await pool.query('SELECT id FROM merchants WHERE status = \'ACTIVE\'');
    merchantsList = mrcs.rows;

    const bnks = await pool.query('SELECT id FROM bankers WHERE status = \'ACTIVE\'');
    bankersList = bnks.rows;
  } catch (err) {
    console.error('[Simulator] Error refreshing metadata:', err.message);
  }
}

async function runBatch() {
  if (accountsList.length === 0 || merchantsList.length === 0) {
    await refreshMetadata();
    if (accountsList.length === 0 || merchantsList.length === 0) return;
  }

  // Calculate batch size based on 5-second interval
  // Rate per 5 seconds = (txnsPerHour / 3600) * 5 = txnsPerHour / 720
  const batchSize = Math.max(1, Math.round(txnsPerHour / 720));
  
  let payinsInserted = 0;
  let payoutsInserted = 0;

  for (let i = 0; i < batchSize; i++) {
    const isPayin = Math.random() > 0.4; // 60% Pay-ins, 40% Pay-outs

    if (isPayin) {
      // Pay-in Transaction
      const acc = accountsList[Math.floor(Math.random() * accountsList.length)];
      const amount = parseFloat((Math.random() * 10000 + 10).toFixed(2));
      const txnId = generateTxnId('PAYIN');
      const utr = generateUtr();

      // Insert initially in ACCEPTED or PENDING_PAYMENT status
      const status = Math.random() > 0.5 ? 'ACCEPTED' : 'PENDING_PAYMENT';

      try {
        await pool.query(
          `INSERT INTO transactions_payin (txn_id, utr, amount, status, vpa, merchant_id) 
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [txnId, utr, amount, status, acc.vpa, acc.merchant_id]
        );
        payinsInserted++;
      } catch (err) {
        // Skip duplicate UTR/TxnID errors silently in simulation
      }

    } else {
      // Pay-out Transaction
      const merchantId = merchantsList[Math.floor(Math.random() * merchantsList.length)].id;
      const bankerId = bankersList.length > 0 ? bankersList[Math.floor(Math.random() * bankersList.length)].id : null;
      const amount = parseFloat((Math.random() * 5000 + 100).toFixed(2));
      const txnId = generateTxnId('PAYOUT');
      const utr = generateUtr();
      const vpa = `payout-${Math.floor(Math.random() * 100000)}@paytm`;

      // Payout initially starts as PENDING or PENDING_PAYMENT
      const status = Math.random() > 0.5 ? 'PENDING' : 'PENDING_PAYMENT';

      try {
        // Payout requires sufficient balance in the merchant's payout wallet
        const balRes = await pool.query(
          'SELECT payout_balance FROM wallet_balances WHERE merchant_id = $1',
          [merchantId]
        );
        const currentBal = balRes.rows[0] ? parseFloat(balRes.rows[0].payout_balance) : 0;

        if (currentBal >= amount) {
          await pool.query(
            `INSERT INTO transactions_payout (txn_id, utr, amount, status, vpa, merchant_id, banker_id) 
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [txnId, utr, amount, status, vpa, merchantId, bankerId]
          );

          // Deduct from wallet immediately to lock balance
          await pool.query(
            `UPDATE wallet_balances 
             SET payout_balance = payout_balance - $1 
             WHERE merchant_id = $2`,
            [amount, merchantId]
          );

          await pool.query(
            `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [merchantId, amount, 'DEBIT', 'PAYOUT', utr, 'Payout Wallet Debit']
          );
          payoutsInserted++;
        }
      } catch (err) {
        // Skip silent errors
      }
    }
  }

  if (payinsInserted > 0 || payoutsInserted > 0) {
    console.log(`[Simulator] Generated batch: +${payinsInserted} Payins, +${payoutsInserted} Payouts`);
  }
}

// Background process to transition pending payins to success/failed
async function processPendingPayins() {
  try {
    // Select transactions that are pending/accepted and older than 8 seconds
    const result = await pool.query(
      `SELECT id, txn_id, amount, merchant_id, vpa, utr FROM transactions_payin 
       WHERE status IN ('ACCEPTED', 'PENDING_PAYMENT') 
       AND created_at < NOW() - INTERVAL '8 seconds'
       ORDER BY created_at ASC LIMIT 40`
    );

    for (const row of result.rows) {
      const roll = Math.random();
      let finalStatus = 'SUCCESS_AUTO';
      if (roll > 0.94) finalStatus = 'FAILED';
      else if (roll > 0.88) finalStatus = 'TIMEOUT';
      else if (roll > 0.84) finalStatus = 'SUCCESS_MANUAL';
      else if (roll > 0.80) finalStatus = 'SUCCESS_INCOMPLETE';
      else if (roll > 0.76) finalStatus = 'SUCCESS_FROM_FAILED';
      else if (roll > 0.72) finalStatus = 'CANCELED';
      else if (roll > 0.68) finalStatus = 'SYS_ERROR';

      // Update status in database
      await pool.query(
        'UPDATE transactions_payin SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [finalStatus, row.id]
      );

      // If transition leads to success, credit merchant wallet and log ledger
      if (finalStatus.startsWith('SUCCESS')) {
        await pool.query(
          `UPDATE wallet_balances 
           SET settlement_balance = settlement_balance + $1 
           WHERE merchant_id = $2`,
          [row.amount, row.merchant_id]
        );

        await pool.query(
          `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [row.merchant_id, row.amount, 'CREDIT', 'SETTLEMENT', row.utr, 'Settlement Credit from Payin']
        );
      }
    }
  } catch (err) {
    console.error('[Simulator] Error processing pending payins:', err.message);
  }
}

// Background process to transition pending payouts to success/failed
async function processPendingPayouts() {
  try {
    // Select transactions that are pending/accepted and older than 10 seconds
    const result = await pool.query(
      `SELECT id, txn_id, amount, status, merchant_id, banker_id, vpa, utr FROM transactions_payout 
       WHERE status IN ('PENDING', 'PENDING_PAYMENT', 'UNPROCESSED') 
       AND created_at < NOW() - INTERVAL '10 seconds'
       ORDER BY created_at ASC LIMIT 40`
    );

    for (const row of result.rows) {
      const roll = Math.random();
      let finalStatus = 'SUCCESS_AUTO';
      if (roll > 0.94) finalStatus = 'FAILED';
      else if (roll > 0.88) finalStatus = 'TIMEOUT';
      else if (roll > 0.84) finalStatus = 'SUCCESS_MANUAL';
      else if (roll > 0.80) finalStatus = 'SUCCESS_INCOMPLETE';

      // Update status in database
      await pool.query(
        'UPDATE transactions_payout SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [finalStatus, row.id]
      );

      // If transition leads to failure, refund merchant wallet
      if (finalStatus === 'FAILED' || finalStatus === 'TIMEOUT') {
        await pool.query(
          `UPDATE wallet_balances 
           SET payout_balance = payout_balance + $1 
           WHERE merchant_id = $2`,
          [row.amount, row.merchant_id]
        );

        await pool.query(
          `INSERT INTO wallet_transactions (merchant_id, amount, type, txn_type, utr, remark) 
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [row.merchant_id, row.amount, 'CREDIT', 'PAYOUT', row.utr, 'Payout Refund from Failed/Timeout']
        );
      }
    }
  } catch (err) {
    console.error('[Simulator] Error processing pending payouts:', err.message);
  }
}

function start() {
  if (!isEnabled) {
    console.log('[Simulator] Auto transaction simulator is DISABLED.');
    return;
  }

  console.log(`[Simulator] Auto transaction simulator is ENABLED. Rate: ${txnsPerHour} per hour (~${Math.max(1, Math.round(txnsPerHour / 720))} per 5s).`);
  
  // Refresh meta every 1 minute
  refreshMetadata();
  setInterval(refreshMetadata, 60000);

  // Run simulation batch every 5 seconds
  setInterval(runBatch, 5000);

  // Process and finalize pending payins every 3 seconds
  setInterval(processPendingPayins, 3000);

  // Process and finalize pending payouts every 3 seconds
  setInterval(processPendingPayouts, 3000);
}

module.exports = {
  start,
  refreshMetadata
};
