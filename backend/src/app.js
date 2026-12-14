/**
 * The Express app. Tudie follows MVC:
 *   models/       data and rules (database, Supabase Auth, ML service)
 *   controllers/  receive a request, call models, send the reply
 *   routes/       which URL goes to which controller
 *   View          the website in ../../frontend, served below
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback'); // correct client IPs for rate limiting behind a local proxy
app.use(express.json({ limit: '50kb' }));
if (env.corsOrigins.length) app.use(cors({ origin: env.corsOrigins }));

// basic security headers
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});

app.use('/api', routes);
app.use('/api', notFound);

// When the website is served by this server, always use the real API (never the browser demo)
app.get('/js/config.js', (req, res) => {
  res.type('application/javascript').set('Cache-Control', 'no-store')
    .send("window.TUDIE_CONFIG = { mode: 'api', apiBase: '/api' };\n");
});

// The same server hosts the frontend (http://localhost:3000)
app.use(express.static(path.join(__dirname, '..', '..', 'frontend'), { extensions: ['html'] }));

app.use(errorHandler);
module.exports = app;
