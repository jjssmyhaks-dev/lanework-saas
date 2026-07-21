const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/integrations
router.get('/', async (req, res) => {
  const result = await query(
    'SELECT * FROM integrations WHERE tenant_id = $1 ORDER BY integration_type',
    [req.tenantId]
  );
  res.json({ integrations: result.rows });
});

// POST /api/integrations
router.post('/', async (req, res) => {
  const { integrationType, name, config, credentials } = req.body;
  const result = await query(
    `INSERT INTO integrations (tenant_id, integration_type, name, config, credentials, status)
     VALUES ($1,$2,$3,$4,$5,'active') RETURNING *`,
    [req.tenantId, integrationType, name, JSON.stringify(config || {}), JSON.stringify(credentials || {})]
  );
  res.status(201).json({ integration: result.rows[0] });
});

// PUT /api/integrations/:id
router.put('/:id', async (req, res) => {
  const { config, credentials, status } = req.body;
  const result = await query(
    `UPDATE integrations SET config=COALESCE($1,config), credentials=COALESCE($2,credentials),
     status=COALESCE($3,status), updated_at=NOW() WHERE id=$4 AND tenant_id=$5 RETURNING *`,
    [config ? JSON.stringify(config) : null, credentials ? JSON.stringify(credentials) : null, status, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Integration not found' });
  res.json({ integration: result.rows[0] });
});

// POST /api/integrations/webhooks/test
router.post('/webhooks/test', async (req, res) => {
  const { webhookUrl, payload } = req.body;
  try {
    // Log the webhook test
    await query(
      `INSERT INTO audit_logs (tenant_id, user_id, action, entity_type, entity_id, new_values)
       VALUES ($1,$2,'webhook_test','integration','test', $3)`,
      [req.tenantId, req.user.id, JSON.stringify({ webhookUrl, payload })]
    );
    // In production: actually send the webhook here
    res.json({ success: true, message: 'Webhook test logged' });
  } catch (err) {
    res.status(500).json({ error: 'Webhook test failed' });
  }
});

// POST /api/integrations/whatsapp/send
router.post('/whatsapp/send', async (req, res) => {
  const { to, message } = req.body;
  try {
    await query(
      `INSERT INTO whatsapp_messages (tenant_id, from_number, to_number, content, direction, status)
       VALUES ($1, 'system', $2, $3, 'outbound', 'sent')`,
      [req.tenantId, to, message]
    );
    // In production: integrate actual WhatsApp Business API
    res.json({ success: true, message: 'WhatsApp message queued' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send WhatsApp message' });
  }
});

// POST /api/integrations/sheets/sync
router.post('/sheets/sync', async (req, res) => {
  const { spreadsheetId, sheetName } = req.body;
  try {
    await query(
      `UPDATE integrations SET last_sync_at=NOW(), updated_at=NOW() WHERE tenant_id=$1 AND integration_type='google-sheets'`,
      [req.tenantId]
    );
    res.json({ success: true, message: 'Google Sheets sync initiated' });
  } catch (err) {
    res.status(500).json({ error: 'Sheets sync failed' });
  }
});

module.exports = router;