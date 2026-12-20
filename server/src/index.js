import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import { validateEnvironment } from './config/env.js';
import User from './models/User.js';
import Offer from './models/Offer.js';
import Transaction from './models/Transaction.js';

async function start() {
  let config;
  try { config = validateEnvironment(process.env); }
  catch (error) { console.error('Invalid configuration:', error.message); process.exit(1); }
  try { await connectDatabase(config.mongoUri, config.dnsServers); }
  catch { console.error('MongoDB connection failed. Check database availability and connection settings.'); process.exit(1); }
  try { await User.init(); await Offer.init(); await Transaction.init(); }
  catch { console.error('Database index initialization failed.'); process.exit(1); }
  const server = app.listen(config.port, () => console.log(`ReCircuit API listening on port ${config.port}`));
  server.on('error', () => { console.error('Failed to start HTTP server.'); process.exit(1); });
}
start();
