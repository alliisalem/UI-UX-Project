/*
 * Creates (or promotes) a Tudie administrator.
 *
 *   npm run create-admin -- --email you@example.com --name "Your Name" --password "Str0ngPass!"
 *
 * If the email already has a Tudie account, it is promoted to admin and the
 * password is left unchanged. Needs the secret key in backend/.env.
 */
const Account = require('../src/models/account.model');
const Auth = require('../src/models/auth.model');
const { db } = require('../src/models/db');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const email = Account.normaliseEmail(args.email);
const name = String(args.name || '').trim();
const password = args.password;

function fail(msg) { console.error(`✗ ${msg}`); process.exit(1); }

(async () => {
  if (!Account.EMAIL.test(email)) fail('Give a valid --email');
  if (name.length < 2) fail('Give a --name (at least 2 characters)');

  const existing = await Account.findByEmail(email);
  let id = existing && existing.account_id;
  if (!id) {
    const pwErr = Account.passwordError(password);
    if (pwErr) fail(`--password: ${pwErr}`);
    try { id = await Auth.createLogin(email, password); } catch (e) { fail(`Supabase Auth: ${e.message}`); }
    console.log(`✓ Created login for ${email}`);
  } else {
    console.log(`• ${email} already has an account — promoting it to administrator`);
  }
  try {
    await Account.createAdmin({ account_id: id, email, full_name: name });
  } catch (e) {
    if (!existing) await Auth.deleteLogin(id);
    fail(`Database: ${e.message}`);
  }
  await db.from('model').update({ created_by_admin_id: id }).is('created_by_admin_id', null);
  console.log(`✓ ${email} is an administrator. Log in at http://localhost:${process.env.PORT || 3000}/login.html`);
})().catch((e) => fail(e.message));
