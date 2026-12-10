const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

dotenv.config();

const ADMIN_EMAIL = process.argv[2] || 'admin@localconnect.com';
const ADMIN_USERNAME = process.argv[3] || 'localadmin';
const ADMIN_PASSWORD = process.argv[4] || 'Admin@12345';

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 6000,
    });

    let user = await User.findOne({
      $or: [{ email: ADMIN_EMAIL }, { username: ADMIN_USERNAME }],
    });

    if (user) {
      user.email = ADMIN_EMAIL;
      user.username = ADMIN_USERNAME;
      user.password = ADMIN_PASSWORD;
      user.role = 'admin';
      user.status = 'active';
      await user.save();
      console.log('ADMIN_UPDATED', user.username, user.email);
    } else {
      user = await User.create({
        name: 'LocalConnect Admin',
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        role: 'admin',
        status: 'active',
        location: {
          city: 'Bangalore',
          area: 'Central',
          pincode: '560001',
        },
      });
      console.log('ADMIN_CREATED', user.username, user.email);
    }

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
};

run();
