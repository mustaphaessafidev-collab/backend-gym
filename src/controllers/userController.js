const User = require('../models/User');
const bcrypt = require('bcryptjs');

// ➕ Create Worker (Admin only)
const createWorker = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // validation
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // create worker
    const worker = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'worker',
    });

    res.status(201).json({
      id: worker._id,
      name: worker.name,
      email: worker.email,
      role: worker.role,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
const getWorkers = async (req, res) => {
  try {
    const workers = await User.find({ role: "worker" }).select("-password");
    res.json(workers);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
const deleteWorker = async (req, res) => {
  const { id } = req.params;
  const worker = await User.findByIdAndDelete(id);

  if (!worker) {
    return res.status(404).json({ message: "Worker not found" });
  }

  res.json({ message: "Worker deleted" });
};
const toggleWorkerStatus = async (req, res) => {
  const { id } = req.params;

  const worker = await User.findById(id);
  if (!worker) {
    return res.status(404).json({ message: "Worker not found" });
  }

  worker.isActive = !worker.isActive;
  await worker.save();

  res.json(worker);
};
module.exports = {
  createWorker,
  getWorkers,
  deleteWorker,
  toggleWorkerStatus,
};
