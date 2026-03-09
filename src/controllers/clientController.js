const Client = require('../models/Client');

// ➕ Create Client
const createClient = async (req, res) => {
  try {
    const { fullName, gender, phone } = req.body;

    if (!fullName || !gender) {
      return res.status(400).json({ message: 'Full name and gender are required' });
    }

    const client = await Client.create({
      fullName,
      gender,
      phone,
    });

    res.status(201).json(client);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// 📄 Get all clients (with pagination and search)
const getClients = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search || "";

    // Build query for search (name, phone)
    let query = {};
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    // Get clients with pagination
    const clients = await Client.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Client.countDocuments(query);

    // Ensure clients is always an array
    const clientsArray = Array.isArray(clients) ? clients : [];
    
    res.json({
      clients: clientsArray,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit
      }
    });
  } catch (error) {
    console.error("Get clients error:", error);
    // Return empty array structure on error
    res.status(500).json({ 
      clients: [],
      pagination: {
        currentPage: 1,
        totalPages: 0,
        totalItems: 0,
        itemsPerPage: limit
      },
      message: 'Server error' 
    });
  }
};

// ✏️ Update client
const updateClient = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    client.fullName = req.body.fullName || client.fullName;
    client.gender = req.body.gender || client.gender;
    client.phone = req.body.phone || client.phone;

    const updatedClient = await client.save();
    res.json(updatedClient);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ❌ Delete client
const deleteClient = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    await client.deleteOne();

    res.json({ message: 'Client deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
const getClientById = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    res.json(client);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createClient,
  getClients,
  updateClient,
  deleteClient,
  getClientById,
};
