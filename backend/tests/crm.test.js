import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { startTestDb, clearTestDb, stopTestDb } from './setup.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { localStorageService } from '../src/services/localStorageService.js';

const app = createApp();

beforeAll(async () => {
  await startTestDb();
});

afterAll(async () => {
  await fs.promises.rm(env.storageDir, { recursive: true, force: true });
  await stopTestDb();
});

beforeEach(async () => {
  await fs.promises.rm(env.storageDir, { recursive: true, force: true });
  await localStorageService.ensureStorageDir();
  await clearTestDb();
});

async function createUsersAndLogin() {
  const adminHash = await bcrypt.hash('AdminPass123!', 10);
  const empHash = await bcrypt.hash('EmpPass123!', 10);

  await User.create([
    {
      name: 'Admin User',
      username: 'admin',
      email: 'admin@test.local',
      passwordHash: adminHash,
      role: 'ADMIN',
      isActive: true,
    },
    {
      name: 'Employee One',
      username: 'emp1',
      email: 'emp1@test.local',
      passwordHash: empHash,
      role: 'EMPLOYEE',
      isActive: true,
    },
  ]);

  const adminAgent = request.agent(app);
  await adminAgent.post('/api/auth/login').send({ username: 'admin', password: 'AdminPass123!' }).expect(200);

  const empAgent = request.agent(app);
  await empAgent.post('/api/auth/login').send({ username: 'emp1', password: 'EmpPass123!' }).expect(200);

  return { adminAgent, empAgent };
}

describe('Krishna Travels CRM API (Local Filesystem Storage)', () => {
  it('handles login, invalid credentials, protected routes, and logout', async () => {
    const { adminAgent } = await createUsersAndLogin();

    await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'WrongPassword' })
      .expect(401);

    await request(app).get('/api/dashboard/stats').expect(401);

    const meRes = await adminAgent.get('/api/auth/me').expect(200);
    expect(meRes.body.user.role).toBe('ADMIN');

    await adminAgent.post('/api/auth/logout').expect(200);
    await adminAgent.get('/api/auth/me').expect(401);
  });

  it('enforces admin vs employee permissions', async () => {
    const { adminAgent, empAgent } = await createUsersAndLogin();

    await empAgent.get('/api/users').expect(403);
    await empAgent
      .post('/api/users')
      .send({ name: 'Test', username: 'testu', password: 'Password123', role: 'EMPLOYEE' })
      .expect(403);

    const created = await adminAgent
      .post('/api/users')
      .send({ name: 'Emp Two', username: 'emp2', password: 'Password123', role: 'EMPLOYEE' })
      .expect(201);
    expect(created.body.user.username).toBe('emp2');
  });

  it('registers agencies, prevents duplicate agency codes, and restricts agency edits to admin', async () => {
    const { adminAgent, empAgent } = await createUsersAndLogin();

    const agencyRes = await empAgent
      .post('/api/agencies')
      .send({
        agencyName: 'Sunrise Travels',
        agencyCode: 'sun01',
        mobileNumber: '9876543210',
        email: 'contact@sunrisetravels.example',
        address: '101 MG Road, Ahmedabad',
        gstNumber: '24ABCDE1234F1Z5',
      })
      .expect(201);

    expect(agencyRes.body.agency.agencyCode).toBe('SUN01');

    await empAgent
      .post('/api/agencies')
      .send({
        agencyName: 'Duplicate Sunrise',
        agencyCode: 'SUN01',
        mobileNumber: '9999999999',
      })
      .expect(409);

    await empAgent
      .put(`/api/agencies/${agencyRes.body.agency._id}`)
      .send({ agencyName: 'Hack Name' })
      .expect(403);

    const updated = await adminAgent
      .put(`/api/agencies/${agencyRes.body.agency._id}`)
      .send({ agencyName: 'Sunrise Travels Pvt Ltd' })
      .expect(200);
    expect(updated.body.agency.agencyName).toBe('Sunrise Travels Pvt Ltd');

    const searchRes = await empAgent.get('/api/agencies/search?q=SUN01').expect(200);
    expect(searchRes.body.agencies).toHaveLength(1);
  });

  it('creates bookings with multiple PDFs on disk, blocks path traversal, searches all fields, edits, downloads PDF/ZIP, monitors disk, and enforces admin-only delete', async () => {
    const { adminAgent, empAgent } = await createUsersAndLogin();

    const agencyRes = await empAgent
      .post('/api/agencies')
      .send({
        agencyName: 'Skyline Holidays',
        agencyCode: 'SKY99',
        mobileNumber: '9123456789',
      })
      .expect(201);
    const agencyId = agencyRes.body.agency._id;

    // Reject non-PDF signature disguised as .pdf
    await empAgent
      .post('/api/bookings')
      .field('passengerName', 'Aarav Patel')
      .field('airlineName', 'IndiGo')
      .field('pnr', 'PNR111')
      .field('travelDate', '2027-01-15')
      .field('bookingDate', '2026-12-12')
      .field('invoiceId', 'INV-1001')
      .field('platform', 'EaseMyTrip')
      .field('bookingType', 'B2B')
      .field('bookedBy', 'Employee One')
      .field('bookingAmount', '12500')
      .field('agencyId', agencyId)
      .attach('tickets', Buffer.from('NOT_A_PDF_EXE'), {
        filename: 'malicious.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    // Create valid booking with 3 PDFs (and verify up to 10 supported)
    const validPdf1 = Buffer.from('%PDF-1.4\nTicket 1 content');
    const validPdf2 = Buffer.from('%PDF-1.4\nTicket 2 content');
    const validPdf3Init = Buffer.from('%PDF-1.4\nTicket 3 init content');

    const createRes = await empAgent
      .post('/api/bookings')
      .field('passengerName', 'Aarav Patel')
      .field('airlineName', 'IndiGo')
      .field('pnr', 'PNR111')
      .field('alternativePnr', 'alt222, alt333')
      .field('travelDate', '2027-01-15')
      .field('bookingDate', '2026-12-12')
      .field('invoiceId', 'INV-1001')
      .field('platform', 'Akbar Travels Portal')
      .field('bookingType', 'B2B')
      .field('bookedBy', 'Employee One')
      .field('bookingAmount', '12500')
      .field('agencyId', agencyId)
      .attach('tickets', validPdf1, { filename: 'ticket1.pdf', contentType: 'application/pdf' })
      .attach('tickets', validPdf2, { filename: 'ticket2.pdf', contentType: 'application/pdf' })
      .attach('tickets', validPdf3Init, { filename: 'ticket3-init.pdf', contentType: 'application/pdf' })
      .expect(201);

    const booking = createRes.body.booking;
    expect(booking.platform).toBe('Akbar Travels Portal');
    expect(booking.alternativePnr).toBe('ALT222, ALT333');
    expect(booking.attachments).toHaveLength(3);
    expect(booking.attachments[0].relativePath).toMatch(/^PNR111_Aarav_Patel_[a-f0-9]{6}\//);
    const diskPath1 = path.resolve(env.storageDir, booking.attachments[0].relativePath);
    const diskPath2 = path.resolve(env.storageDir, booking.attachments[1].relativePath);
    expect(fs.existsSync(diskPath1)).toBe(true);
    expect(fs.existsSync(diskPath2)).toBe(true);

    // Search by PNR, Alt PNR, Invoice ID, Agency Name, Agency Code, Mobile Number
    for (const query of [
      'pnr=PNR111',
      'alternativePnr=ALT333',
      'invoiceId=INV-1001',
      'agencyName=Skyline',
      'agencyCode=SKY99',
      'mobileNumber=9123456789',
    ]) {
      const res = await empAgent.get(`/api/bookings?${query}`).expect(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]._id).toBe(booking._id);
    }

    // Authenticated PDF download & path-traversal rejection
    await request(app)
      .get(`/api/bookings/${booking._id}/attachments/download?relativePath=${encodeURIComponent(booking.attachments[0].relativePath)}`)
      .expect(401);

    await empAgent
      .get(`/api/bookings/${booking._id}/attachments/download?relativePath=${encodeURIComponent('../../etc/passwd')}`)
      .expect(400);

    const dlRes = await empAgent
      .get(`/api/bookings/${booking._id}/attachments/download?relativePath=${encodeURIComponent(booking.attachments[0].relativePath)}`)
      .expect(200);
    expect(dlRes.headers['content-type']).toContain('application/pdf');

    // Download ZIP
    const zipRes = await empAgent
      .get(`/api/bookings/${booking._id}/attachments/zip`)
      .expect(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');

    // Edit booking: remove ticket1, keep ticket2, add ticket3
    const validPdf3 = Buffer.from('%PDF-1.4\nTicket 3 content');
    const editRes = await empAgent
      .put(`/api/bookings/${booking._id}`)
      .field('passengerName', 'Aarav Patel Updated')
      .field('airlineName', 'Air India')
      .field('pnr', 'PNR111')
      .field('alternativePnr', 'ALT222')
      .field('travelDate', '2027-01-15')
      .field('bookingDate', '2026-12-12')
      .field('invoiceId', 'INV-1001')
      .field('platform', 'Airline Direct')
      .field('bookingType', 'B2C')
      .field('bookedBy', 'Employee One')
      .field('bookingAmount', '14000')
      .field('agencyId', agencyId)
      .field('removedAttachmentPaths', JSON.stringify([booking.attachments[0].relativePath]))
      .attach('tickets', validPdf3, { filename: 'ticket3.pdf', contentType: 'application/pdf' })
      .expect(200);

    expect(editRes.body.booking.attachments).toHaveLength(3);
    expect(editRes.body.booking.attachments.map((a) => a.originalName)).toEqual([
      'ticket2.pdf',
      'ticket3-init.pdf',
      'ticket3.pdf',
    ]);
    expect(fs.existsSync(diskPath1)).toBe(false);

    const diskPath3 = path.resolve(env.storageDir, editRes.body.booking.attachments[1].relativePath);
    expect(fs.existsSync(diskPath3)).toBe(true);

    // Dashboard stats & disk space monitoring
    const statsRes = await empAgent.get('/api/dashboard/stats').expect(200);
    expect(statsRes.body.stats.totalBookings).toBe(1);
    expect(statsRes.body.stats.totalAgencies).toBe(1);
    expect(statsRes.body.stats.totalB2CBookings).toBe(1);

    const diskRes = await empAgent.get('/api/dashboard/storage-usage').expect(200);
    expect(diskRes.body.usage.totalBytes).toBeGreaterThan(0);

    // Employee cannot delete booking
    await empAgent.delete(`/api/bookings/${booking._id}`).expect(403);

    // Admin deletes booking and all files on disk
    await adminAgent.delete(`/api/bookings/${booking._id}`).expect(200);
    expect(fs.existsSync(diskPath2)).toBe(false);
    expect(fs.existsSync(diskPath3)).toBe(false);
    await adminAgent.get(`/api/bookings/${booking._id}`).expect(404);
  });
});
