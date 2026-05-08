const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1
};

function notificationWeight(notification) {
  const type = notification?.Type ?? notification?.type;
  return TYPE_WEIGHT[type] || 0;
}

function notificationTimestamp(notification) {
  const raw = notification?.Timestamp ?? notification?.timestamp ?? notification?.createdAt;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? 0 : time;
}

function compareNotifications(a, b) {
  const weightDelta = notificationWeight(a) - notificationWeight(b);
  if (weightDelta !== 0) {
    return weightDelta;
  }

  const timeDelta = notificationTimestamp(a) - notificationTimestamp(b);
  if (timeDelta !== 0) {
    return timeDelta;
  }

  const idA = String(a?.ID ?? a?.id ?? "");
  const idB = String(b?.ID ?? b?.id ?? "");
  return idA.localeCompare(idB);
}

class MinHeap {
  constructor(compare) {
    this.compare = compare;
    this.items = [];
  }

  size() {
    return this.items.length;
  }

  peek() {
    return this.items[0] || null;
  }

  push(value) {
    this.items.push(value);
    this.bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) {
      return null;
    }

    const top = this.items[0];
    const end = this.items.pop();
    if (this.items.length > 0 && end !== undefined) {
      this.items[0] = end;
      this.bubbleDown(0);
    }
    return top;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.compare(this.items[index], this.items[parent]) >= 0) {
        break;
      }
      [this.items[index], this.items[parent]] = [this.items[parent], this.items[index]];
      index = parent;
    }
  }

  bubbleDown(index) {
    const last = this.items.length - 1;

    while (true) {
      let left = index * 2 + 1;
      let right = left + 1;
      let smallest = index;

      if (left <= last && this.compare(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }

      if (right <= last && this.compare(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }

      if (smallest === index) {
        break;
      }

      [this.items[index], this.items[smallest]] = [this.items[smallest], this.items[index]];
      index = smallest;
    }
  }
}

function isUnread(notification) {
  if (typeof notification?.isRead === "boolean") {
    return notification.isRead === false;
  }

  if (typeof notification?.read === "boolean") {
    return notification.read === false;
  }

  return true;
}

function isBetterNotification(candidate, currentLowest) {
  return compareNotifications(candidate, currentLowest) > 0;
}

function getTopNotifications(notifications, limit = 10) {
  const n = Math.max(0, Math.floor(Number(limit)));
  if (n === 0) {
    return [];
  }

  const heap = new MinHeap(compareNotifications);

  for (const notification of notifications || []) {
    if (!isUnread(notification)) {
      continue;
    }

    if (heap.size() < n) {
      heap.push(notification);
      continue;
    }

    const lowest = heap.peek();
    if (lowest && isBetterNotification(notification, lowest)) {
      heap.pop();
      heap.push(notification);
    }
  }

  return heap.items.slice().sort((a, b) => compareNotifications(b, a));
}

module.exports = {
  compareNotifications,
  getTopNotifications,
  notificationWeight
};

