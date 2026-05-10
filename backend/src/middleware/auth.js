const jwt = require('jsonwebtoken');
const { prisma } = require('../config/database');

// Protect routes - require authentication
const protect = async (req, res, next) => {
  try {
    let token;

    // Get token from header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // Check if token exists
    if (!token) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if session exists and is valid
    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true }
    });

    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }

    // Update last active time
    await prisma.session.update({
      where: { id: session.id },
      data: { lastActiveAt: new Date() }
    });

    // Add user to request object
    req.user = session.user;
    req.session = session;

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ error: 'Invalid token.' });
  }
};

// Check if user has specific role in organization
const requireRole = (roles) => {
  return async (req, res, next) => {
    try {
      const { organizationId } = req.params;
      const userId = req.user.id;

      const membership = await prisma.organizationMember.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId
          }
        }
      });

      if (!membership) {
        return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
      }

      if (!roles.includes(membership.role)) {
        return res.status(403).json({ error: 'Access denied. Insufficient permissions.' });
      }

      req.membership = membership;
      next();
    } catch (error) {
      console.error('Role middleware error:', error);
      return res.status(500).json({ error: 'Server error checking permissions.' });
    }
  };
};

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const session = await prisma.session.findUnique({
        where: { token },
        include: { user: true }
      });

      if (session && session.expiresAt >= new Date()) {
        req.user = session.user;
        req.session = session;
      }
    }

    next();
  } catch (error) {
    // Silently continue if auth fails
    next();
  }
};

module.exports = { protect, requireRole, optionalAuth };
