const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

const User = require('../models/User');

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

const seedAdmin = async () => {
  try {
    // connect DB
    await mongoose.connect(MONGO_URI);

    // check if admin already exists
    const adminExists = await User.findOne({ role: 'admin' });

    if (adminExists) {
      console.log('Admin already exists');
      process.exit();
    }

    // hash password
    const hashedPassword = await bcrypt.hash('admin123', 10);

    // create admin
    await User.create({
      name: 'Super Admin',
      email: 'admin@gym.com',
      password: hashedPassword,
      role: 'admin',
    });

    console.log('Admin account created successfully');
    process.exit();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

seedAdmin();
