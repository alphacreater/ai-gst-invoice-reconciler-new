// MongoDB connection (Mongoose).
// If MONGO_URI is not set, or Mongo is not reachable, the app does NOT crash:
// it logs a warning and runs on the in-memory store (see src/store/index.js).
// That is how the demo and the tests run on a machine without mongod.
// Set MONGO_URI in .env (see .env.example) to use a real database.
const mongoose = require('mongoose');

let connected = false;

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.log('[db] No MONGO_URI set — running on in-memory store (demo mode).');
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
    connected = true;
    console.log('[db] Connected to MongoDB.');
    return true;
  } catch (err) {
    connected = false;
    console.log('[db] MongoDB not reachable, falling back to in-memory store:', err.message);
    return false;
  }
}

function isMongoConnected() {
  return connected && mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isMongoConnected, mongoose };
