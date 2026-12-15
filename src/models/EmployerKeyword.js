const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const employerKeywordSchema = new mongoose.Schema(
  {
    company_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    keywords: { type: String, default: null },
  },
  buildSchemaOptions()
);

employerKeywordSchema.index({ keywords: 'text' });
employerKeywordSchema.index({ company_id: 1 });

module.exports = mongoose.model('EmployerKeyword', employerKeywordSchema, 'employerkeywords');
