const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const countrySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phonecode: { type: String, default: null },
  },
  buildSchemaOptions()
);

module.exports = mongoose.model('Country', countrySchema, 'countries');
