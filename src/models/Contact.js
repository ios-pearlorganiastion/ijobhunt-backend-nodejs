const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const contactSchema = new mongoose.Schema(
  {
    name: { type: String, default: null },
    email: { type: String, default: null },
    number: { type: String, default: null },
    message: { type: String, default: null },
  },
  buildSchemaOptions()
);

module.exports = mongoose.model('Contact', contactSchema, 'contacts');
