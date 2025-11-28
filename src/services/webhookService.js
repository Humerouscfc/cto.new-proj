const createWebhook = async (redisClient, webhookData) => {
  const { id } = webhookData;
  const key = `webhook:${id}`;

  // Store webhook
  await redisClient.set(key, JSON.stringify(webhookData));

  // Add to webhooks set for listing
  await redisClient.sadd('webhooks', id);

  return webhookData;
};

const getWebhook = async (redisClient, id) => {
  const key = `webhook:${id}`;
  const data = await redisClient.get(key);

  if (!data) {
    return null;
  }

  return JSON.parse(data);
};

const listWebhooks = async (redisClient) => {
  const webhookIds = await redisClient.smembers('webhooks');
  const webhooks = [];

  for (const id of webhookIds) {
    const webhook = await getWebhook(redisClient, id);
    if (webhook) {
      webhooks.push(webhook);
    }
  }

  return webhooks;
};

const updateWebhook = async (redisClient, id, updates) => {
  const webhook = await getWebhook(redisClient, id);

  if (!webhook) {
    return null;
  }

  const updated = {
    ...webhook,
    ...updates,
    id: webhook.id, // Don't allow ID change
    createdAt: webhook.createdAt, // Don't allow creation date change
    updatedAt: new Date().toISOString(),
  };

  const key = `webhook:${id}`;
  await redisClient.set(key, JSON.stringify(updated));

  return updated;
};

const deleteWebhook = async (redisClient, id) => {
  const webhook = await getWebhook(redisClient, id);

  if (!webhook) {
    return false;
  }

  const key = `webhook:${id}`;
  await redisClient.del(key);
  await redisClient.srem('webhooks', id);

  // Clean up deliveries
  await redisClient.del(`webhook_deliveries:${id}`);

  return true;
};

const addWebhookDelivery = async (redisClient, webhookId, delivery) => {
  const key = `webhook_deliveries:${webhookId}`;
  await redisClient.rpush(key, JSON.stringify(delivery));

  // Keep only last 100 deliveries
  await redisClient.ltrim(key, -100, -1);
};

const getWebhookDeliveries = async (redisClient, webhookId) => {
  const key = `webhook_deliveries:${webhookId}`;
  const deliveries = await redisClient.lrange(key, 0, -1);

  return deliveries.map((d) => JSON.parse(d));
};

module.exports = {
  createWebhook,
  getWebhook,
  listWebhooks,
  updateWebhook,
  deleteWebhook,
  addWebhookDelivery,
  getWebhookDeliveries,
};
