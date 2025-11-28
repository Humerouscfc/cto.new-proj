# API Documentation - Response Formats and Notification Workflows

## Response Format Specification

### Standard Success Response

All successful API responses follow a consistent format:

```json
{
  "success": true,
  "data": {},
  "count": null
}
```

#### Fields:
- `success` (boolean): Indicates whether the request was successful
- `data` (object|array): The response payload
- `count` (number, optional): Number of items in array response

### Standard Error Response

All error responses follow this format:

```json
{
  "error": "Error message describing what went wrong"
}
```

#### Standard HTTP Status Codes:
- `200 OK`: Successful GET/POST request
- `201 Created`: Resource created successfully
- `400 Bad Request`: Invalid parameters or malformed request
- `404 Not Found`: Requested resource doesn't exist
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Server-side error

---

## Earnings API Response Formats

### Earnings Object Structure

```json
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
```

#### Fields:
- `id` (string): Unique identifier for the earnings record
- `ticker` (string): Stock ticker symbol (e.g., AAPL, MSFT)
- `exchange` (string): Stock exchange (e.g., NASDAQ, NYSE)
- `date` (string): Earnings release date in YYYY-MM-DD format
- `eps` (number): Earnings per share
- `revenue` (number): Revenue in billions
- `beat` (boolean): Whether earnings beat estimates
- `releaseTime` (string): ISO 8601 timestamp of earnings release

### GET /earnings - List Earnings

**Successful Response (200 OK):**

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
    },
    {
      "id": "2",
      "ticker": "MSFT",
      "exchange": "NASDAQ",
      "date": "2024-01-30",
      "eps": 3.28,
      "revenue": 56.85,
      "beat": true,
      "releaseTime": "2024-01-30T21:30:00Z"
    }
  ]
}
```

**With Rate Limit Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 2024-01-30T21:35:00Z
```

**Rate Limited Response (429):**
```json
{
  "error": "Too many requests",
  "retryAfter": 60
}
```

### GET /earnings/:id - Get Single Earning

**Successful Response (200 OK):**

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

**Not Found Response (404):**
```json
{
  "error": "Earning not found"
}
```

### GET /earnings?format=csv - CSV Export

**Response Headers:**
```
Content-Type: text/csv
Content-Disposition: attachment; filename="earnings.csv"
```

**CSV Content:**
```csv
ID,Ticker,Exchange,Date,EPS,Revenue,Beat Estimate
1,AAPL,NASDAQ,2024-01-30,1.95,119.64,true
2,MSFT,NASDAQ,2024-01-30,3.28,56.85,true
3,GOOG,NASDAQ,2024-02-01,1.74,88.27,false
```

---

## Webhook API Response Formats

### Webhook Object Structure

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "url": "https://example.com/webhook",
  "events": ["earnings_release"],
  "name": "My Webhook",
  "secret": "auto-generated-or-provided-secret",
  "active": true,
  "createdAt": "2024-01-30T21:30:00Z",
  "updatedAt": "2024-01-30T22:00:00Z"
}
```

#### Fields:
- `id` (string): UUID of the webhook
- `url` (string): HTTPS URL to receive webhook events
- `events` (array): List of event types to subscribe to
- `name` (string): Human-readable name for the webhook
- `secret` (string): HMAC secret for signature verification
- `active` (boolean): Whether the webhook is active
- `createdAt` (string): ISO 8601 timestamp of creation
- `updatedAt` (string, optional): ISO 8601 timestamp of last update

### POST /webhooks - Create Webhook

**Request Body:**
```json
{
  "url": "https://example.com/webhook",
  "events": ["earnings_release"],
  "name": "My Webhook",
  "secret": "optional-custom-secret"
}
```

**Successful Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "url": "https://example.com/webhook",
    "events": ["earnings_release"],
    "name": "My Webhook",
    "secret": "auto-generated-secret-if-not-provided",
    "active": true,
    "createdAt": "2024-01-30T21:30:00Z"
  }
}
```

**Bad Request Response (400):**
```json
{
  "error": "URL and events array are required"
}
```

### GET /webhooks - List Webhooks

**Successful Response (200 OK):**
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
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "url": "https://example.com/webhook2",
      "events": ["earnings_release", "earnings_update"],
      "name": "Webhook 2",
      "active": true,
      "createdAt": "2024-01-30T22:00:00Z"
    }
  ]
}
```

### GET /webhooks/:id - Get Webhook

**Successful Response (200 OK):**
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

### PATCH /webhooks/:id - Update Webhook

**Request Body:**
```json
{
  "name": "Updated Webhook Name",
  "url": "https://example.com/webhook-new",
  "events": ["earnings_release", "earnings_update"],
  "active": false
}
```

**Successful Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "url": "https://example.com/webhook-new",
    "events": ["earnings_release", "earnings_update"],
    "name": "Updated Webhook Name",
    "active": false,
    "createdAt": "2024-01-30T21:30:00Z",
    "updatedAt": "2024-01-30T22:30:00Z"
  }
}
```

### DELETE /webhooks/:id - Delete Webhook

**Successful Response (200 OK):**
```json
{
  "success": true,
  "message": "Webhook deleted"
}
```

### GET /webhooks/:id/deliveries - Webhook Delivery History

**Delivery Object Structure:**
```json
{
  "id": "abc123def456",
  "webhookId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "delivered",
  "attempts": 1,
  "responseStatus": 200,
  "error": null,
  "createdAt": "2024-01-30T21:30:00Z",
  "lastAttempt": "2024-01-30T21:30:01Z"
}
```

**Status Values:**
- `delivered`: Successfully delivered on first attempt
- `pending`: Awaiting first delivery attempt
- `pending_retry_1`: Awaiting first retry
- `pending_retry_2`: Awaiting second retry
- `pending_retry_3`: Awaiting third retry
- `failed`: Failed after all retry attempts

**Successful Response (200 OK):**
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
    },
    {
      "id": "xyz789uvw456",
      "webhookId": "550e8400-e29b-41d4-a716-446655440000",
      "status": "failed",
      "attempts": 3,
      "error": "Connection refused",
      "createdAt": "2024-01-30T21:35:00Z",
      "lastAttempt": "2024-01-30T21:35:35Z"
    }
  ]
}
```

---

## Webhook Delivery Payload Format

When a webhook is triggered, it receives the following payload:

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
  "timestamp": "2024-01-30T21:30:00.123Z"
}
```

### Webhook Request Headers

```
Content-Type: application/json
X-Webhook-Signature: abc123def456abc123def456abc123def456abc123def456abc123def456abc1
X-Webhook-ID: 550e8400-e29b-41d4-a716-446655440000
X-Delivery-ID: delivery-uuid-here
```

#### Headers Explanation:
- `Content-Type`: Always `application/json`
- `X-Webhook-Signature`: HMAC-SHA256 signature for verification
- `X-Webhook-ID`: UUID of the webhook configuration
- `X-Delivery-ID`: Unique identifier for this delivery attempt

### Webhook Signature Verification

To verify the authenticity of webhook requests:

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(requestBody, signature, secret) {
  const message = JSON.stringify(requestBody);
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(message);
  const expectedSignature = hmac.digest('hex');
  return signature === expectedSignature;
}

// Usage in webhook handler
app.post('/webhook-endpoint', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const secret = 'your-webhook-secret';
  
  if (!verifyWebhookSignature(req.body, signature, secret)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Process webhook
  res.json({ received: true });
});
```

---

## WebSocket API Response Formats

### Connection Message

**First message after connection:**
```json
{
  "type": "connection",
  "clientId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Connected to earnings notifications gateway",
  "timestamp": "2024-01-30T21:30:00Z"
}
```

### Subscription Response

**After sending subscribe message:**
```json
{
  "type": "subscribed",
  "exchange": "NASDAQ",
  "ticker": "AAPL",
  "subscriptions": ["NASDAQ:AAPL"],
  "timestamp": "2024-01-30T21:30:00Z"
}
```

### Unsubscription Response

**After sending unsubscribe message:**
```json
{
  "type": "unsubscribed",
  "exchange": "NASDAQ",
  "ticker": "AAPL",
  "subscriptions": [],
  "timestamp": "2024-01-30T21:30:00Z"
}
```

### Earnings Release Notification

**Sent to subscribed clients when earnings released:**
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
  "timestamp": "2024-01-30T21:30:00.123Z"
}
```

### Pong Response

**Response to ping message:**
```json
{
  "type": "pong"
}
```

### Error Response

**Sent when invalid message or error occurs:**
```json
{
  "type": "error",
  "error": "Error message describing what went wrong"
}
```

---

## Notification Workflow

### Complete Event Flow Diagram

```
1. Earnings Data Ingested
   ↓
2. Ingestion Event Triggered
   ├─→ 2a. WebSocket Broadcast
   │   ├─→ Query subscriptions
   │   ├─→ Build earnings_release message
   │   └─→ Send to subscribed clients
   │
   └─→ 2b. Webhook Trigger
       ├─→ Query active webhooks matching event type
       ├─→ Create delivery records
       ├─→ Queue for processing
       └─→ Background processor
           ├─→ Attempt delivery
           ├─→ Add signature header
           ├─→ Retry on failure (3 attempts)
           ├─→ Log delivery status
           └─→ Persist to delivery history
```

### Step-by-Step Workflow

#### Phase 1: Earnings Data Ingestion
1. New earnings data received by the system
2. Earnings record created/updated in database
3. `earnings_release` event triggered

#### Phase 2: WebSocket Notifications (Real-time)
1. Query all active WebSocket clients
2. Check client subscriptions against earning ticker/exchange
3. For matching subscriptions, send earnings_release message
4. Client receives notification immediately

#### Phase 3: Webhook Delivery (Asynchronous)
1. Query all active webhooks matching event type
2. Create delivery record with metadata
3. Queue delivery for async processing
4. Background processor:
   - Polls delivery queue every 10 seconds
   - Checks if delivery is ready (respects retry delays)
   - Creates HMAC-SHA256 signature
   - Attempts HTTP POST with headers:
     - `X-Webhook-Signature`
     - `X-Webhook-ID`
     - `X-Delivery-ID`
   - On success (2xx status):
     - Mark as `delivered`
     - Save to delivery history
     - Remove from queue
   - On failure:
     - Increment attempt counter
     - Schedule next retry with exponential backoff
     - Update status to `pending_retry_N`
   - After 3 failed attempts:
     - Mark as `failed`
     - Save to delivery history
     - Remove from queue

#### Phase 4: Event Correlation
- Each event type (e.g., `earnings_release`) is independently processed
- Webhooks filter based on subscribed event types
- WebSocket broadcasts to all matching subscribers regardless of event type

### Retry Logic

| Attempt | Delay | Total Time |
|---------|-------|-----------|
| 1st | Immediate | 0s |
| 2nd | 1 second | 1s |
| 3rd | 5 seconds | 6s |
| 4th | 30 seconds | 36s |

After 3 retries (36 seconds total), delivery marked as failed.

### Caching Strategy

- **Cache Key Format**: `earnings:[exchange]:[ticker]:[startDate]:[endDate]`
- **TTL (List queries)**: 300 seconds (5 minutes)
- **TTL (Individual)**: 600 seconds (10 minutes)
- **Invalidation**: Manual via cache key patterns or automatic on TTL expiration
- **Storage**: Redis in-memory database

### Rate Limiting Headers

Every API response includes rate limit information:

```
X-RateLimit-Limit: 100           # Max requests per minute
X-RateLimit-Remaining: 95        # Requests remaining in current window
X-RateLimit-Reset: 2024-01-30T21:35:00Z  # When limit resets
```

When rate limit exceeded (429 Too Many Requests):
```
Retry-After: 60                  # Seconds to wait before retrying
```

---

## Error Handling

### Common Error Scenarios

#### Invalid Earnings Query Filter
**Status**: 400 Bad Request
```json
{
  "error": "Invalid date range: endDate must be after startDate"
}
```

#### Webhook URL Not Reachable
**Status**: Webhook logged with error, not API response
```json
{
  "status": "failed",
  "error": "Connection refused",
  "attempts": 3
}
```

#### Rate Limit Exceeded
**Status**: 429 Too Many Requests
```json
{
  "error": "Too many requests",
  "retryAfter": 60
}
```

#### Invalid Webhook Signature
**Webhook Handler Response**: 401 Unauthorized
```json
{
  "error": "Invalid signature"
}
```

---

## Best Practices

### For API Consumers

1. **Cache Results**: Leverage the 5-minute cache for bulk queries
2. **Use Filters**: Narrow down results with exchange/ticker/date filters
3. **Export CSV**: For large datasets, use CSV format for efficient bandwidth
4. **Monitor Rate Limit**: Check `X-RateLimit-Remaining` header
5. **Implement Backoff**: Use exponential backoff when receiving 429 responses

### For Webhook Implementations

1. **Verify Signatures**: Always verify `X-Webhook-Signature` header
2. **Idempotent Processing**: Use `X-Delivery-ID` to prevent duplicate processing
3. **Quick Response**: Return 2xx status within 30 seconds
4. **Secure Secrets**: Store webhook secrets securely
5. **Log Deliveries**: Maintain audit log of received webhooks
6. **Implement Retry Logic**: Backend will retry, but implement client-side handling too

### For WebSocket Connections

1. **Implement Heartbeat**: Send periodic ping messages to keep connection alive
2. **Handle Disconnections**: Implement reconnection logic with backoff
3. **Subscribe Selectively**: Only subscribe to relevant tickers/exchanges
4. **Handle Message Queue**: Buffer messages if processing is slow
5. **Clean Disconnect**: Send unsubscribe before closing connection
