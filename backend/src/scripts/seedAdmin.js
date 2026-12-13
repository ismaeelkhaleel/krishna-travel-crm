import readline from 'readline';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';

function ask(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function seedAdmin() {
  await connectDatabase();

  try {
    const existingAdmin = await User.findOne({ role: 'ADMIN' });
    if (existingAdmin) {
      console.log(`An ADMIN account already exists (${existingAdmin.username}). Skipping seed.`);
      return;
    }

    const name =
      (process.env.SEED_ADMIN_NAME || '').trim() ||
      (await ask('Admin Full Name: ')).trim() ||
      'System Administrator';
    const username = (
      (process.env.SEED_ADMIN_USERNAME || '').trim() ||
      (await ask('Admin Username: ')).trim()
    ).toLowerCase();
    const email = (
      (process.env.SEED_ADMIN_EMAIL || '').trim() ||
      (await ask('Admin Email (optional): ')).trim()
    ).toLowerCase();
    const password =
      process.env.SEED_ADMIN_PASSWORD || (await ask('Admin Password (min 8 chars): '));

    if (!username || username.length < 3) {
      throw new Error('Admin username must be at least 3 characters.');
    }
    if (!password || password.length < 8) {
      throw new Error('Admin password must be at least 8 characters.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await User.create({
      name,
      username,
      ...(email ? { email } : {}),
      passwordHash,
      role: 'ADMIN',
      isActive: true,
    });

    console.log(`ADMIN user created successfully: ${admin.username}`);
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err.message);
  process.exit(1);
});
