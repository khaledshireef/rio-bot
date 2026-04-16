const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true });

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseIdList(value, fallback = []) {
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const TOKEN = requireEnv('DISCORD_TOKEN');
const CLIENT_ID = requireEnv('DISCORD_CLIENT_ID');
const GUILD_ID = process.env.DISCORD_GUILD_ID || '';

module.exports = {
  TOKEN,
  CLIENT_ID,
  GUILD_ID,
  ALLOWED_ROLES: parseIdList(process.env.ALLOWED_ROLES, [
    '1493630916222783628',
    '1391068426109325333',
  ]),
  ADMIN_ROLE_IDS: parseIdList(process.env.ADMIN_ROLE_IDS, [
    '1391068426109325333',
    '1493630916222783628',
  ]),
  VIP_FEMALE_USER_IDS: parseIdList(process.env.VIP_FEMALE_USER_IDS, [
    '1493647300210462720',
  ]),
  RIO_MENTION_ID: process.env.RIO_MENTION_ID || '804720220522151957',
  MADARA_MENTION_ID: process.env.MADARA_MENTION_ID || '1286452320938496142',
  DASHBOARD_SECRET: process.env.DASHBOARD_SECRET || 'zx-admin-dashboard',
  DASHBOARD_PORT: Number(process.env.DASHBOARD_PORT || 3000),
  DASHBOARD_URL: process.env.DASHBOARD_URL || '',
};
