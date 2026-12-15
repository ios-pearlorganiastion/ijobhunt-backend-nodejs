const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const likeJobSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    job_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  },
  buildSchemaOptions()
);

likeJobSchema.index({ user_id: 1, job_id: 1 }, { unique: true });

likeJobSchema.virtual('job', {
  ref: 'Job',
  localField: 'job_id',
  foreignField: '_id',
  justOne: true,
});

module.exports = mongoose.model('LikeJob', likeJobSchema, 'likesjobs');
