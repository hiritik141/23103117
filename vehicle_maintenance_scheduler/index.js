const maintenanceRecords = [
  {
    vehicleId: "VH-1001",
    vehicleName: "Ambulance 1",
    dueDate: "2026-05-10",
    status: "pending"
  },
  {
    vehicleId: "VH-1002",
    vehicleName: "Service Van 2",
    dueDate: "2026-05-07",
    status: "due"
  }
];

function getMaintenanceRecords() {
  return maintenanceRecords.slice();
}

function scanDueMaintenance(referenceDate = new Date()) {
  const today = referenceDate.toISOString().slice(0, 10);
  return maintenanceRecords.filter((record) => record.dueDate <= today);
}

function markMaintenanceNotified(vehicleId) {
  const record = maintenanceRecords.find((item) => item.vehicleId === vehicleId);
  if (record) {
    record.status = "notified";
  }
  return record || null;
}

module.exports = {
  getMaintenanceRecords,
  scanDueMaintenance,
  markMaintenanceNotified
};

