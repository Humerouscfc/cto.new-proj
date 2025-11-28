const request = require('supertest');
const express = require('express');
const redis = require('redis');
const bodyParser = require('body-parser');
const webhookRoutes = require('../src/routes/webhooks');

describe('Webhooks API', () => {
  let app;
  let redisClient;

  beforeAll(async () => {
    // Create a mock Redis client
    redisClient = redis.createClient({
      host: 'localhost',
      port: 6379,
    });

    // Setup Express app
    app = express();
    app.use(bodyParser.json());
    app.use('/webhooks', webhookRoutes(redisClient));
  });

  afterAll(async () => {
    // Cleanup
    if (redisClient) {
      try {
        await redisClient.quit();
      } catch (e) {
        // Ignore
      }
    }
  });

  describe('POST /webhooks', () => {
    test('should create a new webhook', async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
          name: 'Test Webhook',
        })
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('url', 'https://example.com/webhook');
      expect(response.body.data).toHaveProperty('events');
      expect(response.body.data).toHaveProperty('secret');
      expect(response.body.data).toHaveProperty('active', true);
    });

    test('should reject webhook without URL', async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          events: ['earnings_release'],
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should reject webhook without events', async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should reject webhook with invalid URL', async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'not-a-valid-url',
          events: ['earnings_release'],
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should generate secret if not provided', async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
        })
        .expect(201);

      expect(response.body.data.secret).toBeTruthy();
      expect(response.body.data.secret.length).toBeGreaterThan(0);
    });
  });

  describe('GET /webhooks', () => {
    beforeEach(async () => {
      // Create test webhooks
      await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook1',
          events: ['earnings_release'],
        })
        .expect(201);

      await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook2',
          events: ['earnings_release'],
        })
        .expect(201);
    });

    test('should list all webhooks', async () => {
      const response = await request(app).get('/webhooks').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('GET /webhooks/:id', () => {
    let webhookId;

    beforeEach(async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
          name: 'Test Webhook',
        })
        .expect(201);

      webhookId = response.body.data.id;
    });

    test('should get webhook by ID', async () => {
      const response = await request(app).get(`/webhooks/${webhookId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id', webhookId);
      expect(response.body.data).toHaveProperty('name', 'Test Webhook');
    });

    test('should return 404 for non-existent webhook', async () => {
      const response = await request(app).get('/webhooks/non-existent-id').expect(404);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PATCH /webhooks/:id', () => {
    let webhookId;

    beforeEach(async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
          name: 'Test Webhook',
        })
        .expect(201);

      webhookId = response.body.data.id;
    });

    test('should update webhook', async () => {
      const response = await request(app)
        .patch(`/webhooks/${webhookId}`)
        .send({
          name: 'Updated Webhook',
          active: false,
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('name', 'Updated Webhook');
      expect(response.body.data).toHaveProperty('active', false);
    });

    test('should reject invalid URL during update', async () => {
      const response = await request(app)
        .patch(`/webhooks/${webhookId}`)
        .send({
          url: 'not-a-valid-url',
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should return 404 for non-existent webhook', async () => {
      const response = await request(app)
        .patch('/webhooks/non-existent-id')
        .send({
          name: 'Updated Name',
        })
        .expect(404);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('DELETE /webhooks/:id', () => {
    let webhookId;

    beforeEach(async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
        })
        .expect(201);

      webhookId = response.body.data.id;
    });

    test('should delete webhook', async () => {
      const response = await request(app).delete(`/webhooks/${webhookId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify it's deleted
      await request(app).get(`/webhooks/${webhookId}`).expect(404);
    });

    test('should return 404 for non-existent webhook', async () => {
      const response = await request(app).delete('/webhooks/non-existent-id').expect(404);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /webhooks/:id/deliveries', () => {
    let webhookId;

    beforeEach(async () => {
      const response = await request(app)
        .post('/webhooks')
        .send({
          url: 'https://example.com/webhook',
          events: ['earnings_release'],
        })
        .expect(201);

      webhookId = response.body.data.id;
    });

    test('should get webhook deliveries', async () => {
      const response = await request(app).get(`/webhooks/${webhookId}/deliveries`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });
});
