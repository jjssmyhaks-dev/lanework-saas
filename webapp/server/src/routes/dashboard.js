const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const [shipments, inventory, routes, drivers, vehicles, agentTasks] = await Promise.all([
      query(`SELECT status, COUNT(*) FROM shipments WHERE tenant_id=$1 GROUP BY status`, [req.tenantId]),
      query(`SELECT COUNT(*) FILTER(WHERE low_stock_alert=true) AS low_stock, COUNT(*) AS total FROM inventory_items WHERE tenant_id=$1`, [req.tenantId]),
      query(`SELECT status, COUNT(*) FROM routes WHERE tenant_id=$1 GROUP BY status`, [req.tenantId]),
      query(`SELECT COUNT(*) FILTER(WHERE status='active') AS active, COUNT(*) AS total FROM drivers WHERE tenant_id=$1`, [req.tenantId]),
      query(`SELECT COUNT(*) FILTER(WHERE status='active') AS active, COUNT(*) AS total FROM vehicles WHERE tenant_id=$1`, [req.tenantId]),
      query(`SELECT status, COUNT(*) FROM agent_tasks WHERE tenant_id=$1 AND created_at > NOW() - INTERVAL '7 days' GROUP BY status`, [req.tenantId]),
    ]);

    const stats = {
      shipments: { byStatus: {} },
      inventory: { lowStock: parseInt(inventory.rows[0].low_stock), total: parseInt(inventory.rows[0].total) },
      routes: { byStatus: {} },
      drivers: { active: parseInt(drivers.rows[0].active), total: parseInt(drivers.rows[0].total) },
      vehicles: { active: parseInt(vehicles.rows[0].active), total: parseInt(vehicles.rows[0].total) },
      agentTasks: { byStatus: {} }
    };
    shipments.rows.forEach(r => { stats.shipments.byStatus[r.status] = parseInt(r.count); });
    routes.rows.forEach(r => { stats.routes.byStatus[r.status] = parseInt(r.count); });
    agentTasks.rows.forEach(r => { stats.agentTasks.byStatus[r.status] = parseInt(r.count); });

    res.json({ stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// GET /api/dashboard/recent-activity
router.get('/recent-activity', async (req, res) => {
  const result = await query(
    `SELECT * FROM agent_tasks WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [req.tenantId]
  );
  res.json({ activities: result.rows });
});

// GET /api/dashboard/pending-approvals-count
router.get('/pending-approvals-count', async (req, res) => {
  const result = await query(
    `SELECT COUNT(*) FROM approval_requests WHERE tenant_id=$1 AND status='pending'`,
    [req.tenantId]
  );
  res.json({ count: parseInt(result.rows[0].count) });
});

module.exports = router;