require('dotenv').config();

const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}.\nOpen backend/.env and fill them in. The secret key is in Supabase → Project Settings → API Keys → Secret keys.`);
  process.exit(1);
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  mlUrl: process.env.ML_SERVICE_URL || 'http://localhost:5001',
  mlKey: process.env.ML_SERVICE_KEY || 'dev-ml-key',
  mlTimeoutMs: Number(process.env.ML_TIMEOUT_MS) || 5000,
  // Public address of the website — used in password-reset email links
  appUrl: (process.env.APP_URL || `http://localhost:${Number(process.env.PORT) || 3000}`).replace(/\/$/, ''),
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
};
