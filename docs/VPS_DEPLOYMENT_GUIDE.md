# Krishna Travels — VPS Deployment Guide

This guide covers deploying **Krishna Travels Flight Booking CRM** on a single Ubuntu Linux VPS using **Nginx** (frontend + reverse proxy), **PM2** (Node.js backend), **MongoDB**, **VPS Filesystem Storage** (`/var/lib/krishna-travels/uploads`), and **Let's Encrypt** (HTTPS).

---

## 1. Prerequisites
- Ubuntu 22.04 / 24.04 LTS VPS
- Domain name pointed to your VPS IPv4 (`A` record for `yourdomain.com`)
- Node.js 22.x (`nvm` or NodeSource)
- MongoDB 7.x (local or MongoDB Atlas)
- Sufficient VPS disk space for ticket PDFs (monitored automatically by the CRM)

---

## 2. Server Setup

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx git curl ghostscript

# Install Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 globally
sudo npm install -g pm2
```

---

## 3. MongoDB Setup

Install MongoDB Community Edition on Ubuntu (or use MongoDB Atlas):
```bash
# Verify MongoDB is running
sudo systemctl enable mongod
sudo systemctl start mongod
sudo systemctl status mongod
```
For production, enable authentication in `/etc/mongod.conf` and create a dedicated database user for `krishna_travels_crm`.

---

## 4. Production Storage Directory Setup

Store all uploaded ticket PDFs **outside** the application source directory:

```bash
sudo mkdir -p /var/lib/krishna-travels/uploads
sudo chown -R $USER:$USER /var/lib/krishna-travels
sudo chmod 750 /var/lib/krishna-travels/uploads
```

- **Never** expose `/var/lib/krishna-travels/uploads` via Nginx `location` or Express `static`.
- All downloads are authenticated and streamed by the Node.js backend.
- The backend enforces that `STORAGE_DIR` is explicitly set in production and is outside the application repository.

---

## 5. Application Deployment

```bash
sudo mkdir -p /var/www/krishna-travels
sudo chown -R $USER:$USER /var/www/krishna-travels
cd /var/www/krishna-travels
# Clone or upload repository here

# Install backend dependencies
cd /var/www/krishna-travels/backend
npm ci --omit=dev

# Install frontend dependencies and build production bundle
cd /var/www/krishna-travels/frontend
npm ci
npm run build
```

---

## 6. Environment Configuration

Copy `.env.example` to `backend/.env` and fill in production values:

```bash
cp /var/www/krishna-travels/.env.example /var/www/krishna-travels/backend/.env
nano /var/www/krishna-travels/backend/.env
```

Required production settings:
- `NODE_ENV=production`
- `PORT=5000`
- `CLIENT_ORIGIN=https://yourdomain.com`
- `MONGODB_URI=mongodb://127.0.0.1:27017/krishna_travels_crm`
- `JWT_SECRET=` (generate with `openssl rand -hex 32`)
- `COOKIE_SECURE=true`
- `STORAGE_DIR=/var/lib/krishna-travels/uploads`

---

## 7. Seed First Admin Account

Never hardcode admin credentials. Run the interactive seed script once:

```bash
cd /var/www/krishna-travels/backend
npm run seed:admin
```

---

## 8. Start Backend with PM2

```bash
cd /var/www/krishna-travels
mkdir -p logs
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Useful PM2 commands:
```bash
pm2 status
pm2 logs krishna-travels-api
pm2 restart krishna-travels-api
```

---

## 9. Configure Nginx & HTTPS (Let's Encrypt)

```bash
sudo cp /var/www/krishna-travels/docs/nginx.conf /etc/nginx/sites-available/krishna-travels
sudo sed -i 's/yourdomain.com/your-actual-domain.com/g' /etc/nginx/sites-available/krishna-travels
sudo ln -s /etc/nginx/sites-available/krishna-travels /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Enable HTTPS with Certbot
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-actual-domain.com
```

Certbot automatically configures HTTPS and auto-renewal.

---

## 10. Backup, Restore & Retention Policy

- **MongoDB Backup**: Schedule daily `mongodump` backups (e.g., via cron):
  ```bash
  mongodump --db krishna_travels_crm --out /var/backups/mongo/$(date +%F)
  ```
- **Ticket PDFs Backup**: Back up `/var/lib/krishna-travels/uploads` using `rsync` or VPS snapshots:
  ```bash
  rsync -a /var/lib/krishna-travels/uploads/ /var/backups/krishna-uploads/
  ```
- **Restore**: Restore MongoDB with `mongorestore` and copy `/var/backups/krishna-uploads/` back to `/var/lib/krishna-travels/uploads/` with `chmod 750`.
- **30-Day Retention**: Expired bookings and ticket PDFs are automatically purged daily at `01:00 UTC` (30 calendar days after `travelDate` UTC). If a file deletion fails, `DeletionJob` persists retry state in MongoDB and resumes after server restarts. Agency master records and staff accounts are never deleted.
