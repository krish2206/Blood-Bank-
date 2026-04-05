require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;

const validUsers = {
  hospital: { username: 'admin', password: 'hospital123', label: 'Hospital Admin' },
  user: { username: 'donor', password: 'user123', label: 'Blood Requester' },
};

const bloodGroupCapacities = {
  'A+': 100,
  'A-': 50,
  'B+': 90,
  'B-': 40,
  'AB+': 50,
  'AB-': 25,
  'O+': 120,
  'O-': 45,
};

const fallbackDashboardData = {
  stats: {
    availableUnits: 625,
    criticalFeeds: 4,
    expiringSoon: 27,
  },
  bloodGroups: [
    { type: 'A+', fill: 84, label: 'Stable', theme: 'blue' },
    { type: 'A-', fill: 58, label: 'Watch', theme: 'red-light' },
    { type: 'B+', fill: 71, label: 'Healthy', theme: 'blue' },
    { type: 'B-', fill: 49, label: 'Low', theme: 'red-light' },
    { type: 'AB+', fill: 62, label: 'Watch', theme: 'blue' },
    { type: 'AB-', fill: 31, label: 'Critical', theme: 'red-light' },
    { type: 'O+', fill: 92, label: 'Optimal', theme: 'blue' },
    { type: 'O-', fill: 18, label: 'Critical', theme: 'red-light' },
  ],
  inventory: [
    { id: 'HB-00124', type: 'A-', expirySeconds: 80108, storage: 'Cold Chain' },
    { id: 'HB-00301', type: 'AB-', expirySeconds: 29073, storage: 'Cold Chain' },
    { id: 'HB-00276', type: 'O-', expirySeconds: 47940, storage: 'Cold Chain' },
    { id: 'HB-00455', type: 'B-', expirySeconds: 59339, storage: 'Cold Chain' },
    { id: 'HB-00090', type: 'O+', expirySeconds: 204130, storage: 'Cold Chain' },
    { id: 'HB-00210', type: 'A+', expirySeconds: 259695, storage: 'Cold Chain' },
  ],
};

function getLabel(fill) {
  if (fill >= 80) return 'Optimal';
  if (fill >= 60) return 'Stable';
  if (fill >= 40) return 'Watch';
  return 'Critical';
}

function getTheme(fill) {
  return fill >= 60 ? 'blue' : 'red-light';
}

function formatBloodGroupData(groups) {
  return Object.keys(bloodGroupCapacities).map(type => {
    const count = groups[type] || 0;
    const capacity = bloodGroupCapacities[type];
    const fill = Math.min(100, Math.round((count / capacity) * 100));
    return {
      type,
      fill,
      label: getLabel(fill),
      theme: getTheme(fill),
    };
  });
}

app.use(express.static(path.join(__dirname)));

app.post('/api/login', async (req, res) => {
  const { role, username, password } = req.body;
  const valid = validUsers[role];
  if (!valid || valid.username !== username || valid.password !== password) {
    return res.status(401).json({ error: 'Invalid login credentials' });
  }
  return res.json({ success: true, role, name: valid.label });
});

app.post('/api/request', async (req, res) => {
  try {
    const { name, bloodType, units, reason } = req.body;
    if (!name || !bloodType || !units || !reason) {
      return res.status(400).json({ error: 'Missing request information' });
    }
    const query = `INSERT INTO requests (requester_name, blood_type, units, reason, status) VALUES (?, ?, ?, ?, 'pending')`;
    await db.query(query, [name, bloodType, units, reason]);
    return res.json({ success: true, message: 'Your blood request has been submitted.' });
  } catch (error) {
    console.error('Blood request error:', error);
    return res.status(500).json({ error: 'Unable to submit request.' });
  }
});

app.get('/api/requests', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT id, requester_name AS name, blood_type AS bloodType, units, reason, status, created_at AS createdAt FROM requests ORDER BY created_at DESC`);
    return res.json({ requests: rows });
  } catch (error) {
    console.error('Requests fetch error:', error);
    return res.status(500).json({ error: 'Unable to load requests.' });
  }
});

app.post('/api/requests/:id/accept', async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    await db.query(`UPDATE requests SET status = 'accepted' WHERE id = ?`, [requestId]);
    return res.json({ success: true, message: 'Request accepted.' });
  } catch (error) {
    console.error('Accept request error:', error);
    return res.status(500).json({ error: 'Unable to accept request.' });
  }
});

app.post('/api/requests/:id/reject', async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    await db.query(`UPDATE requests SET status = 'rejected' WHERE id = ?`, [requestId]);
    return res.json({ success: true, message: 'Request rejected.' });
  } catch (error) {
    console.error('Reject request error:', error);
    return res.status(500).json({ error: 'Unable to reject request.' });
  }
});

app.post('/api/inventory/add', async (req, res) => {
  try {
    const { bloodType, expiryHours, expiryMinutes, storage } = req.body;
    if (!bloodType || expiryHours === undefined || expiryMinutes === undefined || !storage) {
      return res.status(400).json({ error: 'Missing inventory data' });
    }
    const unitId = `HB-${Math.floor(10000 + Math.random() * 89999)}`;
    const expiryMs = Date.now() + expiryHours * 3600000 + expiryMinutes * 60000;
    const expiryDate = new Date(expiryMs);
    const query = `INSERT INTO units (unit_id, blood_type, expiry_date, storage_condition, status) VALUES (?, ?, ?, ?, 'available')`;
    await db.query(query, [unitId, bloodType, expiryDate, storage]);
    return res.json({ success: true, unitId, message: 'Inventory item added successfully.' });
  } catch (error) {
    console.error('Inventory add error:', error);
    return res.status(500).json({ error: 'Unable to add inventory item.' });
  }
});

app.get('/api/dashboard', async (req, res) => {
  try {
    const [inventory] = await db.query(
      `SELECT unit_id AS id, blood_type AS type, storage_condition AS storage, 
        TIMESTAMPDIFF(SECOND, NOW(), expiry_date) AS expirySeconds
       FROM units
       WHERE status = 'available'
       ORDER BY expiry_date ASC
       LIMIT 20`
    );

    const [groupRows] = await db.query(
      `SELECT blood_type, COUNT(*) AS count
       FROM units
       WHERE status = 'available'
       GROUP BY blood_type`
    );

    const groupsMap = groupRows.reduce((map, row) => {
      map[row.blood_type] = Number(row.count);
      return map;
    }, {});

    const now = new Date();
    const stats = {
      availableUnits: inventory.length,
      criticalFeeds: inventory.filter(item => item.expirySeconds <= 43200).length,
      expiringSoon: inventory.filter(item => item.expirySeconds <= 172800).length,
    };

    const bloodGroups = formatBloodGroupData(groupsMap);

    res.json({ stats, bloodGroups, inventory });
  } catch (error) {
    console.error('Database dashboard error:', error);
    res.json(fallbackDashboardData);
  }
});

app.listen(PORT, () => {
  console.log(`Blood Bank backend running at http://localhost:${PORT}`);
});
