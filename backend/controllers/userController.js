const userService = require('../services/userService');

async function list(req, res) {
  const result = await userService.list(req.query);
  res.json(result);
}

async function updateStatus(req, res) {
  const user = await userService.updateStatus(req.user.user_id, req.params.id, req.body.is_active);
  res.json({
    message: user.is_active
      ? `${user.full_name} has been activated.`
      : `${user.full_name} has been deactivated.`,
    user,
  });
}

async function updateRole(req, res) {
  const user = await userService.updateRole(req.user.user_id, req.params.id, req.body.role);
  res.json({
    message: `${user.full_name} is now ${user.role === 'ADMIN' ? 'an Administrator' : 'a Staff member'}.`,
    user,
  });
}

module.exports = { list, updateStatus, updateRole };
