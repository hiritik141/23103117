const http = require("node:http");
const { URL } = require("node:url");
const { Log, createLoggingMiddleware } = require("../logging_middleware");
const {
  getMaintenanceRecords,
  scanDueMaintenance,
  markMaintenanceNotified
} = require("../vehicle_maintenance_scheduler");

const notifications = [];
const activity = [];

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function recordActivity(entry) {
  activity.push({
    ...entry,
    timestamp: new Date().toISOString()
  });
}

function composeApp(middleware) {
  const stack = [middleware];

  return async function handle(req, res) {
    let index = -1;

    async function dispatch(i) {
      if (i <= index) {
        throw new Error("next() called multiple times");
      }
      index = i;

      const layer = stack[i];
      if (layer) {
        await new Promise((resolve, reject) => {
          const next = (error) => (error ? reject(error) : resolve());
          try {
            layer(req, res, next);
          } catch (error) {
            reject(error);
          }
        });
      }
    }

    await dispatch(0);
  };
}

const app = composeApp(createLoggingMiddleware("middleware"));

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");

    await app(req, res);

    if (req.method === "GET" && url.pathname === "/health") {
      await Log("backend", "info", "route", "health check requested").catch(() => {});
      recordActivity({ kind: "health", status: "ok" });
      sendJson(res, 200, {
        status: "ok",
        service: "notification_app_be"
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/logs") {
      await Log("backend", "info", "controller", "logs fetched from local activity store").catch(
        () => {}
      );
      sendJson(res, 200, { logs: activity });
      return;
    }

    if (req.method === "GET" && url.pathname === "/notifications") {
      await Log("backend", "info", "controller", "notification list requested").catch(
        () => {}
      );
      recordActivity({ kind: "notifications:list", count: notifications.length });
      sendJson(res, 200, { notifications });
      return;
    }

    if (req.method === "POST" && url.pathname === "/notifications") {
      const body = await readJson(req);
      await Log("backend", "info", "controller", "notification create requested").catch(
        () => {}
      );
      const notification = {
        id: `NT-${notifications.length + 1}`,
        title: body.title || "Untitled notification",
        message: body.message || "",
        channel: body.channel || "email",
        createdAt: new Date().toISOString()
      };
      notifications.push(notification);
      recordActivity({
        kind: "notifications:create",
        notificationId: notification.id,
        title: notification.title
      });
      await Log("backend", "debug", "service", `notification ${notification.id} stored`).catch(
        () => {}
      );
      sendJson(res, 201, { notification });
      return;
    }

    if (req.method === "GET" && url.pathname === "/maintenance") {
      await Log("backend", "info", "controller", "maintenance records requested").catch(
        () => {}
      );
      recordActivity({ kind: "maintenance:list", count: getMaintenanceRecords().length });
      sendJson(res, 200, { maintenanceRecords: getMaintenanceRecords() });
      return;
    }

    if (req.method === "POST" && url.pathname === "/maintenance/scan") {
      await Log("backend", "warn", "cron_job", "maintenance scan started").catch(() => {});
      const dueItems = scanDueMaintenance();
      const createdNotifications = dueItems.map((item) => {
        markMaintenanceNotified(item.vehicleId);
        const notification = {
          id: `NT-${notifications.length + 1}`,
          title: `Maintenance due for ${item.vehicleName}`,
          message: `Vehicle ${item.vehicleId} is due for maintenance.`,
          channel: "in-app",
          createdAt: new Date().toISOString()
        };
        notifications.push(notification);
        recordActivity({
          kind: "maintenance:notification",
          vehicleId: item.vehicleId,
          notificationId: notification.id
        });
        return notification;
      });

      await Log(
        "backend",
        "info",
        "service",
        `maintenance scan created ${createdNotifications.length} notification(s)`
      ).catch(() => {});

      sendJson(res, 200, {
        dueCount: dueItems.length,
        createdNotifications
      });
      return;
    }

    await Log("backend", "error", "route", `route not found: ${req.method} ${url.pathname}`).catch(
      () => {}
    );
    sendJson(res, 404, { error: "Route not found" });
  } catch (error) {
    await Log("backend", "fatal", "handler", error.message || "internal error").catch(() => {});
    sendJson(res, 500, {
      error: error.message || "Internal server error"
    });
  }
});

const port = process.env.PORT || 3000;

server.listen(port, () => {
  console.log(`notification_app_be running on http://localhost:${port}`);
});
