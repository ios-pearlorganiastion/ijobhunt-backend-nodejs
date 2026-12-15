const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), SALT_ROUNDS);
}

/**
 * Verifies a plaintext password against bcrypt hashes, including Laravel `$2y$` hashes.
 */
async function verifyPassword(plainPassword, hashedPassword) {
  if (!plainPassword || !hashedPassword) {
    return false;
  }
  const normalizedHash = hashedPassword.startsWith('$2y$')
    ? `$2a$${hashedPassword.slice(4)}`
    : hashedPassword;
  return bcrypt.compare(String(plainPassword), normalizedHash);
}

module.exports = { hashPassword, verifyPassword };
