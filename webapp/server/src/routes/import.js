const express = require('express');
const multer = require('multer');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');
const path = require('path');

const router = express.Router();
router.use(authenticate);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.csv', '.xlsx', '.xls'];
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`Unsupported file type: ${ext}. Use CSV or Excel.`));
  }
});

// POST /api/import/shipments - Import shipments from CSV/Excel
router.post('/shipments', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    let rows = [];
    const ext = path.extname(req.file.originalname).toLowerCase();
    
    if (ext === '.csv') {
      const { parse } = require('csv-parse/sync');
      rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    } else {
      const XLSX = require('xlsx');
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet);
    }

    let imported = 0, errors = [];
    for (const row of rows) {
      try {
        const trackingNumber = row['Tracking Number'] || row['tracking_number'] || row['TrackingNumber'] || '';
        const carrier = row['Carrier'] || row['carrier'] || '';
        const customerName = row['Customer Name'] || row['customer_name'] || row['CustomerName'] || '';
        const status = row['Status'] || row['status'] || 'pending';
        const origin = row['Origin'] || row['origin'] || '{}';
        const destination = row['Destination'] || row['destination'] || '{}';

        await query(
          `INSERT INTO shipments (tenant_id, tracking_number, carrier, customer_name, status, origin, destination, 
            order_number, carrier_service, customer_phone, customer_email, estimated_delivery, 
            weight_kg, package_count, declared_value, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [req.tenantId, trackingNumber, carrier, customerName, status,
           safeJSON(origin), safeJSON(destination),
           row['Order Number'] || row['order_number'] || null,
           row['Carrier Service'] || row['carrier_service'] || null,
           row['Customer Phone'] || row['customer_phone'] || null,
           row['Customer Email'] || row['customer_email'] || null,
           row['Estimated Delivery'] || row['estimated_delivery'] || null,
           parseFloat(row['Weight (kg)'] || row['weight_kg'] || 0) || null,
           parseInt(row['Package Count'] || row['package_count'] || 1) || 1,
           parseFloat(row['Declared Value'] || row['declared_value'] || 0) || null,
           row['Notes'] || row['notes'] || null]
        );
        imported++;
      } catch (e) {
        errors.push({ row: row, error: e.message });
      }
    }

    res.json({ imported, errors: errors.length, message: `Successfully imported ${imported} shipments` });
  } catch (err) {
    console.error('Import error:', err);
    res.status(500).json({ error: 'Import failed: ' + err.message });
  }
});

// POST /api/import/inventory - Import inventory from CSV/Excel
router.post('/inventory', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    let rows = [];
    const ext = path.extname(req.file.originalname).toLowerCase();
    
    if (ext === '.csv') {
      const { parse } = require('csv-parse/sync');
      rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    } else {
      const XLSX = require('xlsx');
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet);
    }

    let imported = 0;
    for (const row of rows) {
      try {
        const sku = row['SKU'] || row['sku'] || '';
        const name = row['Name'] || row['name'] || '';
        const qty = parseInt(row['Quantity'] || row['quantity_on_hand'] || row['QuantityOnHand'] || 0);
        const category = row['Category'] || row['category'] || null;
        const location = row['Location'] || row['location'] || null;
        const reorderPoint = parseInt(row['Reorder Point'] || row['reorder_point'] || 0);
        const unitCost = parseFloat(row['Unit Cost'] || row['unit_cost'] || 0);

        await query(
          `INSERT INTO inventory_items (tenant_id, sku, name, category, location, quantity_on_hand, quantity_available,
            reorder_point, reorder_quantity, unit_cost, unit_of_measure, description)
           VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,$10,$11)
           ON CONFLICT (tenant_id, warehouse_id, sku) DO UPDATE SET
            quantity_on_hand = inventory_items.quantity_on_hand + $6,
            quantity_available = inventory_items.quantity_available + $6,
            updated_at = NOW()`,
          [req.tenantId, sku, name, category, location, qty, reorderPoint,
           parseInt(row['Reorder Quantity'] || row['reorder_quantity'] || 0) || 0,
           unitCost, row['Unit of Measure'] || row['unit_of_measure'] || 'pcs',
           row['Description'] || row['description'] || null]
        );
        imported++;
      } catch (e) { /* skip bad rows */ }
    }

    res.json({ imported, message: `Successfully imported ${imported} inventory items` });
  } catch (err) {
    res.status(500).json({ error: 'Import failed: ' + err.message });
  }
});

// GET /api/import/export/:entity
router.get('/export/:entity', async (req, res) => {
  try {
    const { entity } = req.params;
    const tables = { shipments: 'shipments', inventory: 'inventory_items', customers: 'customers', orders: 'orders', drivers: 'drivers' };
    if (!tables[entity]) return res.status(400).json({ error: 'Invalid entity' });

    const result = await query(
      `SELECT * FROM ${tables[entity]} WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [req.tenantId]
    );

    if (req.query.format === 'csv') {
      const { stringify } = require('csv-stringify/sync');
      const csv = stringify(result.rows, { header: true });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${entity}.csv"`);
      res.send(csv);
    } else {
      // Default: JSON
      res.json({ [entity]: result.rows, count: result.rows.length });
    }
  } catch (err) {
    res.status(500).json({ error: 'Export failed: ' + err.message });
  }
});

function safeJSON(val) {
  if (!val) return null;
  try { return typeof val === 'string' ? val : JSON.stringify(val); } catch { return null; }
}

module.exports = router;