const fraudAlertService = require('../services/fraudAlertService');

async function list(req, res) {
  const result = await fraudAlertService.list(req.query);
  res.json(result);
}

async function getById(req, res) {
  const alert = await fraudAlertService.getById(req.params.id);
  res.json({ alert });
}

async function updateStatus(req, res) {
  const alert = await fraudAlertService.updateStatus(req.params.id, req.body.alert_status);
  res.json({ message: `Alert status updated to "${alert.alert_status}".`, alert });
}

module.exports = { list, getById, updateStatus };
