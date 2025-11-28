const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const redis = require('redis');
const morgan = require('morgan');
const bodyParser = require('body-parser');
require('dotenv').config();

const earningsRoutes = require('./routes/earnings');
const webhookRoutes = require('./routes/webhooks');
const { rateLimitMiddleware } = require('./middleware/rateLimit');
const { initializeWebSocket } = require('./services/websocket');
const { initializeWebhookProcessor } = require('./services/webhookProcessor');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Initialize Redis client
const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
});

redisClient.on('error', (err) => {
  console.error('Redis error:', err);
});

redisClient.on('connect', () => {
  console.log('Redis connected');
});

// Store redis client in app context
app.locals.redis = redisClient;
app.locals.wss = wss;

// Middleware
app.use(morgan('combined'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(rateLimitMiddleware);

// Routes
app.use('/earnings', earningsRoutes(redisClient, wss));
app.use('/webhooks', webhookRoutes(redisClient));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

// Initialize WebSocket handler
initializeWebSocket(wss, redisClient);

// Initialize webhook processor
initializeWebhookProcessor(redisClient);

// Error handling middleware
app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { app, server, wss, redisClient };
