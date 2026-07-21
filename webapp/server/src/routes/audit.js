const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/audit/logs
router.get('/logs', async (req, res) => {
  const { entityType, entityId, limit = 50, offset = 0 } = req.query;
  let sql = `SELECT al.*, u.name AS user_name FROM audit_logs al LEFT JOIN users u ON al.user_id = u.id WHERE al.tenant_id = $1`;
  const params = [req.tenantId];
  let p = 2;
  if (entityType) { sql += ` AND al.entity_type = $${p++}`; params.push(entityType); }
  if (entityId) { sql += ` AND al.entity_id = $${p++}`; params.push(entityId); }
  sql += ` ORDER BY al.created_at DESC LIMIT $${p++} OFFSET $${p++}`; params.push(limit, offset);
  const result = await query(sql, params);
  res.json({ logs: result.rows });
});

module.exports = router;