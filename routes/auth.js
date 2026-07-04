// routes/auth.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { sha256Hex, parseInterleavedString, generateRandomString } = require('../utils/helpers');

// Helper to generate auth token
function generateToken() {
  return generateRandomString(32);
}

// IP Fetch Utility
router.get('/api/ip', (req, res) => {
  let ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '1.1.1.1';
  if (ip.includes('::ffff:')) {
    ip = ip.split('::ffff:')[1];
  }
  if (ip === '::1') ip = '127.0.0.1';
  res.json({ ip });
});

// Login / Create Token
router.post('/auth/token/system/create', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const userRes = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = userRes.rows[0];

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password hash
    const inputHash = sha256Hex(password + user.salt);
    if (inputHash !== user.password_hash) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'User account is not active' });
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    
    const additional = {
      GOD_MODE_URL: null,
      FIRST_LOGIN: user.first_login || 'N',
      IP: req.query.ip || '127.0.0.1',
      CHALLENGE: 'false'
    };

    await pool.query(
      'INSERT INTO tokens (token, username, expires_at, additional) VALUES ($1, $2, $3, $4)',
      [token, user.username, expiresAt, additional]
    );

    res.json({
      token,
      username: user.username,
      roles: [user.role],
      additional
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update token/fingerprint
router.post('/auth/token/system/update', async (req, res) => {
  const { token, additional } = req.body;
  
  try {
    const tokenRes = await pool.query('SELECT * FROM tokens WHERE token = $1', [token]);
    if (tokenRes.rowCount === 0) {
      return res.status(404).json({ error: 'Token not found or expired' });
    }

    const existingToken = tokenRes.rows[0];
    const newAdditional = { ...existingToken.additional, ...(additional || {}) };

    await pool.query(
      'UPDATE tokens SET additional = $1 WHERE token = $2',
      [newAdditional, token]
    );

    res.json({
      token,
      username: existingToken.username,
      additional: newAdditional
    });
  } catch (err) {
    console.error('Token update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset Password - Standard User
router.post('/auth/system/user/update/password/:id', async (req, res) => {
  const userId = req.params.id;
  const encodedText = req.query.encodedText;

  if (!encodedText) {
    return res.status(400).send('Bad Request: encodedText is required');
  }

  try {
    const { oldPass, newPass } = parseInterleavedString(encodedText);

    // Fetch user details
    const userRes = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const user = userRes.rows[0];

    if (!user) {
      return res.status(404).send('User not found');
    }

    // Verify old password
    const oldHash = sha256Hex(oldPass + user.salt);
    if (oldHash !== user.password_hash) {
      return res.status(400).send('Old password incorrect');
    }

    // Update to new password
    const newSalt = generateRandomString();
    const newHash = sha256Hex(newPass + newSalt);

    await pool.query(
      'UPDATE users SET password_hash = $1, salt = $2, first_login = $3 WHERE id = $4',
      [newHash, newSalt, 'N', userId]
    );

    res.send('SUCCESS - Password updated');
  } catch (err) {
    console.error('Password update error:', err);
    res.status(500).send('Password reset failed: ' + err.message);
  }
});

// Reset Password - Merchant User (Query Parameter Based)
router.post('/api/v1/upi/merchant/user/update/password', async (req, res) => {
  const { username, encodedText } = req.query;

  if (!username || !encodedText) {
    return res.status(400).send('Username and encodedText are required');
  }

  try {
    const { oldPass, newPass } = parseInterleavedString(encodedText);

    // Fetch user
    const userRes = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = userRes.rows[0];

    if (!user) {
      return res.status(404).send('User not found');
    }

    // Verify old password
    const oldHash = sha256Hex(oldPass + user.salt);
    if (oldHash !== user.password_hash) {
      return res.status(400).send('Old password incorrect');
    }

    // Update
    const newSalt = generateRandomString();
    const newHash = sha256Hex(newPass + newSalt);

    await pool.query(
      'UPDATE users SET password_hash = $1, salt = $2, first_login = $3 WHERE username = $4',
      [newHash, newSalt, 'N', username]
    );

    res.send('SUCCESS - Password updated');
  } catch (err) {
    console.error('Merchant password update error:', err);
    res.status(500).send('Password reset failed: ' + err.message);
  }
});

// Create System User
router.post('/auth/system/user/create', async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password and role are required' });
  }

  try {
    const salt = generateRandomString();
    const hash = sha256Hex(password + salt);

    await pool.query(
      'INSERT INTO users (username, password_hash, salt, role) VALUES ($1, $2, $3, $4)',
      [username, hash, salt, role]
    );

    res.json({ message: 'User created successfully' });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get All System Users
router.get('/auth/system/user/list-all', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, username, role, status, first_login, created_at FROM users');
    res.json(result.rows);
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update System User Status
router.post('/auth/system/user/:username/:status', async (req, res) => {
  const { username, status } = req.params;

  try {
    await pool.query('UPDATE users SET status = $1 WHERE username = $2', [status, username]);
    res.json({ message: 'User status updated successfully' });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete System User
router.post('/auth/system/user/delete/:username', async (req, res) => {
  const { username } = req.params;

  try {
    await pool.query('DELETE FROM users WHERE username = $1', [username]);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// System User Session logs (Mock empty array)
router.get('/auth/system/user/:username/session/:date', (req, res) => {
  res.json([]);
});

module.exports = router;
