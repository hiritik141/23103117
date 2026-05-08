# Notification System Design

## Stage 1

### API design

The notification platform should expose clear REST endpoints for:

- listing notifications
- creating a notification
- marking a notification as read
- fetching unread notifications
- triggering bulk delivery

### Suggested contracts

#### `GET /notifications`

Returns notifications for the authenticated user.

```json
{
  "notifications": [
    {
      "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
      "type": "Result",
      "message": "mid-sem",
      "timestamp": "2026-04-22 17:51:30"
    }
  ]
}
```

#### `POST /notifications`

Creates a notification event.

```json
{
  "recipientId": 1042,
  "type": "Placement",
  "message": "CSX Corporation hiring",
  "channel": ["in_app", "email"]
}
```

#### `PATCH /notifications/:id/read`

Marks a notification as read.

### Real-time delivery

Use a push path such as:

- WebSocket or SSE for in-app updates
- background workers for email delivery
- a queue-backed event pipeline so write requests stay fast

## Stage 2

### Storage choice

Use PostgreSQL for the primary notification store because it supports:

- relational integrity
- indexed lookups by user, type, and read state
- pagination and ordering
- transactional delivery workflows

### Suggested schema

#### `notifications`

| column | type | notes |
| --- | --- | --- |
| id | UUID | primary key |
| student_id | bigint | recipient |
| notification_type | enum | `Event`, `Result`, `Placement` |
| message | text | payload |
| is_read | boolean | unread/read state |
| created_at | timestamp | sort key |
| priority | int | optional computed rank |

### Query patterns

- fetch unread notifications by student
- fetch recent placement notifications
- mark batches as read
- page through newest notifications first

## Stage 3

### Query review

```sql
SELECT *
FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
```

### Is it accurate?

Yes, if the goal is to retrieve unread notifications for one student in newest-first order.

### Why it is slow

It becomes slow when the table grows because the database must filter on `studentID` and `isRead`, then sort by `createdAt`.

### Better indexing

Use a composite index that matches the access pattern:

```sql
CREATE INDEX idx_notifications_student_read_created
ON notifications (studentID, isRead, createdAt DESC);
```

For heavy unread traffic, a partial index can be even better:

```sql
CREATE INDEX idx_notifications_unread_student_created
ON notifications (studentID, createdAt DESC)
WHERE isRead = false;
```

### Query for placement notifications in the last 7 days

```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
  AND createdAt >= NOW() - INTERVAL '7 days';
```

### Index advice

Do not add indexes to every column.

- Every index speeds reads for a matching pattern
- Every index slows writes and consumes space
- Add only the indexes that match the real queries

## Stage 4

### Problem

Fetching notifications on every page load can overwhelm the database.

### Suggested approach

Use a layered read strategy:

1. cache the unread count and most recent notifications in Redis
2. invalidate cache on writes
3. paginate full history from the database
4. use a read replica for high read traffic

### Tradeoffs

- Cache first improves latency
- Strong consistency is harder with caching
- Pagination reduces payload size
- Read replicas help scaling but add replication lag

## Stage 5

### Problem in the original flow

Doing email send, DB save, and in-app push in one synchronous loop is fragile.

### Revised approach

Use an outbox or job-queue pattern:

1. save the notification intent once
2. enqueue delivery jobs
3. let workers retry failed sends
4. mark success/failure independently per channel

### Revised pseudocode

```text
function notify_all(student_ids, message):
    for student_id in student_ids:
        notification_id = save_notification(student_id, message)
        enqueue_job("send_email", notification_id)
        enqueue_job("push_in_app", notification_id)

worker(job):
    notification = load_notification(job.notification_id)
    if job.type == "send_email":
        send_email(notification.recipient, notification.message)
    if job.type == "push_in_app":
        push_to_app(notification.recipient, notification.message)
    mark_job_complete(job)
```

## Stage 6

### Priority inbox goal

Return the top `n` unread notifications ordered by:

1. notification weight
2. recency

### Weight order

- `Placement` highest
- `Result` next
- `Event` next

### Implementation note

The `campus_notifications/priorityInbox.js` file contains an efficient bounded-top-k implementation that can keep the top `n` notifications updated as new items arrive.

