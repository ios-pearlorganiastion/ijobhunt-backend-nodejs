const mongoose = require('mongoose');
const config = require('./env');

async function connectDB(uri = config.mongodbUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = { connectDB };
