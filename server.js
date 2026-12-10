// Campus Club Directory - Express server.
// Serves the frontend from /public and the REST API under /api.
// In production it runs on an EC2 instance behind Nginx (port 80 -> 3000).

const path = require('path');
const express = require('express');
const config = require('./src/config');
const db = require('./src/db');
const clubsRouter = require('./src/routes/clubs');

const app = express();

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check: shows the app is running on EC2 and can reach DynamoDB.
app.get('/api/health', async (req, res) => {
  try {
    const table = await db.describeTable();
    res.json({
      status: 'ok',
      region: config.AWS_REGION,
      database: 'Amazon DynamoDB',
      table
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      region: config.AWS_REGION,
      database: 'Amazon DynamoDB',
      message: err.name || 'Could not reach DynamoDB'
    });
  }
});

app.get('/api/categories', (req, res) => {
  res.json(config.CATEGORIES);
});

app.use('/api/clubs', clubsRouter);

// Unknown API routes return JSON instead of the HTML page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// Central error handler: log the details, send a short message to the browser.
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}]`, err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(config.PORT, () => {
  console.log(
    `Campus Club Directory listening on port ${config.PORT} ` +
      `(region ${config.AWS_REGION}, table ${config.TABLE_NAME})`
  );
});
