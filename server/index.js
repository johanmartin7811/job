const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const { initDB, getDB } = require('./db');

const app = express();
const PORT = 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'jobbtrackr-dev-secret-key-2025';

app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());

// ─── Auth Middleware ───
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Ingen token' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Ogiltig token' });
    req.user = user;
    next();
  });
}

// ─── Auth Routes ───
app.post('/api/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'E-post och lösenord krävs' });
    if (password.length < 4) return res.status(400).json({ error: 'Lösenordet måste vara minst 4 tecken' });

    const db = getDB();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'E-postadressen finns redan' });

    const passwordHash = await bcrypt.hash(password, 10);
    const result = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)').run(email, passwordHash);

    const token = jwt.sign({ id: result.lastInsertRowid, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: result.lastInsertRowid, email } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'E-post och lösenord krävs' });

    const db = getDB();
    const user = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?').get(email);
    if (!user) return res.status(401).json({ error: 'Fel e-post eller lösenord' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Fel e-post eller lösenord' });

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

app.get('/api/me', authenticateToken, (req, res) => {
  res.json({ user: { id: req.user.id, email: req.user.email } });
});

// ─── Jobs Routes ───
app.get('/api/jobs', authenticateToken, (req, res) => {
  try {
    const db = getDB();
    const jobs = db.prepare('SELECT * FROM jobs WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    res.json(jobs.map(j => ({ ...j, tags: JSON.parse(j.tags || '[]') })));
  } catch (err) {
    console.error('Get jobs error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

app.post('/api/jobs', authenticateToken, (req, res) => {
  try {
    const { title, company, location, status, dueDate, appliedDate, notes, tags } = req.body;
    if (!title || !company) return res.status(400).json({ error: 'Titel och företag krävs' });

    const db = getDB();
    const result = db.prepare(
      'INSERT INTO jobs (user_id, title, company, location, status, due_date, applied_date, notes, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(req.user.id, title, company, location || 'Anges ej', status || 'saved', dueDate || '', appliedDate || new Date().toISOString().split('T')[0], notes || '', JSON.stringify(tags || []));

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(result.lastInsertRowid);
    res.json({ ...job, tags: JSON.parse(job.tags || '[]') });
  } catch (err) {
    console.error('Create job error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

app.put('/api/jobs/:id', authenticateToken, (req, res) => {
  try {
    const { title, company, location, status, dueDate, appliedDate, notes, tags } = req.body;
    const db = getDB();
    const job = db.prepare('SELECT * FROM jobs WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!job) return res.status(404).json({ error: 'Jobb hittades inte' });

    db.prepare(
      'UPDATE jobs SET title=?, company=?, location=?, status=?, due_date=?, applied_date=?, notes=?, tags=? WHERE id=? AND user_id=?'
    ).run(
      title || job.title, company || job.company, location || job.location,
      status || job.status, dueDate !== undefined ? dueDate : job.due_date,
      appliedDate || job.applied_date, notes !== undefined ? notes : job.notes,
      tags ? JSON.stringify(tags) : job.tags,
      req.params.id, req.user.id
    );

    const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
    res.json({ ...updated, tags: JSON.parse(updated.tags || '[]') });
  } catch (err) {
    console.error('Update job error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

app.delete('/api/jobs/:id', authenticateToken, (req, res) => {
  try {
    const db = getDB();
    const result = db.prepare('DELETE FROM jobs WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    if (result.changes === 0) return res.status(404).json({ error: 'Jobb hittades inte' });
    res.json({ success: true });
  } catch (err) {
    console.error('Delete job error:', err);
    res.status(500).json({ error: 'Serverfel' });
  }
});

// ─── Start ───
initDB();
app.listen(PORT, () => {
  console.log(`Jobbtrackr API server running on http://localhost:${PORT}`);
});