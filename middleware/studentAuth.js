const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Login zaroori hai' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'student') {
      return res.status(403).json({ message: 'Student account se login karein' });
    }
    req.student = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Session expire ho gaya, fir se login karein' });
  }
};
