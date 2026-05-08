# Backend Track

This repository contains the backend-track submission scaffold and solution files.

## Structure

- `logging_middleware/`
- `notification_app_be/`
- `vehicle_scheduling/`
- `campus_notifications/`
- `notification_system_design.md`

## What is included

- reusable logging middleware with the required `Log(stack, level, package, message)` contract
- a vehicle maintenance scheduler solver based on weighted selection
- a campus notifications priority inbox implementation
- a backend HTTP server for local testing
- a stage-by-stage design note for the written submission

## Run

```bash
node notification_app_be/server.js
```

## Useful files

- [`logging_middleware/index.js`](/Downloads/23103117/logging_middleware/index.js)
- [`vehicle_scheduling/solver.js`](/23103117/vehicle_scheduling/solver.js)
- [`vehicle_scheduling/run.js`](/23103117/vehicle_scheduling/run.js)
- [`campus_notifications/priorityInbox.js`](/23103117/campus_notifications/priorityInbox.js)
- [`campus_notifications/run.js`](/23103117/campus_notifications/run.js)
- [`notification_system_design.md`](/23103117/notification_system_design.md)
