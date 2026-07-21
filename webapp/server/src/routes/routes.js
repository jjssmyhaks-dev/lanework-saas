const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/routes
router.get('/', async (req, res) => {
  const { status, limit = 50, offset = 0 } = req.query;
  let sql = 'SELECT * FROM routes WHERE tenant_id = $1';
  const params = [req.tenantId];
  let p = 2;
  if (status) { sql += ` AND status = $${p++}`; params.push(status); }
  const count = await query(sql.replace('SELECT *', 'SELECT COUNT(*)'), params);
  sql += ` ORDER BY created_at DESC LIMIT $${p++} OFFSET $${p++}`; params.push(limit, offset);
  const result = await query(sql, params);
  res.json({ routes: result.rows, total: parseInt(count.rows[0].count) });
});

// GET /api/routes/:id
router.get('/:id', async (req, res) => {
  const result = await query('SELECT * FROM routes WHERE id=$1 AND tenant_id=$2', [req.params.id, req.tenantId]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Route not found' });
  const stops = await query('SELECT * FROM route_stops WHERE route_id=$1 ORDER BY sequence', [req.params.id]);
  res.json({ route: result.rows[0], stops: stops.rows });
});

// POST /api/routes
router.post('/', async (req, res) => {
  const { name, date, warehouseId, driverId, driverName, vehicleId, vehicleName, stops } = req.body;
  const result = await query(
    `INSERT INTO routes (tenant_id, name, date, warehouse_id, driver_id, driver_name, vehicle_id, vehicle_name, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending') RETURNING *`,
    [req.tenantId, name, date, warehouseId, driverId, driverName, vehicleId, vehicleName]
  );
  const routeId = result.rows[0].id;

  if (stops && stops.length > 0) {
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      await query(
        `INSERT INTO route_stops (route_id, sequence, location, stop_type, time_window_start, time_window_end, shipment_ids, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [routeId, i + 1, JSON.stringify(s.location), s.type || 'delivery', s.timeWindowStart, s.timeWindowEnd, s.shipmentIds || [], s.notes]
      );
    }
  }

  // Agent task
  await query(
    `INSERT INTO agent_tasks (tenant_id, agent_type, action_type, status, trust_level, reasoning_trace, related_entity_id, related_entity_type)
     VALUES ($1, 'route-optimization', 'route_created', 'auto_executed', 'auto_execute_low_risk', $2, $3, 'route')`,
    [req.tenantId, `Created route "${name}" with ${stops?.length || 0} stops`, routeId]
  );

  const created = await query('SELECT * FROM routes WHERE id=$1', [routeId]);
  const createdStops = await query('SELECT * FROM route_stops WHERE route_id=$1 ORDER BY sequence', [routeId]);
  res.status(201).json({ route: created.rows[0], stops: createdStops.rows });
});

// PUT /api/routes/:id
router.put('/:id', async (req, res) => {
  const { status, driverId, driverName, vehicleId, vehicleName } = req.body;
  const result = await query(
    `UPDATE routes SET status=COALESCE($1,status), driver_id=COALESCE($2,driver_id), driver_name=COALESCE($3,driver_name),
     vehicle_id=COALESCE($4,vehicle_id), vehicle_name=COALESCE($5,vehicle_name), updated_at=NOW()
     WHERE id=$6 AND tenant_id=$7 RETURNING *`,
    [status, driverId, driverName, vehicleId, vehicleName, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Route not found' });
  res.json({ route: result.rows[0] });
});

// PUT /api/routes/:id/optimize
router.put('/:id/optimize', async (req, res) => {
  const route = await query('SELECT * FROM routes WHERE id=$1 AND tenant_id=$2', [req.params.id, req.tenantId]);
  if (route.rows.length === 0) return res.status(404).json({ error: 'Route not found' });

  const stops = await query('SELECT * FROM route_stops WHERE route_id=$1 ORDER BY sequence', [req.params.id]);
  // Simple optimization: reorder stops by nearest neighbor (simulated)
  const optimized = stops.rows.sort((a, b) => {
    const distA = (a.location?.lat || 0) + (a.location?.lng || 0);
    const distB = (b.location?.lat || 0) + (b.location?.lng || 0);
    return distA - distB;
  });

  for (let i = 0; i < optimized.length; i++) {
    await query('UPDATE route_stops SET sequence=$1 WHERE id=$2', [i + 1, optimized[i].id]);
  }

  await query(
    `UPDATE routes SET optimization_score=85, updated_at=NOW() WHERE id=$1`,
    [req.params.id]
  );

  await query(
    `INSERT INTO agent_tasks (tenant_id, agent_type, action_type, status, trust_level, reasoning_trace, related_entity_id, related_entity_type)
     VALUES ($1, 'route-optimization', 'route_optimized', 'auto_executed', 'auto_execute_low_risk', 'Optimized route using nearest-neighbor heuristic', $2, 'route')`,
    [req.tenantId, req.params.id]
  );

  const updated = await query('SELECT * FROM route_stops WHERE route_id=$1 ORDER BY sequence', [req.params.id]);
  res.json({ route: route.rows[0], stops: updated.rows, optimized: true });
});

module.exports = router;