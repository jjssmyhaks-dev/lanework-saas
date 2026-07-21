const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/shipments
router.get('/', async (req, res) => {
  try {
    const { status, search, limit = 50, offset = 0 } = req.query;
    let sql = 'SELECT * FROM shipments WHERE tenant_id = $1';
    const params = [req.tenantId];
    let paramIdx = 2;

    if (status) {
      sql += ` AND status = $${paramIdx++}`;
      params.push(status);
    }
    if (search) {
      sql += ` AND (tracking_number ILIKE $${paramIdx} OR order_number ILIKE $${paramIdx} OR customer_name ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
    }

    const countResult = await query(sql.replace('SELECT *', 'SELECT COUNT(*)'), params);
    sql += ` ORDER BY created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;
    params.push(limit, offset);

    const result = await query(sql, params);
    res.json({ shipments: result.rows, total: parseInt(countResult.rows[0].count) });
  } catch (err) {
    console.error('Shipments error:', err);
    res.status(500).json({ error: 'Failed to get shipments' });
  }
});

// GET /api/shipments/:id
router.get('/:id', async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM shipments WHERE id = $1 AND tenant_id = $2',
      [req.params.id, req.tenantId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Shipment not found' });

    const events = await query(
      'SELECT * FROM shipment_events WHERE shipment_id = $1 ORDER BY timestamp DESC',
      [req.params.id]
    );

    res.json({ shipment: result.rows[0], events: events.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get shipment' });
  }
});

// POST /api/shipments
router.post('/', async (req, res) => {
  try {
    const { trackingNumber, orderNumber, carrier, carrierService, status, origin, destination,
            customerName, customerPhone, customerEmail, estimatedDelivery, weightKg, packageCount,
            declaredValue, notes } = req.body;

    const result = await query(
      `INSERT INTO shipments (tenant_id, tracking_number, order_number, carrier, carrier_service, 
        status, origin, destination, customer_name, customer_phone, customer_email, 
        estimated_delivery, weight_kg, package_count, declared_value, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [req.tenantId, trackingNumber, orderNumber, carrier, carrierService, status || 'pending',
       origin ? JSON.stringify(origin) : null, destination ? JSON.stringify(destination) : null,
       customerName, customerPhone, customerEmail, estimatedDelivery, weightKg, packageCount || 1,
       declaredValue, notes]
    );

    // Add first event
    await query(
      `INSERT INTO shipment_events (shipment_id, event_type, description, location)
       VALUES ($1, 'created', 'Shipment created', $2)`,
      [result.rows[0].id, origin ? JSON.stringify(origin) : null]
    );

    // Log agent task
    await query(
      `INSERT INTO agent_tasks (tenant_id, agent_type, action_type, status, trust_level, 
        reasoning_trace, related_entity_id, related_entity_type)
       VALUES ($1, 'shipment-tracking', 'shipment_created', 'auto_executed', 'auto_execute_low_risk',
        $2, $3, 'shipment')`,
      [req.tenantId, `Created shipment ${trackingNumber || result.rows[0].id}`, result.rows[0].id]
    );

    res.status(201).json({ shipment: result.rows[0] });
  } catch (err) {
    console.error('Create shipment error:', err);
    res.status(500).json({ error: 'Failed to create shipment' });
  }
});

// PUT /api/shipments/:id
router.put('/:id', async (req, res) => {
  try {
    const { status, estimatedDelivery, currentLocation, notes, carrier, carrierService } = req.body;
    const result = await query(
      `UPDATE shipments SET 
        status = COALESCE($1, status),
        estimated_delivery = COALESCE($2, estimated_delivery),
        current_location = COALESCE($3, current_location),
        notes = COALESCE($4, notes),
        carrier = COALESCE($5, carrier),
        carrier_service = COALESCE($6, carrier_service),
        updated_at = NOW()
       WHERE id = $7 AND tenant_id = $8 RETURNING *`,
      [status, estimatedDelivery, currentLocation ? JSON.stringify(currentLocation) : null,
       notes, carrier, carrierService, req.params.id, req.tenantId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Shipment not found' });

    // Add status change event
    if (status) {
      await query(
        `INSERT INTO shipment_events (shipment_id, event_type, description, location)
         VALUES ($1, 'status_changed', $2, $3)`,
        [req.params.id, `Status changed to ${status}`, currentLocation ? JSON.stringify(currentLocation) : null]
      );
    }

    res.json({ shipment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update shipment' });
  }
});

// DELETE /api/shipments/:id
router.delete('/:id', async (req, res) => {
  try {
    await query('DELETE FROM shipment_events WHERE shipment_id = $1', [req.params.id]);
    const result = await query(
      'DELETE FROM shipments WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [req.params.id, req.tenantId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Shipment not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete shipment' });
  }
});

// POST /api/shipments/:id/events
router.post('/:id/events', async (req, res) => {
  try {
    const { eventType, description, location } = req.body;
    const result = await query(
      `INSERT INTO shipment_events (shipment_id, event_type, description, location)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.params.id, eventType, description, location ? JSON.stringify(location) : null]
    );
    res.status(201).json({ event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add event' });
  }
});

module.exports = router;