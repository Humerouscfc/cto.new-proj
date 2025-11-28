const express = require('express');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const {
  createWebhook,
  getWebhook,
  listWebhooks,
  updateWebhook,
  deleteWebhook,
  getWebhookDeliveries,
} = require('../services/webhookService');

module.exports = (redisClient) => {
  const router = express.Router();

  // POST /webhooks - Create a new webhook subscription
  router.post('/', async (req, res) => {
    try {
      const { url, events, name, secret } = req.body;

      if (!url || !events || !Array.isArray(events) || events.length === 0) {
        return res.status(400).json({
          error: 'URL and events array are required',
        });
      }

      // Validate URL format
      try {
        new URL(url);
      } catch (e) {
        return res.status(400).json({ error: 'Invalid URL format' });
      }

      const webhookSecret = secret || crypto.randomBytes(32).toString('hex');
      const webhookId = uuidv4();

      const webhook = await createWebhook(redisClient, {
        id: webhookId,
        url,
        events,
        name: name || `Webhook ${webhookId.slice(0, 8)}`,
        secret: webhookSecret,
        active: true,
        createdAt: new Date().toISOString(),
        deliveries: [],
      });

      res.status(201).json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      console.error('Error creating webhook:', error);
      res.status(500).json({ error: 'Failed to create webhook' });
    }
  });

  // GET /webhooks - List all webhooks
  router.get('/', async (req, res) => {
    try {
      const webhooks = await listWebhooks(redisClient);
      res.json({
        success: true,
        count: webhooks.length,
        data: webhooks,
      });
    } catch (error) {
      console.error('Error listing webhooks:', error);
      res.status(500).json({ error: 'Failed to list webhooks' });
    }
  });

  // GET /webhooks/:id - Get specific webhook
  router.get('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const webhook = await getWebhook(redisClient, id);

      if (!webhook) {
        return res.status(404).json({ error: 'Webhook not found' });
      }

      res.json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      console.error('Error fetching webhook:', error);
      res.status(500).json({ error: 'Failed to fetch webhook' });
    }
  });

  // PATCH /webhooks/:id - Update webhook
  router.patch('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      // Validate URL if provided
      if (updates.url) {
        try {
          new URL(updates.url);
        } catch (e) {
          return res.status(400).json({ error: 'Invalid URL format' });
        }
      }

      const webhook = await updateWebhook(redisClient, id, updates);

      if (!webhook) {
        return res.status(404).json({ error: 'Webhook not found' });
      }

      res.json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      console.error('Error updating webhook:', error);
      res.status(500).json({ error: 'Failed to update webhook' });
    }
  });

  // DELETE /webhooks/:id - Delete webhook
  router.delete('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const result = await deleteWebhook(redisClient, id);

      if (!result) {
        return res.status(404).json({ error: 'Webhook not found' });
      }

      res.json({
        success: true,
        message: 'Webhook deleted',
      });
    } catch (error) {
      console.error('Error deleting webhook:', error);
      res.status(500).json({ error: 'Failed to delete webhook' });
    }
  });

  // GET /webhooks/:id/deliveries - Get webhook delivery history
  router.get('/:id/deliveries', async (req, res) => {
    try {
      const { id } = req.params;
      const deliveries = await getWebhookDeliveries(redisClient, id);

      res.json({
        success: true,
        count: deliveries.length,
        data: deliveries,
      });
    } catch (error) {
      console.error('Error fetching deliveries:', error);
      res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  return router;
};
