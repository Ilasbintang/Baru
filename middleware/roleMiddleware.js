// Hak akses ditegakkan di server (REQ-AUT-04, SEC-03)
const roleMiddleware = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "Akses ditolak." });
  }
  next();
};

module.exports = roleMiddleware;
