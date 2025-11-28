let redisClient = null;

const initializeRateLimitRedis = (client) => {
  redisClient = client;
};

const rateLimitMiddleware = async (req, res, next) => {
  // Get client identifier (IP or user ID)
  const clientId = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';

  // Rate limit: 100 requests per minute per client
  const rateLimitKey = `ratelimit:${clientId}`;
  const rateLimitWindow = 60; // 1 minute
  const maxRequests = 100;

  try {
    // Try to get redis from app.locals if not already set
    if (!redisClient && req.app && req.app.locals && req.app.locals.redis) {
      redisClient = req.app.locals.redis;
    }

    if (!redisClient) {
      // If redis not initialized, just pass through
      return next();
    }

    const currentCount = await redisClient.incr(rateLimitKey);

    if (currentCount === 1) {
      // Set expiration on first request
      await redisClient.expire(rateLimitKey, rateLimitWindow);
    }

    if (currentCount > maxRequests) {
      return res.status(429).json({
        error: 'Too many requests',
        retryAfter: rateLimitWindow,
      });
    }

    // Add rate limit info to response headers
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', maxRequests - currentCount);
    res.setHeader('X-RateLimit-Reset', new Date(Date.now() + rateLimitWindow * 1000).toISOString());

    next();
  } catch (error) {
    console.error('Rate limit error:', error);
    next();
  }
};

module.exports = {
  rateLimitMiddleware,
  initializeRateLimitRedis,
};
