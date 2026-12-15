/**
 * Shared Mongoose schema options matching Laravel's `created_at` / `updated_at`
 * timestamps and exposing a string `id` property alongside `_id`.
 */
function buildSchemaOptions({ hiddenFields = [], virtuals = true } = {}) {
  const transform = (_doc, ret) => {
    if (ret._id) {
      ret.id = ret._id.toString();
    }
    delete ret.__v;
    for (const field of hiddenFields) {
      delete ret[field];
    }
    return ret;
  };

  return {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals, transform },
    toObject: { virtuals, transform },
  };
}

module.exports = { buildSchemaOptions };
