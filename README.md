# Earnings API

A comprehensive REST API for querying earnings data with WebSocket notifications and webhook integrations.

## Features

- **REST Endpoints**: Query earnings with filtering (exchange, ticker, date range)
- **JSON & CSV Export**: Return earnings data in JSON format or CSV export
- **Redis Caching**: Cache hot queries for improved performance
- **Rate Limiting**: Express middleware to limit requests (100/minute per client)
- **WebSocket Gateway**: Real-time notifications for earnings releases
- **Webhook System**: Subscribe to events with secure delivery and retries
- **Signature Headers**: HMAC-SHA256 signatures for webhook authenticity
- **Delivery History**: Track webhook delivery attempts and status

## Getting Started

### Installation

```bash
npm install
```

### Environment Setup

Create a `.env` file in the root directory:

```env
PORT=3000
REDIS_HOST=localhost
REDIS_PORT=6379
NODE_ENV=development
```

### Running the Server

```bash
npm start
```

Or with auto-reload during development:

```bash
npm run dev
```

### Running Tests

```bash
npm test
```

## API Documentation

### Earnings Endpoints

#### GET /earnings

Query earnings data with optional filters.

**Query Parameters:**
- `exchange` (optional): Stock exchange (e.g., NASDAQ, NYSE)
- `ticker` (optional): Stock ticker symbol (e.g., AAPL, MSFT)
- `startDate` (optional): Start date in YYYY-MM-DD format
- `endDate` (optional): End date in YYYY-MM-DD format
- `format` (optional): Response format - `json` (default) or `csv`

**Response (JSON):**
```json
{
  "success": true,
  "count": 4,
  "data": [
    {
      "id": "1",
      "ticker": "AAPL",
      "exchange": "NASDAQ",
      "date": "2024-01-30",
      "eps": 1.95,
      "revenue": 119.64,
      "beat": true,
      "releaseTime": "2024-01-30T21:30:00Z"
    }
  ]
}
```

**Examples:**

Get all earnings:
```bash
curl http://localhost:3000/earnings
```

Filter by exchange and ticker:
```bash
curl "http://localhost:3000/earnings?exchange=NASDAQ&ticker=AAPL"
```

Filter by date range:
```bash
curl "http://localhost:3000/earnings?startDate=2024-01-01&endDate=2024-02-01"
```

Export as CSV:
```bash
curl "http://localhost:3000/earnings?format=csv" > earnings.csv
```

#### GET /earnings/:id

Get a specific earnings entry by ID.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "1",
    "ticker": "AAPL",
    "exchange": "NASDAQ",
    "date": "2024-01-30",
    "eps": 1.95,
    "revenue": 119.64,
    "beat": true,
    "releaseTime": "2024-01-30T21:30:00Z"
  }
}
```

### Webhook Endpoints

#### POST /webhooks

Create a new webhook subscription.

**Request Body:**
```json
{
  "url": "https://example.com/webhook",
  "events": ["earnings_release"],
  "name": "My Webhook",
  "secret": "custom-secret-optional"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "url": "https://example.com/webhook",
    "events": ["earnings_release"],
    "name": "My Webhook",
    "secret": "auto-generated-secret",
    "active": true,
    "createdAt": "2024-01-30T21:30:00Z"
  }
}
```

#### GET /webhooks

List all webhooks.

**Response:**
```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "url": "https://example.com/webhook1",
      "events": ["earnings_release"],
      "name": "Webhook 1",
      "active": true,
      "createdAt": "2024-01-30T21:30:00Z"
    }
  ]
}
```

#### GET /webhooks/:id

Get a specific webhook.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "url": "https://example.com/webhook",
    "events": ["earnings_release"],
    "name": "My Webhook",
    "active": true,
    "createdAt": "2024-01-30T21:30:00Z"
  }
}
```

#### PATCH /webhooks/:id

Update a webhook.

**Request Body:**
```json
{
  "name": "Updated Webhook",
  "url": "https://example.com/webhook-new",
  "events": ["earnings_release", "earnings_update"],
  "active": false
}
```

**Response:** Updated webhook object

#### DELETE /webhooks/:id

Delete a webhook.

**Response:**
```json
{
  "success": true,
  "message": "Webhook deleted"
}
```

#### GET /webhooks/:id/deliveries

Get delivery history for a webhook.

**Response:**
```json
{
  "success": true,
  "count": 5,
  "data": [
    {
      "id": "abc123def456",
      "webhookId": "550e8400-e29b-41d4-a716-446655440000",
      "status": "delivered",
      "attempts": 1,
      "responseStatus": 200,
      "createdAt": "2024-01-30T21:30:00Z",
      "lastAttempt": "2024-01-30T21:30:01Z"
    }
  ]
}
```

### WebSocket Endpoint

Connect to WebSocket gateway at `ws://localhost:3000`

#### Subscribe to Earnings Updates

```javascript
const ws = new WebSocket('ws://localhost:3000');

ws.onopen = () => {
  // Subscribe to AAPL earnings
  ws.send(JSON.stringify({
    type: 'subscribe',
    payload: {
      exchange: 'NASDAQ',
      ticker: 'AAPL'
    }
  }));
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log(message);
};
```

#### Message Types

**Connection Message:**
```json
{
  "type": "connection",
  "clientId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Connected to earnings notifications gateway",
  "timestamp": "2024-01-30T21:30:00Z"
}
```

**Subscription Confirmation:**
```json
{
  "type": "subscribed",
  "exchange": "NASDAQ",
  "ticker": "AAPL",
  "subscriptions": ["NASDAQ:AAPL"],
  "timestamp": "2024-01-30T21:30:00Z"
}
```

**Earnings Release:**
```json
{
  "type": "earnings_release",
  "data": {
    "id": "1",
    "ticker": "AAPL",
    "exchange": "NASDAQ",
    "date": "2024-01-30",
    "eps": 1.95,
    "revenue": 119.64,
    "beat": true,
    "releaseTime": "2024-01-30T21:30:00Z"
  },
  "timestamp": "2024-01-30T21:30:00Z"
}
```

#### Unsubscribe

```javascript
ws.send(JSON.stringify({
  type: 'unsubscribe',
  payload: {
    exchange: 'NASDAQ',
    ticker: 'AAPL'
  }
}));
```

## Webhook Delivery

### Webhook Payload Format

When an earnings event is released, webhooks receive:

```json
{
  "type": "earnings_release",
  "data": {
    "id": "1",
    "ticker": "AAPL",
    "exchange": "NASDAQ",
    "date": "2024-01-30",
    "eps": 1.95,
    "revenue": 119.64,
    "beat": true,
    "releaseTime": "2024-01-30T21:30:00Z"
  },
  "timestamp": "2024-01-30T21:30:00Z"
}
```

### Webhook Headers

Every webhook delivery includes:

- `X-Webhook-Signature`: HMAC-SHA256 signature for verification
- `X-Webhook-ID`: Unique webhook identifier
- `X-Delivery-ID`: Unique delivery attempt identifier
- `Content-Type`: application/json

### Webhook Signature Verification

To verify webhook authenticity:

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const message = JSON.stringify(payload);
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(message);
  const expectedSignature = hmac.digest('hex');
  return signature === expectedSignature;
}
```

### Delivery Retry Policy

- Initial delivery attempted immediately
- Retry 1: 1 second delay
- Retry 2: 5 seconds delay
- Retry 3: 30 seconds delay
- Failed after all retries

## Rate Limiting

The API implements rate limiting:

- **Limit**: 100 requests per minute per client
- **Header**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
- **Status**: 429 Too Many Requests when exceeded

## Caching Strategy

- **Hot queries cached**: Query results cached for 5 minutes
- **Cache key**: Constructed from filters (exchange, ticker, dates)
- **Cache storage**: Redis
- **TTL**: 300 seconds (5 minutes) for list queries, 600 seconds for individual records

## Error Responses

### 400 Bad Request
```json
{
  "error": "Invalid request parameters"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 429 Too Many Requests
```json
{
  "error": "Too many requests",
  "retryAfter": 60
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error"
}
```

## Development

### Project Structure

```
├── src/
│   ├── index.js                 # Main application entry point
│   ├── routes/
│   │   ├── earnings.js         # Earnings endpoints
│   │   └── webhooks.js         # Webhook endpoints
│   ├── services/
│   │   ├── earningsService.js  # Earnings data logic
│   │   ├── websocket.js        # WebSocket gateway
│   │   ├── webhookService.js   # Webhook storage
│   │   └── webhookProcessor.js # Webhook delivery
│   └── middleware/
│       └── rateLimit.js        # Rate limiting middleware
├── tests/
│   ├── earnings.test.js        # Earnings API tests
│   └── webhooks.test.js        # Webhooks API tests
├── package.json
└── README.md
```

### Testing

Tests cover:
- Earnings query filtering
- CSV export functionality
- Caching behavior
- Webhook CRUD operations
- Webhook delivery tracking

Run tests with:
```bash
npm test
```

## Notification Workflow

1. **Event Trigger**: New earnings release ingested
2. **WebSocket Broadcasting**: Connected clients subscribed to ticker receive update
3. **Webhook Processing**: 
   - Event queued for delivery
   - Webhooks matching event type enqueued
   - Background processor attempts delivery
   - Retries on failure with exponential backoff
   - Signature included for verification
   - Delivery logged to history

## License

ISC
