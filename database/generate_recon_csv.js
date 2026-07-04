// database/generate_recon_csv.js
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function generateReconCSV() {
  console.log('📊 Starting Bank Statement CSV Generator for Data Engineering pipeline...');

  // Target directories
  const targetDir = path.join(__dirname, '..', 's3_mock', 'bank_statements');
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  try {
    // 1. Fetch Payin Transactions
    const payinRes = await pool.query('SELECT * FROM transactions_payin ORDER BY created_at DESC LIMIT 50');
    // 2. Fetch Payout Transactions
    const payoutRes = await pool.query('SELECT * FROM transactions_payout ORDER BY created_at DESC LIMIT 50');

    const payins = payinRes.rows;
    const payouts = payoutRes.rows;

    if (payins.length === 0 && payouts.length === 0) {
      console.log('⚠️ No transactions found in the database. Please make sure the simulator or seed data is populated first!');
      process.exit(0);
    }

    console.log(`🔍 Found ${payins.length} Payins and ${payouts.length} Payouts in DB.`);

    // Group transactions by Bank Code to generate separate CSV statements per bank
    const statementsByBank = {
      'SBI': [],
      'ICICI': [],
      'HDFC': []
    };

    // Helper to format dates
    const toCSVDate = (date) => {
      return date ? new Date(date).toISOString() : new Date().toISOString();
    };

    // Process Payins (Credits)
    payins.forEach((tx, idx) => {
      // Determine bank from VPA (e.g. klikpay@sbi -> SBI)
      let bank = 'SBI';
      if (tx.vpa && tx.vpa.includes('icici')) bank = 'ICICI';
      if (tx.vpa && tx.vpa.includes('hdfc')) bank = 'HDFC';

      const amount = parseFloat(tx.amount || '0');
      const csvDate = toCSVDate(tx.created_at);
      const utr = tx.utr || `MOCKUTR${tx.id}`;

      // Introduce anomalies
      let bankFee = 0.00;
      let status = 'SUCCESS';

      // Anomaly A: Bank deducted fee for some transactions
      if (idx % 8 === 0) {
        bankFee = parseFloat((amount * 0.01).toFixed(2)); // 1% fee
      }

      // Anomaly B: DB status is PENDING/UNPROCESSED, but bank successfully processed it
      if (tx.status === 'PENDING' || tx.status === 'UNPROCESSED') {
        // 80% chance we simulate that bank processed it successfully to test auto-recon pipeline
        status = Math.random() > 0.2 ? 'SUCCESS' : 'FAILED';
      } else {
        status = tx.status === 'FAILED' ? 'FAILED' : 'SUCCESS';
      }

      statementsByBank[bank].push({
        Transaction_Date: csvDate,
        Value_Date: csvDate,
        Reference_UTR: utr,
        Description: `UPI-IN/${tx.vpa || 'NONE'}/${tx.txn_id}`,
        Debit: '0.00',
        Credit: amount.toFixed(2),
        Bank_Fee: bankFee.toFixed(2),
        Status: status
      });
    });

    // Process Payouts (Debits)
    payouts.forEach((tx, idx) => {
      // Payouts banker name mapping to statement
      let bank = 'SBI';
      if (tx.vpa && tx.vpa.includes('icici')) bank = 'ICICI';
      if (tx.vpa && tx.vpa.includes('hdfc')) bank = 'HDFC';

      const amount = parseFloat(tx.amount || '0');
      const csvDate = toCSVDate(tx.created_at);
      const utr = tx.utr || `MOCKUTR${tx.id}`;

      let bankFee = 1.50; // Standard IMPS flat charge
      let status = 'SUCCESS';

      // Anomaly A: Large amount bank charges
      if (amount > 5000) {
        bankFee = 5.00;
      }

      // Anomaly B: DB status is PENDING but bank processed it
      if (tx.status === 'PENDING' || tx.status === 'UNPROCESSED') {
        status = 'SUCCESS'; // Simulated delayed success
      } else {
        status = tx.status === 'FAILED' ? 'FAILED' : 'SUCCESS';
      }

      statementsByBank[bank].push({
        Transaction_Date: csvDate,
        Value_Date: csvDate,
        Reference_UTR: utr,
        Description: `IMPS-OUT/${tx.vpa || 'NONE'}/${tx.txn_id}`,
        Debit: amount.toFixed(2),
        Credit: '0.00',
        Bank_Fee: bankFee.toFixed(2),
        Status: status
      });
    });

    // 3. Write CSV Files
    const todayStr = new Date().toISOString().split('T')[0];
    
    for (const [bankName, rows] of Object.entries(statementsByBank)) {
      if (rows.length === 0) continue;

      // CSV Header
      let csvContent = 'Transaction_Date,Value_Date,Reference_UTR,Description,Debit,Credit,Bank_Fee,Status\n';
      
      // CSV Rows
      rows.forEach(r => {
        csvContent += `${r.Transaction_Date},${r.Value_Date},${r.Reference_UTR},"${r.Description}",${r.Debit},${r.Credit},${r.Bank_Fee},${r.Status}\n`;
      });

      const fileName = `bank_statement_${todayStr}_${bankName.toLowerCase()}.csv`;
      const filePath = path.join(targetDir, fileName);
      
      fs.writeFileSync(filePath, csvContent);
      console.log(`💾 Generated CSV: [${fileName}](file:///${filePath.replace(/\\/g, '/')}) with ${rows.length} records.`);
    }

    console.log('✅ Reconciliation statements generated successfully in S3 Mock Landing folder!');
  } catch (err) {
    console.error('❌ Error generating bank CSV files:', err);
  } finally {
    process.exit(0);
  }
}

generateReconCSV();
