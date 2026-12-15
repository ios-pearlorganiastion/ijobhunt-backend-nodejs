const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    remember_token: { type: String, default: null },
  },
  buildSchemaOptions({ hiddenFields: ['password', 'remember_token'] })
);

module.exports = mongoose.model('Admin', adminSchema, 'admins');
