require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./db');
const Feedback = require('./models/Feedback');
const Suggestion = require('./models/Suggestion');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');

// Connect to MongoDB
connectDB();

// Global middleware
app.use(cors());
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.static(ROOT));

// Mount modular API routers
app.use('/api/ancient', require('./routes/ancient'));
app.use('/api/medieval', require('./routes/medieval'));
app.use('/api/modern', require('./routes/modern'));
app.use('/api/events', require('./routes/events'));
app.use('/api/comments', require('./routes/comments'));
app.use('/api/admin', require('./routes/admin'));
app.get('/api/search', require('./routes/events').searchHandler);
app.get('/api/empires', require('./routes/events').getMapEmpires);
app.get('/api/map/empires', require('./routes/events').getMapEmpires);

// Helpers for file-based saving (preserved until Stage 7 MongoDB migration)
function saveRecord(file, record) {
  const fullPath = path.join(DATA, file);
  let records = [];
  try {
    records = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (!Array.isArray(records)) records = [];
  } catch (_) {}
  records.push(record);
  fs.writeFileSync(fullPath, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

function clean(value, max = 1000) {
  return String(value || '').trim().slice(0, max);
}

// ==========================================
// STAGE 7: Feedback & Suggestions Endpoints
// ==========================================

// GET /api/feedback — returns 5 most recent submissions (no email for privacy)
app.get('/api/feedback', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const recent = await Feedback.find()
        .select('name rating message submittedAt status')
        .sort({ submittedAt: -1 })
        .limit(5);
      return res.json(recent);
    }
  } catch (err) {}

  // File fallback
  const fullPath = path.join(DATA, 'feedback.json');
  let records = [];
  try {
    records = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (!Array.isArray(records)) records = [];
  } catch (_) {}

  const safeRecent = records
    .slice(-5)
    .reverse()
    .map(r => ({
      _id: r.id || r._id,
      name: r.name,
      rating: r.rating,
      message: r.message,
      submittedAt: r.submittedAt,
      status: r.status || 'approved'
    }));

  res.json(safeRecent);
});

// POST /api/feedback — validated MongoDB insertion + file sync
app.post('/api/feedback', async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 160);
  const rating = Number(req.body.rating);
  const message = clean(req.body.message, 1500);

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || ![1, 2, 3, 4, 5].includes(rating) || message.length < 10) {
    return res.status(400).json({ error: 'Check your name, email, rating, and message (at least 10 characters).' });
  }

  let recordId = `FB-${Date.now()}`;

  try {
    if (mongoose.connection.readyState === 1) {
      const newFeedback = new Feedback({ name, email, rating, message, status: 'approved' });
      const saved = await newFeedback.save();
      recordId = saved._id;
    }
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Error saving feedback.' });
  }

  saveRecord('feedback.json', { id: String(recordId), name, email, rating, message, status: 'approved', submittedAt: new Date().toISOString() });
  res.status(201).json({ message: 'Feedback submitted successfully.', recordId });
});

// POST /api/suggestions — validated MongoDB insertion + file sync
app.post('/api/suggestions', async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 160);
  const era = clean(req.body.era, 30);
  const title = clean(req.body.title, 120);
  const date = clean(req.body.date, 80);
  const details = clean(req.body.details, 1800);
  const source = clean(req.body.source, 300);

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['Ancient', 'Medieval', 'Modern'].includes(era) || title.length < 3 || details.length < 20) {
    return res.status(400).json({ error: 'Complete all required fields. Details must contain at least 20 characters.' });
  }

  let recordId = `HS-${Date.now()}`;

  try {
    if (mongoose.connection.readyState === 1) {
      const newSuggestion = new Suggestion({ name, email, era, title, date, details, source, status: 'pending' });
      const saved = await newSuggestion.save();
      recordId = saved._id;
    }
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Error saving suggestion.' });
  }

  saveRecord('suggestions.json', { id: String(recordId), name, email, era, title, date, details, source, status: 'pending', submittedAt: new Date().toISOString() });
  res.status(201).json({ message: 'Historical suggestion submitted successfully.', recordId });
});

app.listen(PORT, () => console.log(`Eventurion running at http://localhost:${PORT}`));
