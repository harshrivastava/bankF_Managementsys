const accountService = require('../services/accountService');

async function list(req, res) {
  const result = await accountService.list(req.query);
  res.json(result);
}

async function getById(req, res) {
  const account = await accountService.getById(req.params.id);
  res.json({ account });
}

async function getTransactions(req, res) {
  const { transactions, ...account } = await accountService.getById(req.params.id);
  res.json({ account, transactions });
}

async function create(req, res) {
  const { customer_id, account_type, balance, opening_date } = req.body;
  const account = await accountService.create({ customer_id, account_type, balance, opening_date });
  res.status(201).json({ message: 'Account opened successfully.', account });
}

async function update(req, res) {
  const { account_type, balance, opening_date } = req.body;
  const account = await accountService.update(req.params.id, { account_type, balance, opening_date });
  res.json({ message: 'Account updated successfully.', account });
}

module.exports = { list, getById, getTransactions, create, update };
