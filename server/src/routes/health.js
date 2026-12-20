import { Router } from 'express';
import { getDatabaseStatus } from '../config/db.js';

const router = Router();
router.get('/', (_req, res) => {
  const database = getDatabaseStatus();
  res.status(database === 'connected' ? 200 : 503).json({
    status: database === 'connected' ? 'ok' : 'degraded',
    server: 'ok',
    database,
  });
});
export default router;
