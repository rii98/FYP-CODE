const busesService = require('./buses.service');
const { ok } = require('../../utils/apiResponse');

const createBus = async (req, res) => {
  const bus = await busesService.createBus(req.body);
  return ok(res, bus, 'Bus created successfully', 201);
};

const listBuses = async (req, res) => {
  const result = await busesService.listBuses(req.query);
  return ok(res, result, 'Buses loaded');
};

const getBusById = async (req, res) => {
  const bus = await busesService.getBusById(Number(req.params.id));
  return ok(res, bus, 'Bus loaded');
};

const updateBus = async (req, res) => {
  const bus = await busesService.updateBus(Number(req.params.id), req.body);
  return ok(res, bus, 'Bus updated successfully');
};

const updateBusStatus = async (req, res) => {
  const bus = await busesService.updateBusStatus(Number(req.params.id), req.body.status);
  return ok(res, bus, 'Bus status updated');
};

const deleteBus = async (req, res) => {
  const result = await busesService.deleteBus(Number(req.params.id));
  return ok(res, result, 'Bus deleted successfully');
};

module.exports = {
  createBus,
  listBuses,
  getBusById,
  updateBus,
  updateBusStatus,
  deleteBus
};

