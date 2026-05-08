const { buildDepotPlans } = require("./solver");

const DEPOTS_URL = "http://4.224.186.213/evaluation-service/depots";
const VEHICLES_URL = "http://4.224.186.213/evaluation-service/vehicles";

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed for ${url}: ${response.status}`);
  }
  return response.json();
}

async function main() {
  const [depotsPayload, vehiclesPayload] = await Promise.all([
    fetchJson(DEPOTS_URL),
    fetchJson(VEHICLES_URL)
  ]);

  const plans = buildDepotPlans(depotsPayload.depots || [], vehiclesPayload.vehicles || []);
  console.log(JSON.stringify({ plans }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

