// database/seed.js
const { pool } = require('../config/db');
const { sha256Hex, generateRandomString } = require('../utils/helpers');

async function seed() {
  console.log('🌱 Seeding database...');

  try {
    // 1. Clear existing data in reverse order of foreign keys
    console.log('🧹 Cleaning old data...');
    await pool.query('DELETE FROM alarms');
    await pool.query('DELETE FROM settlements');
    await pool.query('DELETE FROM settlement_accounts');
    await pool.query('DELETE FROM claims');
    await pool.query('DELETE FROM tickets');
    await pool.query('DELETE FROM transactions_payout');
    await pool.query('DELETE FROM transactions_payin');
    await pool.query('DELETE FROM wallet_transactions');
    await pool.query('DELETE FROM wallet_balances');
    await pool.query('DELETE FROM accounts');
    await pool.query('DELETE FROM bankers');
    await pool.query('DELETE FROM merchant_users');
    await pool.query('DELETE FROM merchants');
    await pool.query('DELETE FROM tokens');
    await pool.query('DELETE FROM users');

    // 2. Seed System Admin User
    console.log('👤 Seeding default admin user...');
    const adminSalt = 'TEST_SALT';
    // Hashing 'admin' + 'TEST_SALT'
    const adminPasswordHash = sha256Hex('admin' + adminSalt);
    const userRes = await pool.query(
      `INSERT INTO users (username, password_hash, salt, role, status, first_login) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      ['admin', adminPasswordHash, adminSalt, 'ROLE_SUPERADMIN', 'ACTIVE', 'N']
    );
    const adminId = userRes.rows[0].id;
    console.log(`   - Seeded user: admin (ID: ${adminId})`);

    // 3. Seed Merchants
    console.log('🏢 Seeding merchants...');
    
    // Seed parent reseller TESTING first
    const resReseller = await pool.query(
      `INSERT INTO merchants (name, mid, status, type, alias, contact_name, contact_mobile, contact_email, "limit") 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      ['TESTING', 'TESTMID001', 'ACTIVE', 'BASIC', 'TESTING', 'TESTING', '9899998888', 'testing@intellimate.xyz', 500000.00]
    );
    const resellerId = resReseller.rows[0].id;
    
    // Seed wallet for reseller
    await pool.query(
      `INSERT INTO wallet_balances (merchant_id, payout_balance, settlement_balance) VALUES ($1, $2, $3)`,
      [resellerId, 500000.00, 250000.00]
    );

    const merchantsData = [
      { name: 'KlikPay Merchant', mid: 'KLIKMID01', type: 'BASIC', reseller_id: resellerId },
      { name: 'Banqo Partner', mid: 'BANQMID02', type: 'AUTO', reseller_id: resellerId },
      { name: 'Leo Merchant', mid: 'LEOMID03', type: 'AUTO_CONFIRM', reseller_id: resellerId },
      { name: 'Paytom Retailer', mid: 'PAYTMID04', type: 'BASIC', reseller_id: resellerId }
    ];

    const merchantIds = [resellerId];
    for (const m of merchantsData) {
      const res = await pool.query(
        `INSERT INTO merchants (name, mid, status, type, reseller_id, alias, contact_name, contact_mobile, contact_email, "limit") 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
        [m.name, m.mid, 'ACTIVE', m.type, m.reseller_id, m.name, m.name + ' contact', '9999999999', 'contact@gmail.com', 500000.00]
      );
      const midId = res.rows[0].id;
      merchantIds.push(midId);

      // Seed merchant wallets (balances)
      await pool.query(
        `INSERT INTO wallet_balances (merchant_id, payout_balance, settlement_balance) VALUES ($1, $2, $3)`,
        [midId, 500000.00, 250000.00]
      );

      // Seed merchant user
      const mSalt = generateRandomString();
      const mPasswordHash = sha256Hex('merchant123' + mSalt);
      await pool.query(
        `INSERT INTO merchant_users (merchant_id, username, password_hash) VALUES ($1, $2, $3)`,
        [midId, `${m.mid.toLowerCase()}_user`, mPasswordHash]
      );
    }
    console.log(`   - Seeded parent reseller (TESTING) and ${merchantsData.length} linked merchants.`);

    // 4. Seed Bankers
    console.log('🏦 Seeding bankers...');
    const bankersData = [
      { id: 'COMPANY_136', name: 'State Bank of India', limit: 500000.00 },
      { id: 'COMPANY_142', name: 'ICICI Bank', limit: 15000000.00 },
      { id: 'COMPANY_137', name: 'HDFC Bank', limit: 12000000.00 },
      { id: 'COMPANY_152', name: 'Yes Bank Payout', limit: 10000000.00 },
      { id: 'APEX_1', name: 'Apex Banker Payout', limit: 10000000.00 }
    ];

    for (const b of bankersData) {
      await pool.query(
        `INSERT INTO bankers (id, name, status, "limit") VALUES ($1, $2, $3, $4)`,
        [b.id, b.name, 'ACTIVE', b.limit]
      );

      // Seed settlement bank accounts for bankers
      await pool.query(
        `INSERT INTO settlement_accounts (banker_id, bank_name, account_number, ifsc, status) 
         VALUES ($1, $2, $3, $4, $5)`,
        [b.id, b.name, '99912' + generateRandomString(7).replace(/\D/g, '0'), 'SBIN0000123', 'ACTIVE']
      );
    }
    console.log(`   - Seeded ${bankersData.length} bankers with settlement accounts.`);

    // 5. Seed VPA Accounts
    console.log('📱 Seeding VPA accounts...');
    const vpas = [
      { vpa: 'klikpay@sbi', bank: 'sbi', merchant_id: merchantIds[0], accName: 'KlikPay Business Account', enabled: true, type: 'PAYIN', bankerId: 'COMPANY_136', zone: 'COMPANY_136', allowedTxnType: ["BASIC", "AUTO", "AUTO_CONFIRM"], scope: ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"] },
      { vpa: 'banqopay@icici', bank: 'icici', merchant_id: merchantIds[1], accName: 'Banqo Merchant VPA', enabled: true, type: 'PAYIN', bankerId: 'COMPANY_136', zone: 'COMPANY_136', allowedTxnType: ["BASIC", "AUTO", "AUTO_CONFIRM"], scope: ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"] },
      { vpa: 'leopay@hdfc', bank: 'hdfc', merchant_id: merchantIds[2], accName: 'Leo Auto Payment', enabled: true, type: 'PAYIN', bankerId: 'COMPANY_136', zone: 'COMPANY_136', allowedTxnType: ["BASIC", "AUTO", "AUTO_CONFIRM"], scope: ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"] },
      { vpa: 'paytom@sbi', bank: 'sbi', merchant_id: merchantIds[3], accName: 'Paytom Demo VPA', enabled: true, type: 'PAYIN', bankerId: 'COMPANY_136', zone: 'COMPANY_136', allowedTxnType: ["BASIC", "AUTO", "AUTO_CONFIRM"], scope: ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"] },
      { vpa: 'deepak@12sbissssss', bank: 'State Bank of India', merchant_id: merchantIds[3], accName: 'RK Enterprises Test', enabled: false, forUse: false, useManual: false, type: 'PAYIN', bankerId: '787878777', zone: 'DEEEPAK_DDD', allowedTxnType: ["BASIC", "AUTO", "AUTO_CONFIRM"], scope: ["PAYIN", "MINI_STMT", "STMT_DOWNLOAD"] },
      { vpa: 'Company1-Manual@api', bank: 'api', merchant_id: null, accName: 'Company1-Manual', enabled: true, type: 'PAYOUT', bankerId: 'COMPANY_152', zone: 'COMPANY_1', allowedTxnType: ["MANUAL"], scope: ["PAYOUT"] },
      { vpa: 'Apex1-Manual@api', bank: 'api', merchant_id: null, accName: 'Apex1-Manual', enabled: false, forUse: false, useManual: true, type: 'PAYOUT', bankerId: 'APEX_1', zone: 'APEX_1', allowedTxnType: ["MANUAL"], scope: ["PAYOUT"] }
    ];

    for (const v of vpas) {
      const isPayout = v.type === 'PAYOUT';
      await pool.query(
        `INSERT INTO accounts (
          vpa, bank, acc_name, acc_num, mobile, email, credentials, 
          max_limit, max_count, max_ticket_size, min_ticket_size, avg_ticket_size, 
          zone, type, scope, banker_id, ft_details, whitelist_mid, enabled, for_use, use_manual
        ) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
        [
          v.vpa, v.bank, v.accName, 
          isPayout ? 'http://172.16.0.10:00000' : (v.enabled !== false ? '198001000006463' : '787877656676'), 
          isPayout ? (v.vpa === 'Apex1-Manual@api' ? '5099950888' : '7099951111') : (v.enabled !== false ? '9156018082' : '9773877765'), 
          isPayout ? (v.vpa === 'Apex1-Manual@api' ? 'Apex1-Manual@api.com' : 'Company1-Manual@api.com') : (v.enabled !== false ? 'thakorhitesh5544kk@gmail.com' : 'kumar.deepak915@gdddd.cnnnh'),
          JSON.stringify(isPayout ? (v.vpa === 'Apex1-Manual@api' ? { username: "5099950999", password: "5099950999", securityQ: "5099950999" } : { username: "7099950111", password: "7099950111", securityQ: "7099950111" }) : (v.enabled !== false ? { username: "thakorhitesh5544kk@gmail.com", password: "Gpay@123", securityQ: "KRISH" } : { username: "deeep1222", password: "deep@111", securityQ: "deepp22222" })),
          1000000.00, 1000, 
          isPayout ? (v.vpa === 'Apex1-Manual@api' ? 50000.00 : 25000.00) : 50000.00, 
          isPayout ? 200.00 : 100.00, 
          isPayout ? 100000.00 : 1000.00,
          v.zone, v.type, v.scope, v.bankerId,
          JSON.stringify({ bank: isPayout ? "API" : "Google 4 Biz", account: isPayout ? "http://172.16.0.10:00000" : (v.enabled !== false ? "198001000006463" : "787877656676"), ifsc: isPayout ? "IFSC000123" : "SBIN0000001", remarks: "Seed" }),
          v.enabled !== false && v.merchant_id ? [v.merchant_id] : [], 
          v.enabled !== false, 
          v.forUse !== false, 
          v.useManual !== false
        ]
      );
    }
    console.log(`   - Seeded ${vpas.length} VPA accounts.`);

    // 6. Seed Alarms
    console.log('🚨 Seeding system alarms...');
    await pool.query(
      `INSERT INTO alarms (message, status) VALUES ($1, $2), ($3, $4)`,
      ['ICICI Gateway slow response times detected.', 'ON', 'SBI balance limit approaching 90%.', 'ON']
    );

    console.log('✅ Seeding completed successfully!');
  } catch (err) {
    console.error('❌ Error seeding database:', err.message);
  } finally {
    process.exit(0);
  }
}

seed();
