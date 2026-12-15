const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    seo: {
      title: { type: String, default: null },
      slug: { type: String, default: null },
    },
  },
  buildSchemaOptions()
);

module.exports = mongoose.model('Category', categorySchema, 'categories');
