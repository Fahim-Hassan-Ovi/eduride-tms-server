const Joi = require('joi');

const vehicleSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  number: Joi.string().optional().allow(''),
  regNumber: Joi.string().optional().allow(''),
  picture: Joi.string().optional().allow(''),
  // Removed driver and route - these belong to Bus instances
});

const routeSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  path: Joi.array().items(Joi.array().length(2).items(Joi.number())).optional(),
  stops: Joi.array().items(Joi.string()).optional().default([]),
  start: Joi.string().optional().allow(''),
  end: Joi.string().optional().allow(''),
  departure: Joi.string().optional().allow(''),
  arrival: Joi.string().optional().allow(''),
});

const driverSchema = Joi.object({ 
  id: Joi.string().required(), 
  name: Joi.string().required(), 
  phone: Joi.string().optional().allow(''), 
  email: Joi.string().email().required(), // Required - must match User email
  picture: Joi.string().optional().allow('') 
});

const busSchema = Joi.object({ 
  id: Joi.string().required(), 
  plate: Joi.string().optional().allow('', null).default(''), 
  vehicleId: Joi.string().optional().allow('', null).default(''), 
  capacity: Joi.number().optional(), 
  upDriver: Joi.string().optional().allow('', null).default(''), 
  downDriver: Joi.string().optional().allow('', null).default(''), 
  route: Joi.string().optional().allow('', null).default(''), 
  departure: Joi.string().optional().allow('', null).default(''), 
  stops: Joi.array().items(Joi.string()).optional().default([]),
  studentBus: Joi.boolean().optional().default(false),
  staffBus: Joi.boolean().optional().default(false)
});

const complaintSchema = Joi.object({ 
  id: Joi.string().required(), 
  student: Joi.string().optional().allow('', null).default(''), 
  driverId: Joi.string().optional().allow('', null).default(''), 
  message: Joi.string().required(), 
  status: Joi.string().valid('open','resolved','in_progress').optional().default('open'), 
  feedback: Joi.string().optional().allow('', null).default('') 
});

const userRegister = Joi.object({ 
  email: Joi.string().email().required(), 
  password: Joi.string().min(8).required(), 
  name: Joi.string().optional().allow(''), 
  role: Joi.string().valid('admin','teacher','student','driver','staff').optional(),
  phone: Joi.string().optional().allow(''),
  picture: Joi.string().optional().allow('')
});

module.exports = { vehicleSchema, routeSchema, driverSchema, busSchema, complaintSchema, userRegister };


