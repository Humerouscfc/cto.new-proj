const crypto = require('crypto');
const axios = require('axios');
const { listWebhooks, addWebhookDelivery } = require('./webhookService');

const RETRY_DELAYS = [1000, 5000, 30000]; // 1s, 5s, 30s
const MAX_RETRIES = RETRY_DELAYS.length;

const initializeWebhookProcessor = (redisClient) => {
  // Process pending webhook deliveries every 10 seconds
  setInterval(() => {
    processPendingDeliveries(redisClient);
  }, 10000);
};

const deliverWebhookEvent = async (redisClient, webhookId, event) => {
  const delivery = {
    id: crypto.randomBytes(16).toString('hex'),
    webhookId,
    event,
    attempts: 0,
    lastAttempt: null,
    nextRetry: Date.now(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  // Queue delivery in Redis
  await redisClient.rpush('webhook_delivery_queue', JSON.stringify(delivery));

  return delivery;
};

const processPendingDeliveries = async (redisClient) => {
  const queueKey = 'webhook_delivery_queue';

  try {
    const length = await redisClient.llen(queueKey);

    for (let i = 0; i < length; i++) {
      const deliveryJson = await redisClient.lindex(queueKey, 0);

      if (!deliveryJson) {
        break;
      }

      const delivery = JSON.parse(deliveryJson);

      if (delivery.nextRetry > Date.now()) {
        // Not ready for retry yet
        break;
      }

      // Try to deliver
      const success = await attemptWebhookDelivery(redisClient, delivery);

      if (success) {
        // Remove from queue
        await redisClient.lpop(queueKey);
      } else {
        // Check if we should retry
        if (delivery.attempts < MAX_RETRIES) {
          delivery.attempts += 1;
          delivery.lastAttempt = new Date().toISOString();
          delivery.nextRetry = Date.now() + RETRY_DELAYS[delivery.attempts - 1];
          delivery.status = `pending_retry_${delivery.attempts}`;

          // Update in queue
          await redisClient.lset(queueKey, 0, JSON.stringify(delivery));
        } else {
          // Failed after all retries
          delivery.status = 'failed';
          delivery.lastAttempt = new Date().toISOString();

          // Log delivery
          await addWebhookDelivery(redisClient, delivery.webhookId, delivery);

          // Remove from queue
          await redisClient.lpop(queueKey);
        }
      }
    }
  } catch (error) {
    console.error('Error processing webhook deliveries:', error);
  }
};

const attemptWebhookDelivery = async (redisClient, delivery) => {
  try {
    const webhook = await redisClient.get(`webhook:${delivery.webhookId}`);

    if (!webhook) {
      return true; // Skip if webhook doesn't exist
    }

    const webhookData = JSON.parse(webhook);

    if (!webhookData.active) {
      return true; // Skip if webhook is inactive
    }

    // Create signature
    const signature = createSignature(delivery.event, webhookData.secret);

    // Attempt delivery
    const response = await axios.post(webhookData.url, delivery.event, {
      headers: {
        'X-Webhook-Signature': signature,
        'X-Webhook-ID': delivery.webhookId,
        'X-Delivery-ID': delivery.id,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    // Mark as delivered
    delivery.status = 'delivered';
    delivery.lastAttempt = new Date().toISOString();
    delivery.responseStatus = response.status;

    // Log delivery
    await addWebhookDelivery(redisClient, delivery.webhookId, delivery);

    return true;
  } catch (error) {
    console.error('Webhook delivery failed:', error.message);
    delivery.error = error.message;
    return false;
  }
};

const createSignature = (payload, secret) => {
  const message = JSON.stringify(payload);
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(message);
  return hmac.digest('hex');
};

const triggerWebhookEvent = async (redisClient, eventType, eventData) => {
  const webhooks = await listWebhooks(redisClient);

  for (const webhook of webhooks) {
    if (webhook.active && webhook.events.includes(eventType)) {
      await deliverWebhookEvent(redisClient, webhook.id, {
        type: eventType,
        data: eventData,
        timestamp: new Date().toISOString(),
      });
    }
  }
};

module.exports = {
  initializeWebhookProcessor,
  deliverWebhookEvent,
  triggerWebhookEvent,
  createSignature,
};
