const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, unique: true, sparse: true, trim: true, default: undefined },
    email_verified_at: { type: Date, default: null },
    password: { type: String, required: true },
    remember_token: { type: String, default: null },
    user_type: { type: String, default: null },
    device_token: { type: String, default: null },
    payment_status: { type: Number, default: 0 },
    payment_date: { type: Date, default: null },
    purchase_id: { type: String, default: null },
    job_title: { type: String, default: null },
    country: { type: String, default: null },

    // Extended profile fields from User::$fillable
    dateofbirth: { type: String, default: null },
    profession: { type: String, default: null },
    address: { type: String, default: null },
    aboutyourself: { type: String, default: null },
    image: { type: String, default: null },
    degreetitle: { type: String, default: null },
    institutename: { type: String, default: null },
    degreestartdate: { type: String, default: null },
    degreeenddate: { type: String, default: null },
    degreepercent: { type: String, default: null },
    degreegrade: { type: String, default: null },
    degreedetails: { type: String, default: null },
    organizationname: { type: String, default: null },
    jobstartDate: { type: String, default: null },
    jobendDate: { type: String, default: null },
    stillWorking: { type: String, default: null },
    yourole: { type: String, default: null },
    jobdetails: { type: String, default: null },
  },
  buildSchemaOptions({ hiddenFields: ['password', 'remember_token'] })
);

userSchema.virtual('myJobs', {
  ref: 'Job',
  localField: '_id',
  foreignField: 'employer_id',
});

userSchema.virtual('myCompany', {
  ref: 'Company',
  localField: '_id',
  foreignField: 'employer_id',
  justOne: true,
});

userSchema.virtual('profile_photo')
  .get(function getProfilePhoto() {
    return this.image;
  })
  .set(function setProfilePhoto(value) {
    this.image = value;
  });

module.exports = mongoose.model('User', userSchema);
