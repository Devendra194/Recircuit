import dns from 'node:dns';
import net from 'node:net';
import mongoose from 'mongoose';

export function configureDnsServers(value) {
  if (!value?.trim()) return;
  const servers = value.split(',').map(server => server.trim());
  if (servers.some(server => !net.isIP(server))) {
    throw new Error('DNS_SERVERS must be a comma-separated list of IP addresses');
  }
  dns.setServers(servers);
}

export async function connectDatabase(uri, dnsServers) {
  configureDnsServers(dnsServers);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 30000 });
  console.log('MongoDB connected');
}

export function getDatabaseStatus() {
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown';
}
