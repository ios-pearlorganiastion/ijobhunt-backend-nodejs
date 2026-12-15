const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const jobSchema = new mongoose.Schema(
  {
    employer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    company_name: { type: String, default: null },
    no_of_employee: { type: String, default: null },
    employer_name: { type: String, default: null },
    employer_phone: { type: String, default: null },
    job_title: { type: String, required: true },
    job_desc: { type: String, required: true },
    salary: { type: Number, default: null },
    currency: { type: String, default: null },
    country: { type: String, required: true },
    job_location: { type: String, required: true },
    job_type: { type: String, required: true },
    status: { type: String, default: '0' },
    seo: {
      title: { type: String, default: null },
      permalink: { type: String, default: null },
    },
  },
  buildSchemaOptions()
);

jobSchema.virtual('myCompany', {
  ref: 'Company',
  localField: 'employer_id',
  foreignField: 'employer_id',
  justOne: true,
});

jobSchema.virtual('myUser', {
  ref: 'User',
  localField: 'employer_id',
  foreignField: '_id',
  justOne: true,
});

module.exports = mongoose.model('Job', jobSchema);
