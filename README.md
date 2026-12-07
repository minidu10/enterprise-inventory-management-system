# Enterprise Inventory Management System

A multi-warehouse inventory system built with **ASP.NET Core 10 (C#)**, **SQL Server**, and **React 19 + TypeScript**.

## Features

- **Products, categories, suppliers and warehouses**: full create / edit / delete, with search, filters and paging
- **Stock operations**: receive, issue, transfer between warehouses, and adjust after a stock count
- **Movement history**: every stock change is recorded with who did it, when, the reference and a note
- **Dashboard**: stock value, units on hand, a 14-day received/issued chart (with a table view), value by category, warehouse share, low-stock alerts and recent activity
- **Modern UI**: light and dark mode, responsive layout for desktop and mobile, loading skeletons and empty states
- **Users and roles**: JWT login with ASP.NET Core Identity, account lockout after 5 failed attempts, login rate limiting
- **Safety**: stock can never go below zero (checked in code and by a database rule); concurrent edits are detected with SQL Server `rowversion`

### Roles

| Role | Can do |
|---|---|
| **Admin** | Everything, including managing users |
| **Manager** | Edit master data (products, categories, suppliers, warehouses) and move stock |
| **Staff** | View everything and move stock |

## Architecture

Clean Architecture as a modular monolith:

```
src/
  Inventory.Domain/          Entities and business rules (no dependencies)
  Inventory.Application/     Use cases (services), DTOs, FluentValidation validators
  Inventory.Infrastructure/  EF Core + SQL Server, Identity, JWT, migrations, seed data
  Inventory.Api/             ASP.NET Core controllers, auth, error handling, Serilog
tests/
  Inventory.UnitTests/       xUnit tests for stock rules
web/                         React + TypeScript + Vite + MUI + TanStack Query
```

Dependencies point inwards: Api → Infrastructure → Application → Domain.

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 24+](https://nodejs.org)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for SQL Server)

## Run locally (development)

**1. Start SQL Server**

```powershell
docker compose up -d db
```

**2. Start the API**, which creates the database, applies migrations and seeds demo data on first run:

```powershell
dotnet run --project src/Inventory.Api --launch-profile http
```

The API runs at http://localhost:5020. The interactive API docs are at http://localhost:5020/scalar.

**3. Start the web app**

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:5173. In development the login page shows one-click **demo account** buttons. The accounts come from `src/Inventory.Api/appsettings.Development.json`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@inventory.local` | `Admin@12345` |
| Manager | `manager@inventory.local` | `Demo@12345` |
| Staff | `staff@inventory.local` | `Demo@12345` |

The sample data covers 19 products in 3 warehouses, with 30 days of realistic stock history, so the dashboard charts have something to show.

## Run everything in Docker

```powershell
docker compose up -d --build
```

- Web app: http://localhost:3000
- API: http://localhost:8080

This file is for local use. For a server, use `docker-compose.prod.yml` (below).

## Deploy to a Linux server

`docker-compose.prod.yml` runs the same three containers with production settings:

- only port 80 (nginx) is published; the API and SQL Server are reachable only inside the Docker network
- SQL Server **Express** edition, which is free for production use
- every container restarts automatically, and the database is kept in a Docker volume
- all secrets come from a `.env` file; the stack refuses to start if a required one is missing

On an Ubuntu server with Docker installed:

```bash
git clone https://github.com/minidu10/enterprise-inventory-management-system.git inventory
cd inventory
cp .env.example .env   # set strong values; SAMPLE_DATA=true and SHOW_DEMO_LOGINS=true for a demo server
docker compose -f docker-compose.prod.yml up -d --build
```

Update to the latest version:

```bash
git pull && docker compose -f docker-compose.prod.yml up -d --build
```

On Oracle Cloud, port 80 must be allowed both in the subnet's security list and in the server's own firewall (`iptables`).

With `SHOW_DEMO_LOGINS=true` the login page shows one-click **Manager** and **Staff** buttons. The Admin account is never shown there; sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

## Configuration

| Setting | Environment variable | Notes |
|---|---|---|
| `ConnectionStrings:Default` | `ConnectionStrings__Default` | SQL Server connection string |
| `Jwt:Key` | `Jwt__Key` | **Required.** At least 32 random characters |
| `Jwt:ExpiryMinutes` | `Jwt__ExpiryMinutes` | Default 60 |
| `Database:MigrateOnStartup` | `Database__MigrateOnStartup` | Apply EF migrations when the API starts |
| `Seed:AdminEmail` / `Seed:AdminPassword` | `Seed__AdminEmail` / `Seed__AdminPassword` | Creates the first admin if it doesn't exist |
| `Seed:SampleData` | `Seed__SampleData` | Demo products and stock history (only when there are no products yet), plus the demo users below |
| `Seed:DemoUserPassword` | `Seed__DemoUserPassword` | Password for the demo Manager and Staff users. If empty, they are not created |
| (web build) | `VITE_SHOW_DEMO_LOGINS` | Set to `true` at build time to show the Manager/Staff demo buttons in a production build (`SHOW_DEMO_LOGINS` in `.env` for `docker-compose.prod.yml`) |
| `Cors:AllowedOrigins` | `Cors__AllowedOrigins__0` | Only needed if the web app runs on a different domain |

> The values in `appsettings.Development.json` and `docker-compose.yml` are for local development only. In production, set secrets with environment variables or a secret store such as Azure Key Vault.

## Common tasks

```powershell
# Run tests
dotnet test

# Add a database migration after changing entities
dotnet tool restore
dotnet ef migrations add <Name> --project src/Inventory.Infrastructure --startup-project src/Inventory.Api --output-dir Persistence/Migrations

# Frontend lint and production build
cd web; npm run lint; npm run build
```

## API overview

All endpoints are under `/api/v1` and require a JWT (`Authorization: Bearer <token>`), except login.

| Method | Path | Who |
|---|---|---|
| POST | `/auth/login` | anyone |
| GET | `/auth/me` | logged in |
| GET / POST / PUT / DELETE | `/products`, `/categories`, `/suppliers`, `/warehouses` | read: logged in · write: Admin, Manager |
| GET | `/stock/levels`, `/stock/movements` | logged in |
| POST | `/stock/receive`, `/stock/issue`, `/stock/adjust`, `/stock/transfer` | logged in |
| GET | `/dashboard` | logged in |
| GET / POST / PUT | `/users`, `/users/{id}/reset-password` | Admin |

Errors are returned as standard [ProblemDetails](https://www.rfc-editor.org/rfc/rfc9457): 400 validation, 401 login, 403 permission, 404 not found, 409 conflict, 422 business rule (for example, not enough stock).

## Roadmap ideas

- Purchase orders and sales orders that create stock movements automatically
- Refresh tokens / Microsoft Entra ID single sign-on
- Integration tests against a real SQL Server (Testcontainers)
- Reports export (Excel / PDF) and barcode scanning
