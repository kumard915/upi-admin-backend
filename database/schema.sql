-- schema.sql
-- UPI Admin Portal database schema for PostgreSQL

-- Drop existing tables if they exist cascade to recreate cleanly
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS tokens CASCADE;
DROP TABLE IF EXISTS merchants CASCADE;
DROP TABLE IF EXISTS merchant_users CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS bankers CASCADE;
DROP TABLE IF EXISTS wallet_balances CASCADE;
DROP TABLE IF EXISTS wallet_transactions CASCADE;
DROP TABLE IF EXISTS transactions_payin CASCADE;
DROP TABLE IF EXISTS transactions_payout CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;
DROP TABLE IF EXISTS claims CASCADE;
DROP TABLE IF EXISTS settlement_accounts CASCADE;
DROP TABLE IF EXISTS settlements CASCADE;
DROP TABLE IF EXISTS alarms CASCADE;

-- Enable UUID extension if available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. System Users & Sessions
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    salt VARCHAR(255),
    role VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    first_login VARCHAR(5) DEFAULT 'N',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tokens (
    token VARCHAR(255) PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    additional JSONB DEFAULT '{}'
);

-- 2. Merchants & Resellers
CREATE TABLE merchants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    mid VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    reseller_id UUID REFERENCES merchants(id) ON DELETE SET NULL,
    type VARCHAR(50) DEFAULT 'BASIC',
    
    -- Real-world Staging Columns
    alias VARCHAR(100),
    url VARCHAR(255),
    logo VARCHAR(255),
    contact_name VARCHAR(100),
    contact_mobile VARCHAR(20),
    contact_email VARCHAR(100),
    "limit" NUMERIC(15, 2) DEFAULT 500000.00,
    min_ticket_size NUMERIC(15, 2) DEFAULT 1.00,
    max_ticket_size NUMERIC(15, 2) DEFAULT 250000.00,
    min_ticket_size_payout NUMERIC(15, 2) DEFAULT 100.00,
    max_ticket_size_payout NUMERIC(15, 2) DEFAULT 250000.00,
    enabled BOOLEAN DEFAULT TRUE,
    secret VARCHAR(255),
    payin BOOLEAN DEFAULT TRUE,
    payout BOOLEAN DEFAULT TRUE,
    payin_reserve NUMERIC(15, 2) DEFAULT 0.00,
    reserve_duration INT DEFAULT 50,
    payin_mdr NUMERIC(5, 2) DEFAULT 0.00,
    payout_mdr NUMERIC(5, 2) DEFAULT 0.00,
    dt_mdr NUMERIC(5, 2) DEFAULT 0.00,
    manual_payout BOOLEAN DEFAULT TRUE,
    hybrid BOOLEAN DEFAULT TRUE,
    redirect_type VARCHAR(50) DEFAULT 'INTERNAL',
    flow_type VARCHAR(50) DEFAULT 'NORMAL',
    reseller VARCHAR(100),
    validate_hash BOOLEAN DEFAULT FALSE,
    is_agent BOOLEAN DEFAULT FALSE,
    dt_add VARCHAR(100),
    dt_net VARCHAR(100),
    dt BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE merchant_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id UUID REFERENCES merchants(id) ON DELETE CASCADE,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. UPI VPAs & Banker Accounts
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vpa VARCHAR(255) UNIQUE NOT NULL,
    bank VARCHAR(100) NOT NULL,
    acc_name VARCHAR(150),
    acc_num VARCHAR(100),
    mobile VARCHAR(20),
    email VARCHAR(100),
    credentials JSONB DEFAULT '{}',
    active_sim BOOLEAN DEFAULT TRUE,
    assigned BOOLEAN DEFAULT FALSE,
    max_limit NUMERIC(15, 2) DEFAULT 1000000.00,
    max_count INT DEFAULT 1000,
    max_ticket_size NUMERIC(15, 2) DEFAULT 50000.00,
    min_ticket_size NUMERIC(15, 2) DEFAULT 100.00,
    avg_ticket_size NUMERIC(15, 2) DEFAULT 1000.00,
    zone VARCHAR(100),
    enabled BOOLEAN DEFAULT TRUE,
    for_use BOOLEAN DEFAULT TRUE,
    use_manual BOOLEAN DEFAULT TRUE,
    blacklisted BOOLEAN DEFAULT FALSE,
    allowed_txn_type TEXT[] DEFAULT '{"BASIC","AUTO","AUTO_CONFIRM"}',
    whitelist_mid TEXT[] DEFAULT '{}',
    mcc VARCHAR(10) DEFAULT '4900',
    type VARCHAR(50) DEFAULT 'PAYIN',
    scope TEXT[] DEFAULT '{"PAYIN","MINI_STMT","STMT_DOWNLOAD"}',
    banker_id VARCHAR(100),
    mdr NUMERIC(5, 2) DEFAULT 0.00,
    ft_details JSONB DEFAULT '{}',
    notes JSONB DEFAULT '{}',
    version INT DEFAULT 0,
    used_on TIMESTAMP,
    last_success_on TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE bankers (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    "limit" NUMERIC(15, 2) DEFAULT 10000000.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Wallet Balances & Ledger Transactions
CREATE TABLE wallet_balances (
    merchant_id UUID PRIMARY KEY REFERENCES merchants(id) ON DELETE CASCADE,
    payout_balance NUMERIC(15, 2) DEFAULT 0.00,
    settlement_balance NUMERIC(15, 2) DEFAULT 0.00
);

CREATE TABLE wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id UUID REFERENCES merchants(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'CREDIT', 'DEBIT'
    txn_type VARCHAR(50) NOT NULL, -- 'PAYOUT', 'SETTLEMENT', 'TRANSFER', 'LOAD', etc.
    utr VARCHAR(100),
    remark TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Transactions History (Pay-in & Pay-out)
CREATE TABLE transactions_payin (
    id SERIAL PRIMARY KEY,
    txn_id VARCHAR(100) UNIQUE NOT NULL,
    utr VARCHAR(100) UNIQUE,
    amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'SUCCESS', -- 'SUCCESS', 'FAILED', 'PENDING'
    vpa VARCHAR(255) REFERENCES accounts(vpa) ON DELETE SET NULL,
    merchant_id UUID REFERENCES merchants(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transactions_payout (
    id SERIAL PRIMARY KEY,
    txn_id VARCHAR(100) UNIQUE NOT NULL,
    utr VARCHAR(100) UNIQUE,
    amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'SUCCESS', -- 'SUCCESS', 'FAILED', 'PENDING'
    vpa VARCHAR(255),
    merchant_id UUID REFERENCES merchants(id) ON DELETE SET NULL,
    banker_id VARCHAR(100) REFERENCES bankers(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Support Tickets & Claims
CREATE TABLE tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    txn_id VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'CHARGEBACK', 'BOUNCEBACK', 'TICKET'
    status VARCHAR(20) DEFAULT 'OPEN', -- 'OPEN', 'RESOLVED'
    comments TEXT,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id UUID REFERENCES merchants(id) ON DELETE CASCADE,
    txn_id VARCHAR(100) NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Bankers Settlement Bank Accounts & Settlement logs
CREATE TABLE settlement_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    banker_id VARCHAR(100) REFERENCES bankers(id) ON DELETE CASCADE,
    bank_name VARCHAR(100) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    ifsc VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE'
);

CREATE TABLE settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    banker_id VARCHAR(100) REFERENCES bankers(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING', -- 'PENDING', 'APPROVED', 'REJECTED', 'COMPLETE'
    img_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Alarm / Notifications
CREATE TABLE alarms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'ON', -- 'ON', 'OFF'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Indexes for CDC / Airflow Incremental loading queries
CREATE INDEX IF NOT EXISTS idx_payin_created_at ON transactions_payin(created_at);
CREATE INDEX IF NOT EXISTS idx_payout_created_at ON transactions_payout(created_at);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_created_at ON wallet_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_settlements_created_at ON settlements(created_at);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at);
