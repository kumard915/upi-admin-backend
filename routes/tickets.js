// routes/tickets.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// List Tickets (Supports GET and POST for paging/filtering)
router.all('/api/v1/upi/ticket/list', async (req, res) => {
  const mid = req.method === 'POST' ? req.body.mid : req.query.mid;
  const type = req.method === 'POST' ? req.body.type : req.query.type;
  const pageNum = req.method === 'POST' ? req.body.pageNum : req.query.pageNum;
  const perPage = req.method === 'POST' ? req.body.perPage : req.query.perPage;

  const page = parseInt(pageNum || '0', 10);
  const limit = parseInt(perPage || '20', 10);
  const offset = page * limit;

  try {
    let queryStr = 'SELECT *, COUNT(*) OVER() as full_count FROM tickets';
    let params = [];
    let conditions = [];

    if (mid) {
      conditions.push(`txn_id IN (SELECT txn_id FROM transactions_payin WHERE merchant_id = $${params.length + 1})`);
      params.push(mid);
    }
    if (type) {
      conditions.push(`type = $${params.length + 1}`);
      params.push(type);
    }

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);

    const result = await pool.query(queryStr, params);
    
    // Fetch associated transactions for payInTxn object
    const txnIds = result.rows.map(r => r.txn_id).filter(id => !!id);
    let payInTxnsMap = {};
    
    if (txnIds.length > 0) {
      const txnsResult = await pool.query(
        'SELECT * FROM transactions_payin WHERE txn_id = ANY($1)',
        [txnIds]
      );
      
      txnsResult.rows.forEach(t => {
        payInTxnsMap[t.txn_id] = {
          id: t.txn_id,
          seqNum: t.id,
          merchantId: t.merchant_id,
          requestId: t.txn_id,
          customer: {
            id: t.merchant_id,
            name: "Mock Customer",
            mobile: "9999999999",
            email: "customer@mock.com",
            address: "India"
          },
          transaction: {
            amount: parseFloat(t.amount || '0'),
            type: "BASIC",
            successUrl: "https://mock.com/success",
            failUrl: "https://mock.com/failed",
            pendingUrl: "https://mock.com/pending",
            cancelUrl: "https://mock.com/cancel"
          },
          orderCode: "MOCK" + t.id,
          receivingVpa: t.vpa,
          bank: "google",
          utr: t.utr,
          processedAmount: parseFloat(t.amount || '0'),
          amountInPaisa: parseFloat(t.amount || '0') * 100,
          status: t.status,
          createdOn: t.created_at ? new Date(t.created_at).toISOString() : null,
          updatedOn: t.updated_at ? new Date(t.updated_at).toISOString() : null
        };
      });
    }

    const tickets = result.rows.map(row => {
      const { full_count, ...cleanRow } = row;
      return {
        ...cleanRow,
        createdOn: row.created_at ? new Date(row.created_at).toISOString() : null,
        updatedOn: row.updated_at ? new Date(row.updated_at).toISOString() : null,
        payInTxn: payInTxnsMap[row.txn_id] || null
      };
    });

    const totalCount = result.rows[0] ? parseInt(result.rows[0].full_count, 10) : 0;
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      pages: totalPages,
      pageNum: page,
      perPage: limit,
      totalCount: totalCount,
      tickets: tickets
    });
  } catch (err) {
    console.error('List tickets error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Ticket details by ID
router.get('/api/v1/upi/ticket/get/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM tickets WHERE id = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Ticket not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get ticket error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check if a ticket exists for a transaction ID
router.get('/api/v1/upi/ticket/check/:type/:txnId', async (req, res) => {
  const { type, txnId } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM tickets WHERE txn_id = $1 AND type = $2 LIMIT 1',
      [txnId, type]
    );
    if (result.rowCount === 0) return res.json(null);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Check ticket error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create Ticket
router.post('/api/v1/upi/ticket/create', async (req, res) => {
  const { txn_id, type, comments, image_url } = req.body;
  if (!txn_id || !type) {
    return res.status(400).json({ error: 'Transaction ID and type are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO tickets (txn_id, type, comments, image_url, status) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [txn_id, type, comments || '', image_url || null, 'OPEN']
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Create ticket error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Ticket (Comments, Status, image attachments)
router.post('/api/v1/upi/ticket/update', async (req, res) => {
  const { id, comments, status, image_url } = req.body;
  if (!id) return res.status(400).json({ error: 'Ticket ID (id) is required to update' });

  try {
    const result = await pool.query(
      `UPDATE tickets 
       SET comments = COALESCE($1, comments), 
           status = COALESCE($2, status), 
           image_url = COALESCE($3, image_url)
       WHERE id = $4 RETURNING *`,
      [comments, status, image_url, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Ticket not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update ticket error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create Virtual Balance Claim
router.post('/api/v1/virtual-balance/claim/create', async (req, res) => {
  const { entityId, amount, utr, remark } = req.body;

  try {
    // Check if duplicate UTR exists in claims
    const dupRes = await pool.query('SELECT 1 FROM claims WHERE txn_id = $1', [utr]);
    if (dupRes.rowCount > 0) {
      return res.status(500).json({ error: 'Transaction id is not correct and may be repeat' });
    }

    const result = await pool.query(
      `INSERT INTO claims (merchant_id, txn_id, amount, status) 
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [entityId, utr, parseFloat(amount || '0'), 'PENDING']
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Create claim error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
