const mongoose = require('mongoose');

let reconnectTimer = null;
let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('error', (err) => {
    console.error(`[MongoDB] Connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected. Attempting reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[MongoDB] Reconnected cleanly.');
  });
};

const connectDB = async (attempt = 1) => {
  if (!process.env.MONGO_URI) {
    console.error('[MongoDB] MONGO_URI is not defined in environment variables.');
    return false;
  }

  attachConnectionListeners();

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    const retryDelayMs = Math.min(30000, 5000 * attempt);
    console.error(`[MongoDB] Connection Error (attempt ${attempt}): ${error.message}`);
    console.error('Make sure your IP is whitelisted in MongoDB Atlas Network Access.');
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      connectDB(attempt + 1);
    }, retryDelayMs);
    if (typeof reconnectTimer.unref === 'function') reconnectTimer.unref();
    return false;
  }
};

module.exports = connectDB;
