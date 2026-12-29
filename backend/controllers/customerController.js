const customerService = require('../services/customerService');

async function list(req, res) {
  const result = await customerService.list(req.query);
  res.json(result);
}

async function getById(req, res) {
  const customer = await customerService.getById(req.params.id);
  res.json({ customer });
}

async function create(req, res) {
  const { first_name, last_name, email, phone, address } = req.body;
  const customer = await customerService.create({ first_name, last_name, email, phone, address });
  res.status(201).json({ message: 'Customer created successfully.', customer });
}

async function update(req, res) {
  const { first_name, last_name, email, phone, address } = req.body;
  const customer = await customerService.update(req.params.id, {
    first_name,
    last_name,
    email,
    phone,
    address,
  });
  res.json({ message: 'Customer updated successfully.', customer });
}

async function remove(req, res) {
  const result = await customerService.remove(req.params.id);
  res.json(result);
}

module.exports = { list, getById, create, update, remove };
