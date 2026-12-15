const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const companySchema = new mongoose.Schema(
  {
    comapny_name: { type: String, default: null },
    no_of_employee: { type: String, default: null },
    employer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    employer_name: { type: String, default: null },
    phone_code: { type: String, default: null },
    phone_number: { type: String, default: null },
    email: { type: String, default: null },
    country: { type: String, default: null },
    about_company: { type: String, default: null },
    address: { type: String, default: null },
    image: { type: String, default: null },
    image_ext: { type: String, default: null },
    logo: { type: String, default: null },
    banner: { type: String, default: null },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    seo: {
      title: { type: String, default: null },
      slug: { type: String, default: null },
    },
  },
  buildSchemaOptions()
);

companySchema.virtual('myJobs', {
  ref: 'Job',
  localField: 'employer_id',
  foreignField: 'employer_id',
});

companySchema.virtual('myOwner', {
  ref: 'User',
  localField: 'employer_id',
  foreignField: '_id',
  justOne: true,
});

companySchema.virtual('myRating', {
  ref: 'Rating',
  localField: '_id',
  foreignField: 'company_id',
});

module.exports = mongoose.model('Company', companySchema);
