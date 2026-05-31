const express = require('express');
const asyncHandler = require('../../middleware/asyncHandler');
const validateRequest = require('../../middleware/validateRequest');
const { authenticate, requireAdmin } = require('../../middleware/auth');
const controller = require('./buses.controller');
const {
  listBusesValidation,
  busIdValidation,
  createBusValidation,
  updateBusValidation,
  updateBusStatusValidation
} = require('./buses.validation');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/', listBusesValidation, validateRequest, asyncHandler(controller.listBuses));
router.post('/', createBusValidation, validateRequest, asyncHandler(controller.createBus));
router.get('/:id', busIdValidation, validateRequest, asyncHandler(controller.getBusById));
router.put('/:id', updateBusValidation, validateRequest, asyncHandler(controller.updateBus));
router.patch('/:id/status', updateBusStatusValidation, validateRequest, asyncHandler(controller.updateBusStatus));
router.delete('/:id', busIdValidation, validateRequest, asyncHandler(controller.deleteBus));

module.exports = router;

