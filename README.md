# Transport Management API (development)

Simple Express + MongoDB backend for the Transport Management frontend (development). Features basic CRUD for vehicles, routes, buses, drivers and complaints.

Setup

1. Copy environment example:

   cp env.example .env

2. Install dependencies:

   npm install

3. Start dev server (with nodemon):

   npm run dev

API

- GET /api/vehicles
- POST /api/vehicles
- GET /api/routes
- POST /api/routes
- GET /api/drivers
- POST /api/drivers
- GET /api/buses
- POST /api/buses
- GET /api/complaints
- POST /api/complaints

This backend is intentionally minimal and intended for local development and integration with the frontend.


# transport-mgt-api
