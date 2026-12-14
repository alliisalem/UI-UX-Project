/*
 * Supabase clients:
 *  - admin: secret (service-role) key, used for database access and auth
 *    administration. It bypasses Row Level Security, so EVERY query in src/db/
 *    filters by the authenticated user's id itself (NFR-03). RLS policies in
 *    database/schema.sql are a second line of defence for direct access.
 *  - authClient(): a fresh publishable-key client per sign-in / refresh / reset
 *    request, so sessions of different users can never mix on the server.
 */
const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
module.exports = {
  admin: createClient(env.supabaseUrl, env.supabaseServiceKey, opts),
  authClient: () => createClient(env.supabaseUrl, env.supabaseAnonKey, opts),
};
