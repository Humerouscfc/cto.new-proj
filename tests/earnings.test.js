const request = require('supertest');
const express = require('express');
const redis = require('redis');
const bodyParser = require('body-parser');
const earningsRoutes = require('../src/routes/earnings');

describe('Earnings API', () => {
  let app;
  let redisClient;
  let mockWss;

  beforeAll(async () => {
    // Create a mock Redis client
    redisClient = redis.createClient({
      host: 'localhost',
      port: 6379,
    });

    // Mock WebSocket server
    mockWss = {
      clients: new Set(),
    };

    // Setup Express app
    app = express();
    app.use(bodyParser.json());
    app.use('/earnings', earningsRoutes(redisClient, mockWss));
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

  describe('GET /earnings', () => {
    test('should return all earnings in JSON format', async () => {
      const response = await request(app)
        .get('/earnings')
        .expect(200)
        .expect('Content-Type', /json/);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    test('should filter by exchange', async () => {
      const response = await request(app).get('/earnings?exchange=NASDAQ').expect(200);

      expect(response.body.data.every((e) => e.exchange === 'NASDAQ')).toBe(true);
    });

    test('should filter by ticker', async () => {
      const response = await request(app).get('/earnings?ticker=AAPL').expect(200);

      expect(response.body.data.every((e) => e.ticker === 'AAPL')).toBe(true);
    });

    test('should filter by date range', async () => {
      const response = await request(app)
        .get('/earnings?startDate=2024-01-25&endDate=2024-01-31')
        .expect(200);

      expect(
        response.body.data.every((e) => e.date >= '2024-01-25' && e.date <= '2024-01-31')
      ).toBe(true);
    });

    test('should combine multiple filters', async () => {
      const response = await request(app)
        .get('/earnings?exchange=NASDAQ&ticker=AAPL&startDate=2024-01-01')
        .expect(200);

      expect(
        response.body.data.every(
          (e) => e.exchange === 'NASDAQ' && e.ticker === 'AAPL' && e.date >= '2024-01-01'
        )
      ).toBe(true);
    });
  });

  describe('GET /earnings/:id', () => {
    test('should return specific earning by ID', async () => {
      const response = await request(app).get('/earnings/1').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id', '1');
      expect(response.body.data).toHaveProperty('ticker', 'AAPL');
    });

    test('should return 404 for non-existent ID', async () => {
      const response = await request(app).get('/earnings/99999').expect(404);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('CSV Export', () => {
    test('should export earnings as CSV', async () => {
      const response = await request(app)
        .get('/earnings?format=csv')
        .expect(200)
        .expect('Content-Type', /text\/csv/);

      expect(response.text).toBeTruthy();
      expect(response.text).toContain('Ticker');
      expect(response.text).toContain('Exchange');
      expect(response.text).toContain('AAPL');
    });

    test('should have correct CSV headers', async () => {
      const response = await request(app).get('/earnings?format=csv').expect(200);

      const lines = response.text.split('\n');
      const headers = lines[0];

      expect(headers).toContain('ID');
      expect(headers).toContain('Ticker');
      expect(headers).toContain('Exchange');
      expect(headers).toContain('Date');
      expect(headers).toContain('EPS');
      expect(headers).toContain('Revenue');
    });

    test('should filter CSV export', async () => {
      const response = await request(app).get('/earnings?format=csv&ticker=AAPL').expect(200);

      const lines = response.text.split('\n').filter((l) => l.trim());
      // First line is headers, others are data
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(response.text).toContain('AAPL');
    });
  });

  describe('Caching', () => {
    test('should cache results', async () => {
      // First request
      const response1 = await request(app).get('/earnings?ticker=MSFT').expect(200);

      // Second request should be from cache
      const response2 = await request(app).get('/earnings?ticker=MSFT').expect(200);

      expect(response1.body).toEqual(response2.body);
    });

    test('should have different cache for different filters', async () => {
      const response1 = await request(app).get('/earnings?ticker=AAPL').expect(200);

      const response2 = await request(app).get('/earnings?ticker=MSFT').expect(200);

      expect(response1.body.data[0].ticker).toBe('AAPL');
      expect(response2.body.data[0].ticker).toBe('MSFT');
    });
  });
});
