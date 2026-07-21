const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/orders
router.get('/', async (req, res) => {
  const { status, customerId, search, limit = 50, offset = 0 } = req.query;
  let sql = `SELECT o.*, c.name AS customer_name FROM orders o LEFT JOIN customers c ON o.customer_id = c.id WHERE o.tenant_id = $1`;
  const params = [req.tenantId];
  let p = 2;
  if (status) { sql += ` AND o.status = $${p++}`; params.push(status); }
  if (customerId) { sql += ` AND o.customer_id = $${p++}`; params.push(customerId); }
  if (search) { sql += ` AND o.order_number ILIKE $${p}`; params.push(`%${search}%`); p++; }
  const count = await query(sql.replace(/SELECT o\.\*.*?FROM/, 'SELECT COUNT(*) FROM'), params);
  sql += ` ORDER BY o.created_at DESC LIMIT $${p++} OFFSET $${p++}`; params.push(limit, offset);
  const result = await query(sql, params);
  res.json({ orders: result.rows, total: parseInt(count.rows[0].count) });
});

// GET /api/orders/:id
router.get('/:id', async (req, res) => {
  const result = await query(
    `SELECT o.*, c.name AS customer_name, c.email AS customer_email FROM orders o LEFT JOIN customers c ON o.customer_id = c.id WHERE o.id=$1 AND o.tenant_id=$2`,
    [req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: result.rows[0] });
});

// POST /api/orders
router.post('/', async (req, res) => {
  const { customerId, orderNumber, status, items, totalAmount, shippingAddress, billingAddress, notes } = req.body;
  const result = await query(
    `INSERT INTO orders (tenant_id, customer_id, order_number, status, items, total_amount, shipping_address, billing_address, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [req.tenantId, customerId, orderNumber, status || 'pending', JSON.stringify(items || []), totalAmount,
     shippingAddress ? JSON.stringify(shippingAddress) : null, billingAddress ? JSON.stringify(billingAddress) : null, notes]
  );
  res.status(201).json({ order: result.rows[0] });
});

// PUT /api/orders/:id
router.put('/:id', async (req, res) => {
  const { status, items, totalAmount, notes } = req.body;
  const result = await query(
    `UPDATE orders SET status=COALESCE($1,status), items=COALESCE($2,items), total_amount=COALESCE($3,total_amount),
     notes=COALESCE($4,notes), updated_at=NOW() WHERE id=$5 AND tenant_id=$6 RETURNING *`,
    [status, items ? JSON.stringify(items) : null, totalAmount, notes, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: result.rows[0] });
});

module.exports = router;