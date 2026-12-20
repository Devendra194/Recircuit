import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import offerRoutes from './routes/offers.js';
import transactionRoutes from './routes/transactions.js';
import dashboardRoutes from './routes/dashboard.js';
import { uploadDir } from './middleware/upload.js';
import { errorHandler } from './middleware/errorHandler.js';
const app = express();
const clientOrigin = process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use((req, res, next) => {
 if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
 if (req.get('Origin') !== clientOrigin || req.get('X-Requested-With') !== 'ReCircuit') return res.status(403).json({ error: 'Request origin not allowed.' });
 next();
});
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/uploads', express.static(uploadDir, { fallthrough: false, setHeaders: res => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"); } }));
if (process.env.NODE_ENV === 'production') {
 const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
 app.use(express.static(clientDist));
 app.get('*', (req, res, next) => {
  if (req.path === '/api' || req.path.startsWith('/api/') || req.path === '/uploads' || req.path.startsWith('/uploads/') || !req.headers.accept?.includes('text/html')) return next();
  res.sendFile(path.join(clientDist, 'index.html'));
 });
}
app.use(errorHandler);
export default app;
