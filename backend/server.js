import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import https from 'https';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { query } from './db.js';
import { analyzeComplaint, generateAIInsights } from './aiService.js';
import authRouter from './routes/auth.js';
import { requireAuth, requireAdmin } from './middleware/auth.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRouter);

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve uploaded media statically
app.use('/uploads', express.static(uploadsDir));

// Multer storage setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp|mp4|mov|avi|mkv/i;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image and video uploads are allowed!'));
  },
});

// SSE (Server-Sent Events) clients
let sseClients = [];

app.get('/api/events', requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = { id: clientId, res };
  sseClients.push(newClient);

  console.log(`🔌 Client connected to SSE. Total clients: ${sseClients.length}`);

  // Send initial message
  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'SSE stream connected' })}\n\n`);

  req.on('close', () => {
    console.log(`🔌 Client disconnected from SSE. Client ID: ${clientId}`);
    sseClients = sseClients.filter(client => client.id !== clientId);
  });
});

// Helper to broadcast updates
function broadcastEvent(type, data) {
  const payload = JSON.stringify({ type, data });
  sseClients.forEach(client => {
    client.res.write(`data: ${payload}\n\n`);
  });
}

// --- API ROUTES ---

// 1. Get all departments
app.get('/api/departments', async (req, res) => {
  try {
    const result = await query('SELECT * FROM departments ORDER BY name ASC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Submit a new complaint (requires logged-in user)
app.post('/api/complaints', requireAuth, upload.single('media'), async (req, res) => {
  try {
    const { title, description, location_lat, location_lng, location_address } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and Description are required' });
    }

    const lat = location_lat ? parseFloat(location_lat) : null;
    const lng = location_lng ? parseFloat(location_lng) : null;
    const mediaPath = req.file ? `/uploads/${req.file.filename}` : null;

    // Fetch departments for AI assignment mapping
    const departmentsRes = await query('SELECT * FROM departments');
    const departments = departmentsRes.rows;

    // Perform AI analysis via Ollama
    console.log(`🤖 Analyzing complaint: "${title}" using Ollama...`);
    const aiResult = await analyzeComplaint(title, description, departments, req.user.username);
    console.log('🤖 AI Analysis Result:', aiResult);

    const estimatedResolution = new Date(Date.now() + aiResult.estimated_hours * 60 * 60 * 1000);

    const insertQuery = `
      INSERT INTO complaints (
        title, description, category, urgency, sentiment, 
        location_lat, location_lng, location_address, media_path, 
        status, assigned_department_id, user_id, ack_message, estimated_resolution
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *
    `;

    const values = [
      title,
      description,
      aiResult.category,
      aiResult.urgency,
      aiResult.sentiment,
      lat,
      lng,
      location_address || 'Unknown address',
      mediaPath,
      'assigned', // Start directly as assigned as department is auto-selected
      aiResult.assigned_department_id,
      req.user.id,
      aiResult.ack_message,
      estimatedResolution
    ];

    const result = await query(insertQuery, values);
    const newComplaint = result.rows[0];

    // Broadcast new complaint event
    broadcastEvent('complaint_created', newComplaint);

    res.status(201).json(newComplaint);
  } catch (error) {
    console.error('Error submitting complaint:', error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Get list of complaints with search, sorting and filtering
// Requires authentication. Admins see all, users see only their own.
app.get('/api/complaints', requireAuth, async (req, res) => {
  try {
    const { search, category, urgency, status, limit = 100 } = req.query;

    let sqlQuery = `
      SELECT c.*, d.name as department_name 
      FROM complaints c 
      LEFT JOIN departments d ON c.assigned_department_id = d.id 
      WHERE 1=1
    `;
    const params = [];
    let paramCounter = 1;

    // Role-based filtering: users only see their own complaints
    if (req.user.role !== 'admin') {
      sqlQuery += ` AND c.user_id = $${paramCounter}`;
      params.push(req.user.id);
      paramCounter++;
    }

    if (search) {
      sqlQuery += ` AND (c.title ILIKE $${paramCounter} OR c.description ILIKE $${paramCounter} OR c.location_address ILIKE $${paramCounter} OR CAST(c.id AS TEXT) = $${paramCounter + 1})`;
      params.push(`%${search}%`);
      params.push(search);
      paramCounter += 2;
    }

    if (category) {
      sqlQuery += ` AND c.category = $${paramCounter}`;
      params.push(category);
      paramCounter++;
    }

    if (urgency) {
      sqlQuery += ` AND c.urgency = $${paramCounter}`;
      params.push(urgency);
      paramCounter++;
    }

    if (status) {
      sqlQuery += ` AND c.status = $${paramCounter}`;
      params.push(status);
      paramCounter++;
    }

    sqlQuery += ` ORDER BY c.created_at DESC LIMIT $${paramCounter}`;
    params.push(parseInt(limit));

    const result = await query(sqlQuery, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Update status of a complaint
app.patch('/api/complaints/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reassign_department_id } = req.body;

    if (!status && !reassign_department_id) {
      return res.status(400).json({ error: 'Status or reassignment target is required' });
    }

    // Retrieve original complaint state
    const originalRes = await query('SELECT * FROM complaints WHERE id = $1', [id]);
    if (originalRes.rows.length === 0) {
      return res.status(404).json({ error: 'Complaint not found' });
    }
    const original = originalRes.rows[0];

    let updateQuery = 'UPDATE complaints SET ';
    const params = [];
    let paramCounter = 1;
    const updates = [];

    if (status) {
      updates.push(`status = $${paramCounter}`);
      params.push(status);
      paramCounter++;

      if (status === 'resolved') {
        updates.push(`resolved_at = $${paramCounter}`);
        params.push(new Date());
        paramCounter++;
      } else {
        updates.push(`resolved_at = NULL`);
      }
    }

    if (reassign_department_id) {
      const deptRes = await query('SELECT * FROM departments WHERE id = $1', [reassign_department_id]);
      if (deptRes.rows.length === 0) {
        return res.status(400).json({ error: 'Invalid department ID' });
      }
      const newDept = deptRes.rows[0];

      updates.push(`assigned_department_id = $${paramCounter}`);
      params.push(reassign_department_id);
      paramCounter++;

      updates.push(`category = $${paramCounter}`);
      params.push(newDept.name);
      paramCounter++;

      // Recalculate estimated SLA based on the new department
      const newResolution = new Date(new Date(original.created_at).getTime() + newDept.sla_hours * 60 * 60 * 1000);
      updates.push(`estimated_resolution = $${paramCounter}`);
      params.push(newResolution);
      paramCounter++;
    }

    updates.push(`updated_at = NOW()`);
    updateQuery += updates.join(', ') + ` WHERE id = $${paramCounter} RETURNING *`;
    params.push(id);

    const result = await query(updateQuery, params);
    const updatedComplaint = result.rows[0];

    // Log escalation if status changed to escalated manually or automatically
    if (status && original.status !== status && status === 'escalated') {
      await query(
        'INSERT INTO escalation_logs (complaint_id, old_status, new_status, reason) VALUES ($1, $2, $3, $4)',
        [id, original.status, 'escalated', 'Manual escalation or department intervention requested.']
      );
    }

    // Broadcast the update
    broadcastEvent('complaint_updated', updatedComplaint);

    res.json(updatedComplaint);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Bulk actions (update status of multiple complaints)
app.post('/api/complaints/bulk-status', requireAdmin, async (req, res) => {
  try {
    const { ids, status } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0 || !status) {
      return res.status(400).json({ error: 'Invalid parameters. Need ids array and status.' });
    }

    const setResolved = status === 'resolved' ? ', resolved_at = NOW()' : ', resolved_at = NULL';
    const updateQuery = `
      UPDATE complaints 
      SET status = $1, updated_at = NOW() ${setResolved}
      WHERE id = ANY($2)
      RETURNING *
    `;

    const result = await query(updateQuery, [status, ids]);
    const updatedComplaints = result.rows;

    // Broadcast batch updates
    broadcastEvent('complaints_bulk_updated', updatedComplaints);

    res.json(updatedComplaints);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Get AI Insights (loads cached, or generates if none exists or force_refresh is requested)
app.get('/api/insights', requireAdmin, async (req, res) => {
  try {
    const { force_refresh } = req.query;

    // Check cache first if force_refresh is not requested
    if (!force_refresh) {
      const cacheRes = await query('SELECT * FROM ai_insights ORDER BY created_at DESC LIMIT 1');
      if (cacheRes.rows.length > 0) {
        // Return if cache is less than 30 minutes old
        const ageInMs = Date.now() - new Date(cacheRes.rows[0].created_at).getTime();
        if (ageInMs < 30 * 60 * 1000) {
          return res.json(cacheRes.rows[0]);
        }
      }
    }

    // Fetch recent complaints to analyze (limit to 50 for Ollama context limits)
    const complaintsRes = await query('SELECT * FROM complaints ORDER BY created_at DESC LIMIT 100');
    const complaints = complaintsRes.rows;

    // Round lat/lng to 3 decimal places to cluster hotspots
    const hotspotsQuery = `
      SELECT 
        ROUND(location_lat, 3) as lat, 
        ROUND(location_lng, 3) as lng, 
        COUNT(*) as count,
        MAX(location_address) as address,
        string_agg(DISTINCT category, ', ') as categories
      FROM complaints 
      WHERE location_lat IS NOT NULL AND location_lng IS NOT NULL
      GROUP BY ROUND(location_lat, 3), ROUND(location_lng, 3)
      ORDER BY count DESC
      LIMIT 10
    `;
    const hotspotsRes = await query(hotspotsQuery);
    const hotspots = hotspotsRes.rows;

    console.log('🤖 Triggering AI insights generation via Ollama...');
    const aiInsight = await generateAIInsights(complaints);

    // Save to cache database table
    const insertQuery = `
      INSERT INTO ai_insights (summary, hotspots, trends, root_causes, recommendations)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const values = [
      aiInsight.summary,
      JSON.stringify(hotspots),
      JSON.stringify(aiInsight.trends),
      JSON.stringify(aiInsight.root_causes),
      JSON.stringify(aiInsight.recommendations)
    ];

    const insertRes = await query(insertQuery, values);
    res.json(insertRes.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 7. Get Public Stats Page Analytics
app.get('/api/public/stats', async (req, res) => {
  try {
    const totalCountRes = await query('SELECT COUNT(*) FROM complaints');
    const totalCount = parseInt(totalCountRes.rows[0].count);

    const resolvedCountRes = await query("SELECT COUNT(*) FROM complaints WHERE status = 'resolved'");
    const resolvedCount = parseInt(resolvedCountRes.rows[0].count);

    // Average resolution time in hours
    const avgTimeRes = await query(`
      SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) as avg_hours 
      FROM complaints 
      WHERE resolved_at IS NOT NULL
    `);
    const averageResolutionHours = avgTimeRes.rows[0].avg_hours ? parseFloat(parseFloat(avgTimeRes.rows[0].avg_hours).toFixed(1)) : 0;

    // Category breakdown
    const categoryBreakdownRes = await query(`
      SELECT category, COUNT(*) as count 
      FROM complaints 
      GROUP BY category 
      ORDER BY count DESC
    `);
    const categoryBreakdown = categoryBreakdownRes.rows;

    // Status breakdown
    const statusBreakdownRes = await query(`
      SELECT status, COUNT(*) as count 
      FROM complaints 
      GROUP BY status
    `);
    const statusBreakdown = statusBreakdownRes.rows;

    // All recent complaints for public view map (active and resolved)
    const recentComplaintsRes = await query(`
      SELECT id, title, category, urgency, status, location_lat, location_lng, location_address, resolved_at, created_at 
      FROM complaints 
      WHERE location_lat IS NOT NULL
      ORDER BY created_at DESC 
      LIMIT 200
    `);

    res.json({
      totalCount,
      resolvedCount,
      averageResolutionHours,
      categoryBreakdown,
      statusBreakdown,
      recentComplaints: recentComplaintsRes.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// --- SLA Auto-Escalation Check ---
// Checks every 60 seconds for complaints that breached their estimated resolution time
async function checkSLAEscalations() {
  try {
    console.log('⏰ Running auto-escalation check for SLA breaches...');
    
    // Select open complaints that have breached estimated resolution time
    const queryStr = `
      SELECT c.*, d.name as dept_name 
      FROM complaints c
      LEFT JOIN departments d ON c.assigned_department_id = d.id
      WHERE c.status IN ('filed', 'assigned') 
        AND c.estimated_resolution < NOW()
    `;
    const breachedRes = await query(queryStr);
    const breachedList = breachedRes.rows;

    if (breachedList.length === 0) {
      console.log('⏰ No SLA breaches detected.');
      return;
    }

    console.log(`⏰ Found ${breachedList.length} SLA breaches! Escalating...`);

    for (const complaint of breachedList) {
      // Update status to escalated
      const updateRes = await query(
        "UPDATE complaints SET status = 'escalated', updated_at = NOW() WHERE id = $1 RETURNING *",
        [complaint.id]
      );
      const updatedComplaint = updateRes.rows[0];

      // Add to escalation logs
      await query(
        "INSERT INTO escalation_logs (complaint_id, old_status, new_status, reason) VALUES ($1, $2, $3, $4)",
        [complaint.id, complaint.status, 'escalated', `Auto-Escalated: SLA breached. Exceeded estimated resolution deadline of ${new Date(complaint.estimated_resolution).toLocaleString()}`]
      );

      // Broadcast update
      broadcastEvent('complaint_updated', updatedComplaint);
      console.log(`🚨 Complaint #${complaint.id} ("${complaint.title}") has been auto-escalated.`);
    }
  } catch (error) {
    console.error('❌ Error checking SLA escalations:', error.message);
  }
}

// Start escalation checking routine
const ESCALATION_CHECK_INTERVAL = 60 * 1000; // 60 seconds
setInterval(checkSLAEscalations, ESCALATION_CHECK_INTERVAL);


// Start server
const sslOptions = {
  key: fs.readFileSync(path.join(__dirname, 'key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'cert.pem'))
};

https.createServer(sslOptions, app).listen(PORT, () => {
  console.log(`🚀 Secure Express server running on port ${PORT}`);
});
