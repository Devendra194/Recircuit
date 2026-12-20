import net from 'node:net';
import { cloudinaryConfig } from './cloudinary.js';
export function validateEnvironment(env) {
  cloudinaryConfig(env);
  if (!env.MONGODB_URI?.trim()) throw new Error('MONGODB_URI is required');
  if (!env.JWT_SECRET || Buffer.byteLength(env.JWT_SECRET) < 32) throw new Error('JWT_SECRET must be at least 32 bytes');
  const dnsServers = env.DNS_SERVERS?.trim();
  if (dnsServers && dnsServers.split(',').some(server => !net.isIP(server.trim()))) throw new Error('DNS_SERVERS must be a comma-separated list of IP addresses');
  const port = env.PORT || '5000';
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('PORT must be an integer between 1 and 65535');
  const clientUrl = env.CLIENT_URL || env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
  let parsed;
  try { parsed = new URL(clientUrl); } catch { throw new Error('CLIENT_URL must be a valid origin'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== clientUrl || (env.NODE_ENV === 'production' && parsed.protocol !== 'https:')) throw new Error('CLIENT_URL must be a valid origin (HTTPS in production)');
  return { port: Number(port), mongoUri: env.MONGODB_URI.trim(), dnsServers };
}
