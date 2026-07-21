const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/agents/tasks - Agent task audit trail
router.get('/tasks', async (req, res) => {
  const { agentType, status, limit = 50, offset = 0 } = req.query;
  let sql = 'SELECT * FROM agent_tasks WHERE tenant_id = $1';
  const params = [req.tenantId];
  let p = 2;
  if (agentType) { sql += ` AND agent_type = $${p++}`; params.push(agentType); }
  if (status) { sql += ` AND status = $${p++}`; params.push(status); }
  sql += ` ORDER BY created_at DESC LIMIT $${p++} OFFSET $${p++}`; params.push(limit, offset);
  const result = await query(sql, params);
  res.json({ tasks: result.rows });
});

// GET /api/agents/stats
router.get('/stats', async (req, res) => {
  try {
    const result = await query(
      `SELECT agent_type, status, COUNT(*) as count FROM agent_tasks WHERE tenant_id = $1 GROUP BY agent_type, status ORDER BY agent_type`,
      [req.tenantId]
    );
    const stats = {};
    result.rows.forEach(row => {
      if (!stats[row.agent_type]) stats[row.agent_type] = {};
      stats[row.agent_type][row.status] = parseInt(row.count);
    });
    res.json({ stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get agent stats' });
  }
});

// GET /api/agents/approvals
router.get('/approvals', async (req, res) => {
  const result = await query(
    `SELECT ar.*, at.action_type, at.agent_type AS task_agent_type FROM approval_requests ar
     LEFT JOIN agent_tasks at ON ar.agent_task_id = at.id
     WHERE ar.tenant_id = $1 AND ar.status = 'pending'
     ORDER BY ar.created_at DESC`,
    [req.tenantId]
  );
  res.json({ approvals: result.rows });
});

// POST /api/agents/approvals/:id/approve
router.post('/approvals/:id/approve', async (req, res) => {
  const approval = await query('SELECT * FROM approval_requests WHERE id=$1 AND tenant_id=$2', [req.params.id, req.tenantId]);
  if (approval.rows.length === 0) return res.status(404).json({ error: 'Approval not found' });

  await query(
    `UPDATE approval_requests SET status='approved', approved_by=$1, updated_at=NOW() WHERE id=$2`,
    [req.user.id, req.params.id]
  );
  await query(
    `UPDATE agent_tasks SET status='approved', updated_at=NOW() WHERE id=$1`,
    [approval.rows[0].agent_task_id]
  );
  res.json({ success: true });
});

// POST /api/agents/approvals/:id/reject
router.post('/approvals/:id/reject', async (req, res) => {
  const approval = await query('SELECT * FROM approval_requests WHERE id=$1 AND tenant_id=$2', [req.params.id, req.tenantId]);
  if (approval.rows.length === 0) return res.status(404).json({ error: 'Approval not found' });

  await query(
    `UPDATE approval_requests SET status='rejected', rejected_by=$1, rejection_reason=$2, updated_at=NOW() WHERE id=$3`,
    [req.user.id, req.body.reason || '', req.params.id]
  );
  await query(
    `UPDATE agent_tasks SET status='rejected', updated_at=NOW() WHERE id=$1`,
    [approval.rows[0].agent_task_id]
  );
  res.json({ success: true });
});

module.exports = router;