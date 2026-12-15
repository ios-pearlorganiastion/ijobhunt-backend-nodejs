const { connectDB } = require('../config/db');
const { Country, Admin } = require('../models');
const { hashPassword } = require('../utils/password');

const INITIAL_COUNTRIES = [
  { name: 'India', phonecode: '91' },
  { name: 'United States', phonecode: '1' },
  { name: 'United Kingdom', phonecode: '44' },
  { name: 'Canada', phonecode: '1' },
  { name: 'Australia', phonecode: '61' },
  { name: 'United Arab Emirates', phonecode: '971' },
];

async function seed() {
  await connectDB();

  for (const item of INITIAL_COUNTRIES) {
    await Country.findOneAndUpdate(
      { name: item.name },
      { $set: item },
      { upsert: true, new: true }
    );
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@ijobhunt.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await Admin.create({
      name: 'Super Admin',
      email: adminEmail,
      password: await hashPassword(adminPassword),
    });
  }

  console.log('Seed completed: countries and admin ensured.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
