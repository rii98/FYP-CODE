const adminAuthService = require('./adminAuth.service');
const { ok } = require('../../utils/apiResponse');

const login = async (req, res) => {
  const data = await adminAuthService.loginAdmin(req.body);
  return ok(res, data, 'Admin login successful');
};

const me = async (req, res) => {
  const data = await adminAuthService.getCurrentAdmin(req.user.id);
  return ok(res, data, 'Admin profile loaded');
};

const logout = async (_req, res) => {
  return ok(res, null, 'Logged out successfully');
};

module.exports = {
  login,
  me,
  logout
};

