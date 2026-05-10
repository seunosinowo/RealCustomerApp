const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

// Hash password
const hashPassword = async (password) => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

// Compare password
const comparePassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};

// Generate JWT tokens
const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  const refreshToken = jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );

  return { accessToken, refreshToken };
};

// Generate email verification token
const generateEmailToken = () => {
  return uuidv4();
};

// Generate password reset token
const generatePasswordResetToken = () => {
  return {
    token: uuidv4(),
    expiry: new Date(Date.now() + 3600000) // 1 hour from now
  };
};

// Verify JWT token
const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

// Generate secure random string
const generateSecureToken = () => {
  return uuidv4();
};

module.exports = {
  hashPassword,
  comparePassword,
  generateTokens,
  generateEmailToken,
  generatePasswordResetToken,
  verifyToken,
  generateSecureToken
};
