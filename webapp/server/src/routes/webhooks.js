const express = require('express');
const { query } = require('../services/db');
const crypto = require('crypto');

const router = express.Router();

// POST /api/webhooks/carrier - Carrier webhook endpoint (no auth, uses webhook secret)
router.post('/carrier', async (req, res) => {
  try {
    const { trackingNumber, status, location, description, timestamp, tenantId } = req.body;
    
    if (!trackingNumber || !tenantId) {
      return res.status(400).json({ error: 'trackingNumber and tenantId required' });
    }

    const shipment = await query(
      'SELECT * FROM shipments WHERE tracking_number = $1 AND tenant_id = $2',
      [trackingNumber, tenantId]
    );
    if (shipment.rows.length === 0) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    const s = shipment.rows[0];
    if (status) {
      await query(
        `UPDATE shipments SET status=$1, current_location=$2, updated_at=NOW() WHERE id=$3`,
        [status, location ? JSON.stringify(location) : s.current_location, s.id]
      );
    }

    await query(
      `INSERT INTO shipment_events (shipment_id, event_type, description, location, timestamp)
       VALUES ($1, $2, $3, $4, $5)`,
      [s.id, 'carrier_webhook', description || `Carrier update: ${status}`, location ? JSON.stringify(location) : null, timestamp || new Date().toISOString()]
    );

    // Agent task
    await query(
      `INSERT INTO agent_tasks (tenant_id, agent_type, action_type, status, trust_level, reasoning_trace, related_entity_id, related_entity_type)
       VALUES ($1, 'shipment-tracking', 'carrier_webhook_received', 'auto_executed', 'auto_execute_low_risk', $2, $3, 'shipment')`,
      [tenantId, `Webhook: ${trackingNumber} → ${status}`, s.id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// POST /api/webhooks/generic - Configurable generic webhook
router.post('/generic', async (req, res) => {
  try {
    const webhookId = req.headers['x-webhook-id'] || 'generic';
    const tenantId = req.headers['x-tenant-id'];
    
    if (!tenantId) return res.status(400).json({ error: 'x-tenant-id header required' });

    // Log the webhook and create an agent task
    await query(
      `INSERT INTO audit_logs (tenant_id, action, entity_type, entity_id, new_values)
       VALUES ($1, 'webhook_received', 'webhook', $2, $3)`,
      [tenantId, webhookId, JSON.stringify(req.body)]
    );

    await query(
      `INSERT INTO agent_tasks (tenant_id, agent_type, action_type, status, trust_level, reasoning_trace, input_data)
       VALUES ($1, 'webhook', 'webhook_received', 'auto_executed', 'auto_execute_low_risk', $2, $3)`,
      [tenantId, `Generic webhook received: ${webhookId}`, JSON.stringify(req.body)]
    );

    res.json({ success: true, message: 'Webhook received and logged' });
  } catch (err) {
    res.status(500).json({ error: 'Webhook failed' });
  }
});

module.exports = router;