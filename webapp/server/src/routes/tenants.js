const express = require('express');
const { query } = require('../services/db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/tenants/me
router.get('/me', async (req, res) => {
  try {
    const result = await query(
      'SELECT id, name, slug, company_name, plan, status, settings, created_at FROM tenants WHERE id = $1',
      [req.tenantId]
    );
    res.json({ tenant: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get tenant' });
  }
});

// PUT /api/tenants/me
router.put('/me', requireRole('admin'), async (req, res) => {
  try {
    const { companyName, settings } = req.body;
    const result = await query(
      `UPDATE tenants SET company_name = COALESCE($1, company_name), 
       settings = COALESCE($2, settings), updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [companyName, settings ? JSON.stringify(settings) : null, req.tenantId]
    );
    res.json({ tenant: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update tenant' });
  }
});

// GET /api/tenants/users
router.get('/users', requireRole('admin'), async (req, res) => {
  try {
    const result = await query(
      `SELECT id, email, name, role, status, last_login, created_at FROM users WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [req.tenantId]
    );
    res.json({ users: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// POST /api/tenants/users/invite
router.post('/users/invite', requireRole('admin'), async (req, res) => {
  try {
    const { email, name, role } = req.body;
    const bcrypt = require('bcryptjs');
    const tempPassword = Math.random().toString(36).slice(-10);
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    const result = await query(
      `INSERT INTO users (tenant_id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, email, name, role`,
      [req.tenantId, email, passwordHash, name, role || 'user']
    );
    res.status(201).json({ user: result.rows[0], tempPassword });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'User already exists in this tenant' });
    }
    res.status(500).json({ error: 'Failed to invite user' });
  }
});

module.exports = router;