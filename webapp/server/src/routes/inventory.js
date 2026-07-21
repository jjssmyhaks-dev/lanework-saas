const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/inventory
router.get('/', async (req, res) => {
  try {
    const { category, lowStock, warehouseId, search, limit = 50, offset = 0 } = req.query;
    let sql = `SELECT i.*, w.name AS warehouse_name FROM inventory_items i LEFT JOIN warehouses w ON i.warehouse_id = w.id WHERE i.tenant_id = $1`;
    const params = [req.tenantId];
    let p = 2;

    if (category) { sql += ` AND i.category = $${p++}`; params.push(category); }
    if (lowStock === 'true') { sql += ` AND i.low_stock_alert = true`; }
    if (warehouseId) { sql += ` AND i.warehouse_id = $${p++}`; params.push(warehouseId); }
    if (search) { sql += ` AND (i.sku ILIKE $${p} OR i.name ILIKE $${p})`; params.push(`%${search}%`); p++; }

    const countResult = await query(sql.replace(/SELECT i\.\*.*?FROM/, 'SELECT COUNT(*) FROM'), params);
    sql += ` ORDER BY i.updated_at DESC LIMIT $${p++} OFFSET $${p++}`;
    params.push(limit, offset);

    const result = await query(sql, params);
    res.json({ items: result.rows, total: parseInt(countResult.rows[0].count) });
  } catch (err) {
    console.error('Inventory error:', err);
    res.status(500).json({ error: 'Failed to get inventory' });
  }
});

// GET /api/inventory/:id
router.get('/:id', async (req, res) => {
  try {
    const result = await query(
      `SELECT i.*, w.name AS warehouse_name FROM inventory_items i LEFT JOIN warehouses w ON i.warehouse_id = w.id WHERE i.id = $1 AND i.tenant_id = $2`,
      [req.params.id, req.tenantId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Item not found' });

    const movements = await query(
      `SELECT im.*, u.name AS user_name FROM inventory_movements im LEFT JOIN users u ON im.user_id = u.id WHERE im.inventory_item_id = $1 ORDER BY im.created_at DESC LIMIT 50`,
      [req.params.id]
    );

    res.json({ item: result.rows[0], movements: movements.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get item' });
  }
});

// POST /api/inventory
router.post('/', async (req, res) => {
  try {
    const { sku, name, description, category, warehouseId, location, quantityOnHand, reorderPoint, reorderQuantity, unitCost, unitOfMeasure, expiryDate, batchNumber, supplierId } = req.body;
    const qty = quantityOnHand || 0;
    const result = await query(
      `INSERT INTO inventory_items (tenant_id, warehouse_id, sku, name, description, category, location, quantity_on_hand, quantity_available, reorder_point, reorder_quantity, unit_cost, unit_of_measure, expiry_date, batch_number, supplier_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [req.tenantId, warehouseId, sku, name, description, category, location, qty, reorderPoint || 0, reorderQuantity || 0, unitCost || 0, unitOfMeasure || 'pcs', expiryDate, batchNumber, supplierId]
    );
    res.status(201).json({ item: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'SKU already exists in this warehouse' });
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// PUT /api/inventory/:id
router.put('/:id', async (req, res) => {
  try {
    const { name, description, category, location, reorderPoint, reorderQuantity, unitCost, unitOfMeasure, status } = req.body;
    const result = await query(
      `UPDATE inventory_items SET name=COALESCE($1,name), description=COALESCE($2,description), category=COALESCE($3,category),
       location=COALESCE($4,location), reorder_point=COALESCE($5,reorder_point), reorder_quantity=COALESCE($6,reorder_quantity),
       unit_cost=COALESCE($7,unit_cost), unit_of_measure=COALESCE($8,unit_of_measure), status=COALESCE($9,status),
       updated_at=NOW() WHERE id=$10 AND tenant_id=$11 RETURNING *`,
      [name, description, category, location, reorderPoint, reorderQuantity, unitCost, unitOfMeasure, status, req.params.id, req.tenantId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Item not found' });
    res.json({ item: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// POST /api/inventory/:id/adjust
router.post('/:id/adjust', async (req, res) => {
  try {
    const { quantity, adjustmentType, reference, notes } = req.body;
    const item = await query(
      'SELECT id, quantity_on_hand, quantity_reserved FROM inventory_items WHERE id=$1 AND tenant_id=$2',
      [req.params.id, req.tenantId]
    );
    if (item.rows.length === 0) return res.status(404).json({ error: 'Item not found' });

    const newQty = item.rows[0].quantity_on_hand + quantity;
    const newAvailable = newQty - item.rows[0].quantity_reserved;
    const lowStock = newQty <= (await query('SELECT reorder_point FROM inventory_items WHERE id=$1', [req.params.id])).rows[0].reorder_point;

    await query(
      `UPDATE inventory_items SET quantity_on_hand=$1, quantity_available=$2, low_stock_alert=$3, last_updated=NOW(), updated_at=NOW() WHERE id=$4`,
      [newQty, newAvailable, lowStock, req.params.id]
    );
    await query(
      `INSERT INTO inventory_movements (inventory_item_id, tenant_id, adjustment_type, quantity, reference, user_id, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [req.params.id, req.tenantId, adjustmentType || 'manual', quantity, reference, req.user?.id, notes]
    );

    const updated = await query('SELECT * FROM inventory_items WHERE id=$1', [req.params.id]);
    res.json({ item: updated.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to adjust inventory' });
  }
});

// GET /api/inventory/categories/list
router.get('/categories/list', async (req, res) => {
  try {
    const result = await query(
      `SELECT DISTINCT category FROM inventory_items WHERE tenant_id=$1 AND category IS NOT NULL ORDER BY category`,
      [req.tenantId]
    );
    res.json({ categories: result.rows.map(r => r.category) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

module.exports = router;