const express = require('express');
const { stringify } = require('csv');
const {
  getEarnings,
  getCachedEarnings,
  setCachedEarnings,
} = require('../services/earningsService');

module.exports = (redisClient, _wss) => {
  const router = express.Router();

  // GET /earnings - Query earnings with filters
  router.get('/', async (req, res) => {
    try {
      const { exchange, ticker, startDate, endDate, format = 'json' } = req.query;

      // Build cache key
      const cacheKey = `earnings:${exchange || '*'}:${ticker || '*'}:${startDate || '*'}:${endDate || '*'}`;

      // Try to get from cache
      let earnings = await getCachedEarnings(redisClient, cacheKey);

      if (!earnings) {
        // Fetch from data source
        earnings = await getEarnings({
          exchange,
          ticker,
          startDate,
          endDate,
        });

        // Cache for 5 minutes
        await setCachedEarnings(redisClient, cacheKey, earnings, 300);
      }

      // Return based on format
      if (format === 'csv') {
        return res.csv(earnings);
      }

      res.json({
        success: true,
        count: earnings.length,
        data: earnings,
      });
    } catch (error) {
      console.error('Error fetching earnings:', error);
      res.status(500).json({ error: 'Failed to fetch earnings' });
    }
  });

  // GET /earnings/:id - Get specific earning entry
  router.get('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const cacheKey = `earnings:id:${id}`;

      let earning = await getCachedEarnings(redisClient, cacheKey);

      if (!earning) {
        // Fetch from data source
        const earnings = await getEarnings({ id });
        earning = earnings[0];

        if (!earning) {
          return res.status(404).json({ error: 'Earning not found' });
        }

        // Cache for 10 minutes
        await setCachedEarnings(redisClient, cacheKey, earning, 600);
      }

      res.json({
        success: true,
        data: earning,
      });
    } catch (error) {
      console.error('Error fetching earning:', error);
      res.status(500).json({ error: 'Failed to fetch earning' });
    }
  });

  // Middleware to handle CSV response
  router.use((req, res, next) => {
    res.csv = function (data) {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="earnings.csv"');

      const records = Array.isArray(data) ? data : [data];

      stringify(
        records,
        {
          header: true,
          columns: getCSVColumns(),
        },
        (err, csvData) => {
          if (err) {
            res.status(500).json({ error: 'CSV generation failed' });
            return;
          }
          res.send(csvData);
        }
      );
    };
    next();
  });

  return router;
};

const getCSVColumns = () => {
  return [
    { key: 'id', header: 'ID' },
    { key: 'ticker', header: 'Ticker' },
    { key: 'exchange', header: 'Exchange' },
    { key: 'date', header: 'Date' },
    { key: 'eps', header: 'EPS' },
    { key: 'revenue', header: 'Revenue' },
    { key: 'beat', header: 'Beat Estimate' },
  ];
};
