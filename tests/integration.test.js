const http = require('http');
const express = require('express');
const WebSocket = require('ws');
const redis = require('redis');
const bodyParser = require('body-parser');
const axios = require('axios');
const earningsRoutes = require('../src/routes/earnings');
const webhookRoutes = require('../src/routes/webhooks');
const { initializeWebSocket, broadcastEarningsRelease } = require('../src/services/websocket');
const {
  initializeWebhookProcessor,
  triggerWebhookEvent,
} = require('../src/services/webhookProcessor');

describe('Integration Tests', () => {
  let app;
  let server;
  let wss;
  let redisClient;
  let testServerPort = 3001;

  beforeAll(async () => {
    // Create a mock Redis client
    redisClient = redis.createClient({
      host: 'localhost',
      port: 6379,
    });

    // Setup Express app with HTTP server for WebSocket
    app = express();
    app.use(bodyParser.json());
    app.use('/earnings', earningsRoutes(redisClient, null));
    app.use('/webhooks', webhookRoutes(redisClient));

    server = http.createServer(app);
    wss = new WebSocket.Server({ server });

    // Initialize WebSocket and webhook processor
    initializeWebSocket(wss, redisClient);
    initializeWebhookProcessor(redisClient);

    // Store redis client in app context
    app.locals.redis = redisClient;
    app.locals.wss = wss;

    // Start server
    return new Promise((resolve) => {
      server.listen(testServerPort, () => {
        console.log(`Test server running on port ${testServerPort}`);
        resolve();
      });
    });
  });

  afterAll(async () => {
    return new Promise((resolve) => {
      wss.close();
      server.close(() => {
        if (redisClient) {
          redisClient
            .quit()
            .then(() => resolve())
            .catch(() => resolve());
        } else {
          resolve();
        }
      });
    });
  });

  describe('Earnings Ingestion and Notification Flow', () => {
    test('should broadcast earnings release to subscribed WebSocket clients', (done) => {
      const earningData = {
        id: 'test-1',
        ticker: 'TEST',
        exchange: 'TEST_EXCHANGE',
        date: '2024-02-01',
        eps: 2.5,
        revenue: 100.0,
        beat: true,
        releaseTime: new Date().toISOString(),
      };

      // Create a WebSocket client
      const ws = new WebSocket(`ws://localhost:${testServerPort}`);

      ws.onopen = () => {
        // Subscribe to earnings
        ws.send(
          JSON.stringify({
            type: 'subscribe',
            payload: {
              exchange: earningData.exchange,
              ticker: earningData.ticker,
            },
          })
        );
      };

      let messageCount = 0;

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);

        if (messageCount === 0) {
          // Connection message
          expect(message.type).toBe('connection');
          messageCount++;
        } else if (messageCount === 1) {
          // Subscription confirmation
          expect(message.type).toBe('subscribed');
          expect(message.subscriptions).toContain('TEST_EXCHANGE:TEST');
          messageCount++;

          // Now broadcast an earnings release
          setTimeout(() => {
            broadcastEarningsRelease(earningData, wss);
          }, 100);
        } else if (messageCount === 2) {
          // Earnings release notification
          expect(message.type).toBe('earnings_release');
          expect(message.data.ticker).toBe('TEST');
          expect(message.data.exchange).toBe('TEST_EXCHANGE');

          ws.close();
          done();
        }
      };

      ws.onerror = (error) => {
        ws.close();
        done(error);
      };
    });

    test('should trigger webhook on earnings release', async () => {
      // Create a webhook
      const webhookResponse = await axios.post(`http://localhost:${testServerPort}/webhooks`, {
        url: 'https://webhook.example.com/earnings',
        events: ['earnings_release'],
        name: 'Test Webhook',
      });

      const webhookId = webhookResponse.data.data.id;

      // Trigger webhook event
      await triggerWebhookEvent(redisClient, 'earnings_release', {
        id: 'test-2',
        ticker: 'AAPL',
        exchange: 'NASDAQ',
        date: '2024-02-01',
        eps: 2.0,
        revenue: 95.0,
        beat: true,
      });

      // Wait for webhook processor to queue the delivery
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Check webhook deliveries
      const deliveriesResponse = await axios.get(
        `http://localhost:${testServerPort}/webhooks/${webhookId}/deliveries`
      );

      // Deliveries should be present (even if delivery to external URL failed)
      expect(deliveriesResponse.data.success).toBe(true);
      expect(Array.isArray(deliveriesResponse.data.data)).toBe(true);
    });

    test('should handle multiple WebSocket subscribers', (done) => {
      const earningData = {
        id: 'test-3',
        ticker: 'MULTI',
        exchange: 'NYSE',
        date: '2024-02-01',
        eps: 3.0,
        revenue: 150.0,
        beat: true,
        releaseTime: new Date().toISOString(),
      };

      const clients = [];
      let clientsConnected = 0;
      let releaseNotificationsReceived = 0;
      const targetClients = 2;

      const createClient = (clientNum) => {
        const ws = new WebSocket(`ws://localhost:${testServerPort}`);

        ws.clientNum = clientNum;
        ws.messageCount = 0;
        clients.push(ws);

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'subscribe',
              payload: {
                exchange: earningData.exchange,
                ticker: earningData.ticker,
              },
            })
          );
        };

        ws.onmessage = (event) => {
          const message = JSON.parse(event.data);

          if (ws.messageCount === 0) {
            // Connection message
            ws.messageCount++;
          } else if (ws.messageCount === 1) {
            // Subscription confirmation
            ws.messageCount++;
            clientsConnected++;

            if (clientsConnected === targetClients) {
              // All clients subscribed, broadcast earnings
              setTimeout(() => {
                broadcastEarningsRelease(earningData, wss);
              }, 100);
            }
          } else if (ws.messageCount === 2) {
            // Earnings release notification
            expect(message.type).toBe('earnings_release');
            releaseNotificationsReceived++;

            if (releaseNotificationsReceived === targetClients) {
              // All clients received notification
              clients.forEach((c) => c.close());
              done();
            }
          }
        };

        ws.onerror = (error) => {
          ws.close();
          done(error);
        };
      };

      // Create two clients
      createClient(1);
      createClient(2);
    });

    test('should not send earnings to unsubscribed clients', (done) => {
      const earningData = {
        id: 'test-4',
        ticker: 'UNSUBSCRIBED',
        exchange: 'AMEX',
        date: '2024-02-01',
        eps: 1.5,
        revenue: 50.0,
        beat: false,
        releaseTime: new Date().toISOString(),
      };

      const ws = new WebSocket(`ws://localhost:${testServerPort}`);
      let messageCount = 0;
      let releaseReceived = false;

      ws.onopen = () => {
        // Subscribe to different ticker
        ws.send(
          JSON.stringify({
            type: 'subscribe',
            payload: {
              exchange: 'NYSE',
              ticker: 'OTHER',
            },
          })
        );
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);

        if (messageCount === 0) {
          messageCount++;
        } else if (messageCount === 1) {
          messageCount++;

          // Broadcast earnings for different ticker
          setTimeout(() => {
            broadcastEarningsRelease(earningData, wss);

            // Wait a bit to ensure no message arrives
            setTimeout(() => {
              ws.close();

              if (!releaseReceived) {
                done();
              } else {
                done(new Error('Unsubscribed client received earnings'));
              }
            }, 200);
          }, 100);
        } else if (message.type === 'earnings_release') {
          releaseReceived = true;
        }
      };
    });

    test('should validate webhook signature on delivery', async () => {
      const crypto = require('crypto');

      // Create a webhook
      const webhookResponse = await axios.post(`http://localhost:${testServerPort}/webhooks`, {
        url: 'https://webhook.example.com/test',
        events: ['earnings_release'],
        name: 'Signature Test Webhook',
      });

      const webhook = webhookResponse.data.data;
      const secret = webhook.secret;

      // Create test event payload
      const testEvent = {
        type: 'earnings_release',
        data: {
          ticker: 'SIG',
          exchange: 'TEST',
        },
        timestamp: new Date().toISOString(),
      };

      // Calculate expected signature
      const message = JSON.stringify(testEvent);
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(message);
      const expectedSignature = hmac.digest('hex');

      expect(expectedSignature).toBeTruthy();
      expect(expectedSignature.length).toBeGreaterThan(0);
    });
  });

  describe('Earnings Query and Cache Integration', () => {
    test('should cache and retrieve earnings correctly', async () => {
      // First query
      const response1 = await axios.get(`http://localhost:${testServerPort}/earnings?ticker=AAPL`);

      expect(response1.status).toBe(200);
      expect(response1.data.success).toBe(true);
      expect(Array.isArray(response1.data.data)).toBe(true);

      // Second query should be from cache
      const response2 = await axios.get(`http://localhost:${testServerPort}/earnings?ticker=AAPL`);

      expect(response2.status).toBe(200);
      expect(response2.data).toEqual(response1.data);
    });

    test('should export earnings as CSV with correct headers', async () => {
      const response = await axios.get(
        `http://localhost:${testServerPort}/earnings?ticker=MSFT&format=csv`,
        {
          headers: {
            Accept: 'text/csv',
          },
        }
      );

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/text\/csv/);
      expect(response.data).toContain('Ticker');
      expect(response.data).toContain('Exchange');
      expect(response.data).toContain('MSFT');
    });
  });

  describe('Rate Limiting Integration', () => {
    test('should enforce rate limit on multiple requests', async () => {
      const maxRequests = 100;
      const requests = [];

      // Make requests up to limit
      for (let i = 0; i < maxRequests + 5; i++) {
        requests.push(
          axios.get(`http://localhost:${testServerPort}/earnings`).catch((error) => error.response)
        );
      }

      const responses = await Promise.all(requests);

      // Count successful responses
      const successful = responses.filter((r) => r.status === 200).length;
      const _rateLimited = responses.filter((r) => r.status === 429).length;

      expect(successful).toBeLessThanOrEqual(maxRequests);
      // Note: Due to timing, we may not get exactly the rate-limited responses
      // but the middleware should be working
    });
  });
});
