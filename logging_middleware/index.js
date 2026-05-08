const http = require("node:http");
const https = require("node:https");

const LOG_ENDPOINT = "http://4.224.186.213/evaluation-service/logs";
const ALLOWED_STACKS = new Set(["backend", "frontend"]);
const ALLOWED_LEVELS = new Set(["debug", "info", "warn", "error", "fatal"]);
const ALLOWED_BACKEND_PACKAGES = new Set([
  "cache",
  "controller",
  "cron_job",
  "db",
  "domain",
  "handler",
  "repository",
  "route",
  "service",
  "auth",
  "config",
  "middleware",
  "utils"
]);
const ALLOWED_FRONTEND_PACKAGES = new Set([
  "api",
  "component",
  "hook",
  "page",
  "state",
  "style",
  "auth",
  "config",
  "middleware",
  "utils"
]);

function validateLogInput(stack, level, packageName, message) {
  if (!ALLOWED_STACKS.has(stack)) {
    throw new Error(`Invalid stack "${stack}"`);
  }

  if (!ALLOWED_LEVELS.has(level)) {
    throw new Error(`Invalid level "${level}"`);
  }

  const allowedPackages =
    stack === "backend" ? ALLOWED_BACKEND_PACKAGES : ALLOWED_FRONTEND_PACKAGES;

  if (!allowedPackages.has(packageName)) {
    throw new Error(`Invalid package "${packageName}" for stack "${stack}"`);
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    throw new Error("message must be a non-empty string");
  }
}

function postJson(targetUrl, payload) {
  return new Promise((resolve, reject) => {
    const url = new URL(targetUrl);
    const body = JSON.stringify(payload);
    const transport = url.protocol === "https:" ? https : http;

    const request = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body)
        }
      },
      (response) => {
        let raw = "";
        response.on("data", (chunk) => {
          raw += chunk;
        });
        response.on("end", () => {
          const text = raw.trim();
          if (!text) {
            resolve({ statusCode: response.statusCode, data: null });
            return;
          }

          try {
            resolve({
              statusCode: response.statusCode,
              data: JSON.parse(text)
            });
          } catch (error) {
            resolve({ statusCode: response.statusCode, data: text });
          }
        });
      }
    );

    request.on("error", reject);
    request.setTimeout(5000, () => {
      request.destroy(new Error("Log endpoint request timed out"));
    });
    request.write(body);
    request.end();
  });
}

async function Log(stack, level, packageName, message) {
  validateLogInput(stack, level, packageName, message);
  const payload = { stack, level, package: packageName, message };
  return postJson(LOG_ENDPOINT, payload);
}

function createLoggingMiddleware(defaultPackage = "middleware") {
  return function loggingMiddleware(req, res, next) {
    const startedAt = Date.now();
    const requestPackage = defaultPackage;

    Log("backend", "info", requestPackage, `${req.method} ${req.url} received`).catch(
      () => {}
    );

    res.on("finish", () => {
      const statusLevel =
        res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
      Log(
        "backend",
        statusLevel,
        requestPackage,
        `${req.method} ${req.url} completed with ${res.statusCode} in ${
          Date.now() - startedAt
        }ms`
      ).catch(() => {});
    });

    next();
  };
}

module.exports = {
  Log,
  createLoggingMiddleware,
  validateLogInput
};
