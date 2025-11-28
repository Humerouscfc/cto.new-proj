// Mock earnings data storage - in production this would query a database
const mockEarningsData = [
  {
    id: '1',
    ticker: 'AAPL',
    exchange: 'NASDAQ',
    date: '2024-01-30',
    eps: 1.95,
    revenue: 119.64,
    beat: true,
    releaseTime: '2024-01-30T21:30:00Z',
  },
  {
    id: '2',
    ticker: 'MSFT',
    exchange: 'NASDAQ',
    date: '2024-01-30',
    eps: 3.28,
    revenue: 56.85,
    beat: true,
    releaseTime: '2024-01-30T21:30:00Z',
  },
  {
    id: '3',
    ticker: 'GOOG',
    exchange: 'NASDAQ',
    date: '2024-02-01',
    eps: 1.74,
    revenue: 88.27,
    beat: false,
    releaseTime: '2024-02-01T21:30:00Z',
  },
  {
    id: '4',
    ticker: 'TSLA',
    exchange: 'NASDAQ',
    date: '2024-01-24',
    eps: 0.71,
    revenue: 24.32,
    beat: true,
    releaseTime: '2024-01-24T21:30:00Z',
  },
];

const getEarnings = async (filters = {}) => {
  const { id, exchange, ticker, startDate, endDate } = filters;

  let results = mockEarningsData;

  if (id) {
    results = results.filter((e) => e.id === id);
  }

  if (exchange) {
    results = results.filter((e) => e.exchange === exchange);
  }

  if (ticker) {
    results = results.filter((e) => e.ticker === ticker);
  }

  if (startDate) {
    results = results.filter((e) => e.date >= startDate);
  }

  if (endDate) {
    results = results.filter((e) => e.date <= endDate);
  }

  // Simulate async operation
  return new Promise((resolve) => {
    setTimeout(() => resolve(results), 100);
  });
};

const getCachedEarnings = async (redisClient, key) => {
  try {
    const cached = await redisClient.get(key);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Cache retrieval error:', error);
  }
  return null;
};

const setCachedEarnings = async (redisClient, key, data, ttl = 300) => {
  try {
    await redisClient.setex(key, ttl, JSON.stringify(data));
  } catch (error) {
    console.error('Cache set error:', error);
  }
};

const clearEarningsCache = async (redisClient) => {
  try {
    const keys = await redisClient.keys('earnings:*');
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (error) {
    console.error('Cache clear error:', error);
  }
};

module.exports = {
  getEarnings,
  getCachedEarnings,
  setCachedEarnings,
  clearEarningsCache,
  mockEarningsData,
};
