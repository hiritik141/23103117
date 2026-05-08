const { getTopNotifications } = require("./priorityInbox");

const NOTIFICATIONS_URL = "http://4.224.186.213/evaluation-service/notifications";

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed for ${url}: ${response.status}`);
  }
  return response.json();
}

async function main() {
  const payload = await fetchJson(NOTIFICATIONS_URL);
  const topNotifications = getTopNotifications(payload.notifications || [], 10);
  console.log(JSON.stringify({ topNotifications }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

