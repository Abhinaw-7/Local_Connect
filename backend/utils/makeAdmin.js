const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

dotenv.config();

const identifier = process.argv[2]?.trim();

if (!identifier) {
  console.error('Usage: node utils/makeAdmin.js <email-or-username>');
  process.exit(1);
}

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const clean = identifier.replace(/^@+/, '').toLowerCase();
    const user = await User.findOne({
      $or: [{ email: identifier }, { email: clean }, { username: clean }],
    });

    if (!user) {
      console.error(`No user found matching "${identifier}".`);
      process.exit(1);
    }

    user.role = 'admin';
    await user.save();
    console.log(`Success! "${user.name}" (@${user.username}) is now an admin.`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
};

run();
