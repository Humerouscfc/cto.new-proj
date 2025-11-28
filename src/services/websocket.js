const { v4: uuidv4 } = require('uuid');

const clients = new Set();

const initializeWebSocket = (wss, redisClient) => {
  wss.on('connection', (ws) => {
    const clientId = uuidv4();
    const client = {
      id: clientId,
      ws,
      subscriptions: new Set(),
      connectedAt: new Date(),
    };

    clients.add(client);

    console.log(`WebSocket client connected: ${clientId}`);

    // Send welcome message
    ws.send(
      JSON.stringify({
        type: 'connection',
        clientId,
        message: 'Connected to earnings notifications gateway',
        timestamp: new Date().toISOString(),
      })
    );

    // Handle incoming messages
    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message);
        await handleWebSocketMessage(data, client, wss, redisClient);
      } catch (error) {
        console.error('WebSocket message error:', error);
        ws.send(
          JSON.stringify({
            type: 'error',
            error: 'Invalid message format',
          })
        );
      }
    });

    ws.on('close', () => {
      clients.delete(client);
      console.log(`WebSocket client disconnected: ${clientId}`);
    });

    ws.on('error', (error) => {
      console.error(`WebSocket error for ${clientId}:`, error);
    });
  });

  // Store reference to clients for broadcasting
  wss.clients = clients;
};

const handleWebSocketMessage = async (data, client, _wss, redisClient) => {
  const { type, payload } = data;

  switch (type) {
  case 'subscribe':
    await handleSubscribe(payload, client, redisClient);
    break;
  case 'unsubscribe':
    await handleUnsubscribe(payload, client, redisClient);
    break;
  case 'ping':
    client.ws.send(JSON.stringify({ type: 'pong' }));
    break;
  default:
    client.ws.send(
      JSON.stringify({
        type: 'error',
        error: 'Unknown message type',
      })
    );
  }
};

const handleSubscribe = async (payload, client, redisClient) => {
  const { exchange, ticker } = payload || {};

  if (!exchange || !ticker) {
    client.ws.send(
      JSON.stringify({
        type: 'error',
        error: 'Exchange and ticker are required for subscription',
      })
    );
    return;
  }

  const subscriptionKey = `${exchange}:${ticker}`;
  client.subscriptions.add(subscriptionKey);

  try {
    // Store subscription in Redis for persistence
    await redisClient.sadd(`ws_subscriptions:${client.id}`, subscriptionKey);
  } catch (error) {
    console.error('Error storing subscription in Redis:', error);
  }

  client.ws.send(
    JSON.stringify({
      type: 'subscribed',
      exchange,
      ticker,
      subscriptions: Array.from(client.subscriptions),
      timestamp: new Date().toISOString(),
    })
  );
};

const handleUnsubscribe = async (payload, client, redisClient) => {
  const { exchange, ticker } = payload || {};

  if (!exchange || !ticker) {
    client.ws.send(
      JSON.stringify({
        type: 'error',
        error: 'Exchange and ticker are required for unsubscription',
      })
    );
    return;
  }

  const subscriptionKey = `${exchange}:${ticker}`;
  client.subscriptions.delete(subscriptionKey);

  try {
    // Remove subscription from Redis
    await redisClient.srem(`ws_subscriptions:${client.id}`, subscriptionKey);
  } catch (error) {
    console.error('Error removing subscription from Redis:', error);
  }

  client.ws.send(
    JSON.stringify({
      type: 'unsubscribed',
      exchange,
      ticker,
      subscriptions: Array.from(client.subscriptions),
      timestamp: new Date().toISOString(),
    })
  );
};

const broadcastEarningsRelease = (earning, wss) => {
  const message = JSON.stringify({
    type: 'earnings_release',
    data: earning,
    timestamp: new Date().toISOString(),
  });

  const subscriptionKey = `${earning.exchange}:${earning.ticker}`;

  // Broadcast to subscribed clients
  for (const client of wss.clients) {
    if (client.subscriptions.has(subscriptionKey)) {
      client.ws.send(message);
    }
  }
};

const broadcastToAll = (message, wss) => {
  const payload = JSON.stringify({
    type: 'broadcast',
    data: message,
    timestamp: new Date().toISOString(),
  });

  for (const client of wss.clients) {
    if (client.ws.readyState === 1) {
      // OPEN state
      client.ws.send(payload);
    }
  }
};

module.exports = {
  initializeWebSocket,
  broadcastEarningsRelease,
  broadcastToAll,
};
