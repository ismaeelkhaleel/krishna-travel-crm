# Krishna Travels — Flight Booking CRM

A full-stack Flight Booking CRM built with **React, Vite, Tailwind CSS, Node.js, Express, and MongoDB (Mongoose)**, storing ticket PDFs directly on the **local / VPS filesystem**.

## Project Structure

```
krishna-travel-crm/
├── backend/
│   ├── src/
│   │   ├── config/         # Environment & MongoDB config
│   │   ├── controllers/    # Auth, Agency, Booking, and Dashboard handlers
│   │   ├── jobs/           # Daily 30-day retention & retry scheduler
│   │   ├── middleware/     # JWT cookie auth, RBAC, rate limiter, sanitizer, PDF upload
│   │   ├── models/         # User, Agency, Booking, DeletionJob, JobLock
│   │   ├── routes/         # Express REST API routes
│   │   ├── scripts/        # CLI admin seed script
│   │   ├── services/       # Local filesystem storage & 30-day retention service
│   │   ├── utils/          # UTC date-only helpers & PII-safe logger
│   │   └── validators/     # Zod request schemas
│   └── tests/              # Vitest + Supertest + mongodb-memory-server tests
├── frontend/
│   └── src/
│       ├── components/     # AgencySelector, PdfAttachmentUploader, ConfirmDialog, etc.
│       ├── context/        # AuthContext & ToastContext
│       ├── hooks/          # useDebounce
│       ├── layouts/        # Responsive DashboardLayout
│       ├── pages/          # Dashboard, Add/Edit Booking, Search, Details, Agencies, Employees, Settings
│       ├── services/       # Axios API client
│       └── utils/          # Currency, UTC date, and file size formatters
├── docs/
│   ├── nginx.conf          # Production Nginx config
│   └── VPS_DEPLOYMENT_GUIDE.md
├── ecosystem.config.cjs    # PM2 process configuration
└── .env.example            # Environment variable template
```

## Ticket PDF Storage Architecture

- **No External Paid Storage**: All ticket PDFs are stored directly on disk via `localStorageService.js` using atomic `.part` writes and strict path-traversal protection.
- **Development**: Defaults to `backend/storage/uploads/` (ignored by Git) when `STORAGE_DIR` is empty.
- **Production (VPS)**: Must explicitly set `STORAGE_DIR=/var/lib/krishna-travels/uploads` outside the application source directory.
- **Security**: The upload directory is **never** exposed as a public static folder. All downloads require authentication and stream through Express (`GET /api/bookings/:id/attachments/download` and `/zip`).
- **Disk Monitoring**: `GET /api/dashboard/storage-usage` monitors free disk space (`fs.promises.statfs`) and warns when usage reaches 80% / <5 GB or 90% / <2 GB.
- **30-Day Retention**: Bookings and their ticket PDFs are permanently deleted 30 days after the travel date (UTC date-only policy). Agency master records and staff accounts are never deleted by retention cleanup.

## Local Development

1. Copy `.env.example` to `backend/.env` and configure `MONGODB_URI` and `JWT_SECRET`.
2. Seed the first admin account:
   ```bash
   cd backend
   npm run seed:admin
   ```
3. Start backend & frontend in separate terminals:
   ```bash
   cd backend && npm run dev
   cd frontend && npm run dev
   ```

## Automated Tests

```bash
cd backend
npm test
```

## VPS Deployment

See [docs/VPS_DEPLOYMENT_GUIDE.md](docs/VPS_DEPLOYMENT_GUIDE.md) for complete Nginx, PM2, MongoDB, `/var/lib/krishna-travels/uploads` setup, backup/restore, and Let's Encrypt HTTPS instructions.
