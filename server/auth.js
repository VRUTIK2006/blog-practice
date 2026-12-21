import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Admin } from './models.js';

export const auth = Router();

auth.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string')
    return res.status(400).json({ error: 'Email and password are required' });
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash)))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: jwt.sign({ sub: admin.id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '8h' }) });
});

export function requireAdmin(req, res, next) {
  if (process.env.REQUIRE_LOGIN !== 'true') return next();
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const data = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (data.role !== 'admin') throw new Error();
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again' });
  }
}
