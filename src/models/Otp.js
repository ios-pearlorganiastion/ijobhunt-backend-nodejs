const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const otpSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    otp: { type: Number, required: true },
  },
  buildSchemaOptions()
);

otpSchema.index({ otp: 1 });

module.exports = mongoose.model('Otp', otpSchema, 'otp');
