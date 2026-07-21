const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/fleet/drivers
router.get('/drivers', async (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM drivers WHERE tenant_id = $1';
  const params = [req.tenantId];
  if (status) { sql += ' AND status = $2'; params.push(status); }
  sql += ' ORDER BY name';
  const result = await query(sql, params);
  res.json({ drivers: result.rows });
});

// POST /api/fleet/drivers
router.post('/drivers', async (req, res) => {
  const { name, licenseNumber, licenseState, licenseExpiry, phone, email, skills } = req.body;
  const result = await query(
    `INSERT INTO drivers (tenant_id, name, license_number, license_state, license_expiry, phone, email, skills)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.tenantId, name, licenseNumber, licenseState, licenseExpiry, phone, email, skills || []]
  );
  res.status(201).json({ driver: result.rows[0] });
});

// PUT /api/fleet/drivers/:id
router.put('/drivers/:id', async (req, res) => {
  const { name, licenseNumber, licenseState, licenseExpiry, phone, email, status, skills } = req.body;
  const result = await query(
    `UPDATE drivers SET name=COALESCE($1,name), license_number=COALESCE($2,license_number), license_state=COALESCE($3,license_state),
     license_expiry=COALESCE($4,license_expiry), phone=COALESCE($5,phone), email=COALESCE($6,email),
     status=COALESCE($7,status), skills=COALESCE($8,skills), updated_at=NOW()
     WHERE id=$9 AND tenant_id=$10 RETURNING *`,
    [name, licenseNumber, licenseState, licenseExpiry, phone, email, status, skills, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Driver not found' });
  res.json({ driver: result.rows[0] });
});

// GET /api/fleet/vehicles
router.get('/vehicles', async (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM vehicles WHERE tenant_id = $1';
  const params = [req.tenantId];
  if (status) { sql += ' AND status = $2'; params.push(status); }
  sql += ' ORDER BY name';
  const result = await query(sql, params);
  res.json({ vehicles: result.rows });
});

// POST /api/fleet/vehicles
router.post('/vehicles', async (req, res) => {
  const { name, vin, licensePlate, vehicleType, capacityWeightKg, capacityCubicFeet, fuelType, odometer } = req.body;
  const result = await query(
    `INSERT INTO vehicles (tenant_id, name, vin, license_plate, vehicle_type, capacity_weight_kg, capacity_cubic_feet, fuel_type, odometer)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [req.tenantId, name, vin, licensePlate, vehicleType, capacityWeightKg, capacityCubicFeet, fuelType, odometer || 0]
  );
  res.status(201).json({ vehicle: result.rows[0] });
});

// PUT /api/fleet/vehicles/:id
router.put('/vehicles/:id', async (req, res) => {
  const { name, licensePlate, vehicleType, status, fuelType, odometer, capacityWeightKg } = req.body;
  const result = await query(
    `UPDATE vehicles SET name=COALESCE($1,name), license_plate=COALESCE($2,license_plate), vehicle_type=COALESCE($3,vehicle_type),
     status=COALESCE($4,status), fuel_type=COALESCE($5,fuel_type), odometer=COALESCE($6,odometer),
     capacity_weight_kg=COALESCE($7,capacity_weight_kg), updated_at=NOW()
     WHERE id=$8 AND tenant_id=$9 RETURNING *`,
    [name, licensePlate, vehicleType, status, fuelType, odometer, capacityWeightKg, req.params.id, req.tenantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Vehicle not found' });
  res.json({ vehicle: result.rows[0] });
});

module.exports = router;