const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'bau_fixed_test_secret_2026';

// Verifies the "Authorization: Bearer <token>" header and puts the payload on req.user
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token missing or unauthorized' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired session token' });
    req.user = user;
    next();
  });
};

// Restricts access to specific roles
const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  const userRole = req.user.role;
  if (allowedRoles.includes(userRole)) {
    return next();
  }
  // Allow SUPERVISOR if they are part of the allowedRoles (already covered)
  return res.status(403).json({ error: 'غير مسموح بالدخول إلى هذه اللوحة' });
};

module.exports = { JWT_SECRET, authenticateToken, authorizeRoles };
