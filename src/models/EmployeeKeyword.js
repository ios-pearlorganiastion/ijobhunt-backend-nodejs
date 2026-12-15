const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const employeeKeywordSchema = new mongoose.Schema(
  {
    employee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    keywords: { type: String, default: null },
  },
  buildSchemaOptions()
);

employeeKeywordSchema.index({ keywords: 'text' });
employeeKeywordSchema.index({ employee_id: 1 });

module.exports = mongoose.model('EmployeeKeyword', employeeKeywordSchema, 'employeekeywords');
