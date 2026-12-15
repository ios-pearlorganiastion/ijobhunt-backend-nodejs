const crypto = require('crypto');
const mongoose = require('mongoose');
const { buildSchemaOptions } = require('./schemaOptions');

const personalAccessTokenSchema = new mongoose.Schema(
  {
    tokenable_type: { type: String, required: true, default: 'User', enum: ['User', 'Admin'] },
    tokenable_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'tokenable_type',
    },
    name: { type: String, required: true, default: 'my-app-token' },
    token: { type: String, required: true, unique: true },
    abilities: { type: [String], default: ['*'] },
    last_used_at: { type: Date, default: null },
  },
  buildSchemaOptions()
);

personalAccessTokenSchema.index({ tokenable_type: 1, tokenable_id: 1 });

/**
 * Generates a Sanctum-compatible `<id>|<plainToken>` string and persists its SHA-256 hash.
 */
personalAccessTokenSchema.statics.createToken = async function createToken(
  tokenableId,
  name = 'my-app-token',
  tokenableType = 'User',
  abilities = ['*']
) {
  const plainSecret = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(plainSecret).digest('hex');

  const doc = await this.create({
    tokenable_type: tokenableType,
    tokenable_id: tokenableId,
    name,
    token: hashedToken,
    abilities,
  });

  return {
    accessToken: doc,
    plainTextToken: `${doc._id.toString()}|${plainSecret}`,
  };
};

/**
 * Finds a token record from either `<id>|<plainSecret>` or a raw token secret.
 */
personalAccessTokenSchema.statics.findToken = async function findToken(plainTextToken) {
  if (!plainTextToken || typeof plainTextToken !== 'string') {
    return null;
  }

  const trimmed = plainTextToken.replace(/^Bearer\s+/i, '').trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.includes('|')) {
    const [idPart, secretPart] = trimmed.split('|', 2);
    if (!mongoose.Types.ObjectId.isValid(idPart) || !secretPart) {
      return null;
    }
    const hashed = crypto.createHash('sha256').update(secretPart).digest('hex');
    const record = await this.findOne({ _id: idPart, token: hashed }).populate('tokenable_id');
    if (record) {
      record.last_used_at = new Date();
      await record.save();
    }
    return record;
  }

  const hashed = crypto.createHash('sha256').update(trimmed).digest('hex');
  const record = await this.findOne({ token: hashed }).populate('tokenable_id');
  if (record) {
    record.last_used_at = new Date();
    await record.save();
  }
  return record;
};

module.exports = mongoose.model('PersonalAccessToken', personalAccessTokenSchema, 'personal_access_tokens');
