const authService = require('../services/authService');

async function register(req, res) {
  const { full_name, email, password } = req.body;
  // Only these three fields are read; role/is_active can never be set by the public.
  const user = await authService.register({ full_name, email, password });
  res.status(201).json({
    message: 'Account created successfully. You can now sign in.',
    user,
  });
}

async function login(req, res) {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });
  res.json({ message: 'Signed in successfully.', ...result });
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function logout(req, res) {
  await authService.logout(req.user.user_id);
  res.json({ message: 'Logged out successfully.' });
}

async function updateProfile(req, res) {
  const user = await authService.updateProfile(req.user.user_id, { full_name: req.body.full_name });
  res.json({ message: 'Profile updated successfully.', user });
}

async function changePassword(req, res) {
  const result = await authService.changePassword(req.user.user_id, {
    current_password: req.body.current_password,
    new_password: req.body.new_password,
  });
  res.json(result);
}

module.exports = { register, login, me, logout, updateProfile, changePassword };
