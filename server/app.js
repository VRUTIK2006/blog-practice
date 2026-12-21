import express from 'express';
import { connectDB } from './db.js';
import { auth } from './auth.js';
import { blogs } from './blogs.js';

const app = express();
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, login: process.env.REQUIRE_LOGIN === 'true' }));
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (e) {
    console.error(e);
    res.status(503).json({ error: 'Database connection failed. Check MONGODB_URI and Atlas Network Access.' });
  }
});
app.use('/api/auth', auth);
app.use('/api/blogs', blogs);
app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, req, res, next) => {
  const bad = err.name === 'ValidationError' || err.name === 'CastError';
  const status = bad ? 400 : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});

export default app;
