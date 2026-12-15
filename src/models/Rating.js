const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const ratingSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rating_count: { type: Number, default: 0 },
    company_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
  },
  buildSchemaOptions()
);

ratingSchema.virtual('myCompany', {
  ref: 'Company',
  localField: 'company_id',
  foreignField: '_id',
  justOne: true,
});

module.exports = mongoose.model('Rating', ratingSchema, 'ratings');
