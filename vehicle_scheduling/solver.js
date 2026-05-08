function normalizeVehicle(vehicle) {
  if (!vehicle || typeof vehicle !== "object") {
    throw new Error("Invalid vehicle input");
  }

  const duration = Number(vehicle.Duration ?? vehicle.duration);
  const impact = Number(vehicle.Impact ?? vehicle.impact);

  if (!Number.isFinite(duration) || duration < 0) {
    throw new Error("Vehicle duration must be a non-negative number");
  }

  if (!Number.isFinite(impact) || impact < 0) {
    throw new Error("Vehicle impact must be a non-negative number");
  }

  return {
    ...vehicle,
    duration,
    impact
  };
}

function solveVehicleMaintenanceSchedule(vehicles, mechanicHours) {
  const budget = Math.max(0, Math.floor(Number(mechanicHours)));
  const items = (vehicles || []).map(normalizeVehicle);
  const count = items.length;

  if (budget === 0 || count === 0) {
    return {
      selectedVehicles: [],
      totalDuration: 0,
      totalImpact: 0
    };
  }

  const dp = Array.from({ length: count + 1 }, () =>
    Array(budget + 1).fill(0)
  );

  for (let i = 1; i <= count; i += 1) {
    const item = items[i - 1];
    const duration = Math.floor(item.duration);
    const impact = item.impact;

    for (let hours = 0; hours <= budget; hours += 1) {
      dp[i][hours] = dp[i - 1][hours];

      if (duration <= hours) {
        const candidate = dp[i - 1][hours - duration] + impact;
        if (candidate > dp[i][hours]) {
          dp[i][hours] = candidate;
        }
      }
    }
  }

  const selected = [];
  let hours = budget;

  for (let i = count; i >= 1; i -= 1) {
    if (dp[i][hours] !== dp[i - 1][hours]) {
      const item = items[i - 1];
      selected.push(item);
      hours -= Math.floor(item.duration);
    }
  }

  selected.reverse();

  return {
    selectedVehicles: selected,
    totalDuration: selected.reduce((sum, item) => sum + item.duration, 0),
    totalImpact: selected.reduce((sum, item) => sum + item.impact, 0)
  };
}

function rankVehiclesByEfficiency(vehicles) {
  return (vehicles || [])
    .map(normalizeVehicle)
    .map((vehicle) => ({
      ...vehicle,
      efficiency: vehicle.duration === 0 ? vehicle.impact : vehicle.impact / vehicle.duration
    }))
    .sort((a, b) => {
      if (b.efficiency !== a.efficiency) {
        return b.efficiency - a.efficiency;
      }
      return b.impact - a.impact;
    });
}

function buildDepotPlans(depots, vehicles) {
  return (depots || []).map((depot) => {
    const mechanicHours = Number(depot.MechanicHours ?? depot.mechanicHours ?? 0);
    const plan = solveVehicleMaintenanceSchedule(vehicles, mechanicHours);
    return {
      depotId: depot.ID ?? depot.id,
      mechanicHours,
      ...plan
    };
  });
}

module.exports = {
  buildDepotPlans,
  rankVehiclesByEfficiency,
  solveVehicleMaintenanceSchedule
};
