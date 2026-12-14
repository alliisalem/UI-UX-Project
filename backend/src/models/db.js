/**
 * The database connection every model uses (Supabase, secret key).
 * The secret key bypasses Row Level Security, so every model function that
 * reads patient data filters by the logged-in patient's id itself (NFR-03).
 */
const supabase = require('../config/supabase');

/** Unwraps a Supabase response, throwing on database errors. */
function must({ data, error }) {
  if (error) {
    const e = new Error(`Database error: ${error.message}`);
    e.dbCode = error.code;
    throw e;
  }
  return data;
}

module.exports = { db: supabase.admin, must };
