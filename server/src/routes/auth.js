import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Please try again later.' } });
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
function setSession(res, user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: '7d', algorithm: 'HS256' });
  res.cookie('recircuit_session', token, cookieOptions());
}
const validEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
router.post('/register', limiter, asyncHandler(async (req, res) => {
  const { fullName, email, password, college, department, academicYear, city } = req.body || {};
  const fields = { fullName, college, department, academicYear, city };
  const limits = { fullName: 100, college: 120, department: 120, academicYear: 40, city: 100 };
  for (const [key, value] of Object.entries(fields)) if (typeof value !== 'string' || !value.trim() || value.trim().length > limits[key]) return res.status(400).json({ error: `Please provide a valid ${key}.` });
  if (!validEmail(typeof email === 'string' ? email.trim() : email)) return res.status(400).json({ error: 'Please provide a valid email.' });
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Password must be at least 8 characters and at most 72 bytes.' });
  try {
    const user = await User.create({ ...fields, email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12), role: 'student' });
    setSession(res, user);
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' });
    throw error;
  }
}));
router.post('/login', limiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!validEmail(typeof email === 'string' ? email.trim() : email) || typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Please provide a valid email and password.' });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !await bcrypt.compare(password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password.' });
  setSession(res, user);
  res.json({ user });
}));
router.post('/logout', (_req, res) => { const { maxAge, ...options } = cookieOptions(); res.clearCookie('recircuit_session', options).json({ message: 'Logged out.' }); });
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));
export default router;

