const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/customers
router.get('/', async (req, res) => {
  const { search, limit = 50, offset = 0 } = req.query;
  let sql = 'SELECT * FROM customers WHERE tenant_id = $1';
  const params = [req.tenantId];
  let p = 2;
  if (search) { sql += ` AND (name ILIKE $${p} OR email ILIKE $${p} OR phone ILIKE $${p})`; params.push(`%${search}%`); p++; }
  const count = await query(sql.replace('SELECT *', 'SELECT COUNT(*)'), params);
  sql += ` ORDER BY name LIMIT $${p++} OFFSET $${p++}`; params.push(limit, offset);
  const result = await query(sql, params);
  res.json({ customers: result.rows, total: parseInt(count.rows[0].count) });
});

// GET /api/customers/:id
router.get('/:id', async (req, res) => {
  const result = await query('SELECT * FROM customers WHERE id=$1 AND tenant_id=$2', [req.params.id, req.tenantId]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
  const orders = await query('SELECT * FROM orders WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 20', [req.params.id]);
  res.json({ customer: result.rows[0], orders: orders.rows });
});

// POST /api/customers
router.post('/', async (req, res) => {
  const { name, email, phone, whatsappPhone, address, accountNumber, tags } = req.body;
  const result = await query(
    `INSERT INTO customers (tenant_id, name, email, phone, whatsapp_phone, address, account_number, tags)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.tenantId, name, email, phone, whatsappPhone, address ? JSON.stringify(address) : null, accountNumber, tags || []]
  );
  res.status(201).json({ customer: result.rows[0] });
});

// PUT /api/customers/:id
router.put('/:id', async (req, res) => {
  const { name, email, phone, whatsappPhone, address, status, tags } = req.body;
  const result = await query(
    `UPDATE customers SET name=COALESCE($1,name), email=COALESCE($2,email), phone=COALESCE($3,phone),
     whatsapp_phone=COALESCE($4,whatsapp_phone), address=COALESCE($5,address), status=COALESCE($6,status),
     tags=COALESCE($7,tags), updated_at=NOW() WHERE id=$8 AND tenant_id=$9 RETURNING *`,
    [name, email, phone, whatsappPhone, address ? JSON.stringify(address) : null, status, tags, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
  res.json({ customer: result.rows[0] });
});

module.exports = router;