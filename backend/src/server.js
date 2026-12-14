const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`Tudie API and website running at http://localhost:${env.port}`);
  console.log(`ML service expected at ${env.mlUrl}`);
});
