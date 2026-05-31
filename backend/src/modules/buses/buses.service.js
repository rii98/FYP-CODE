const { Prisma } = require('@prisma/client');
const prisma = require('../../lib/prisma');
const AppError = require('../../utils/AppError');
const { cleanInput } = require('../../utils/sanitize');
const { buildPagination, toPaginatedResult } = require('../../utils/pagination');

const busSelect = {
  id: true,
  busNumber: true,
  busName: true,
  operator: true,
  busType: true,
  totalSeats: true,
  status: true,
  driverName: true,
  driverContact: true,
  amenities: true,
  image: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      trips: true,
      seats: true
    }
  }
};

const normalizeBusInput = (payload) => {
  const data = {};

  if (payload.busNumber !== undefined) data.busNumber = cleanInput(payload.busNumber).toUpperCase();
  if (payload.busName !== undefined) data.busName = cleanInput(payload.busName);
  if (payload.operator !== undefined) data.operator = cleanInput(payload.operator);
  if (payload.busType !== undefined) data.busType = cleanInput(payload.busType);
  if (payload.totalSeats !== undefined) data.totalSeats = Number(payload.totalSeats);
  if (payload.driverName !== undefined) data.driverName = cleanInput(payload.driverName) || null;
  if (payload.driverContact !== undefined) data.driverContact = cleanInput(payload.driverContact) || null;
  if (payload.status !== undefined) data.status = payload.status;
  if (payload.image !== undefined) data.image = cleanInput(payload.image) || null;
  if (payload.amenities !== undefined) data.amenities = payload.amenities;

  return data;
};

const createDefaultSeats = (totalSeats) =>
  Array.from({ length: totalSeats }).map((_, index) => ({
    seatNumber: index + 1,
    label: `S${index + 1}`
  }));

const createBus = async (payload) => {
  const data = normalizeBusInput(payload);

  try {
    return await prisma.bus.create({
      data: {
        ...data,
        seats: {
          create: createDefaultSeats(data.totalSeats)
        }
      },
      select: busSelect
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('Bus number already exists', 409, [{ field: 'busNumber', message: 'Bus number already exists' }]);
    }
    throw error;
  }
};

const listBuses = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const search = cleanInput(query.search || '');
  const sortBy = query.sortBy || 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          OR: [
            { busNumber: { contains: search } },
            { busName: { contains: search } },
            { operator: { contains: search } },
            { driverName: { contains: search } }
          ]
        }
      : {})
  };

  const [items, total] = await Promise.all([
    prisma.bus.findMany({
      where,
      skip,
      take: limit,
      select: busSelect,
      orderBy: { [sortBy]: sortOrder }
    }),
    prisma.bus.count({ where })
  ]);

  return toPaginatedResult({ items, total, page, limit });
};

const getBusById = async (id) => {
  const bus = await prisma.bus.findUnique({
    where: { id },
    select: {
      ...busSelect,
      seats: {
        orderBy: { seatNumber: 'asc' }
      }
    }
  });

  if (!bus) {
    throw new AppError('Bus not found', 404);
  }

  return bus;
};

const updateBus = async (id, payload) => {
  const existing = await prisma.bus.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Bus not found', 404);
  }

  const data = normalizeBusInput(payload);
  if (Object.keys(data).length === 0) {
    throw new AppError('No valid fields provided to update', 400);
  }

  if (data.totalSeats && data.totalSeats < existing.totalSeats) {
    const bookedSeats = await prisma.bookingSeat.count({
      where: {
        trip: { busId: id }
      }
    });

    if (bookedSeats > data.totalSeats) {
      throw new AppError('Cannot reduce seats below currently booked seat count', 400);
    }
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const updatedBus = await tx.bus.update({
        where: { id },
        data,
        select: busSelect
      });

      if (data.totalSeats && data.totalSeats !== existing.totalSeats) {
        if (data.totalSeats > existing.totalSeats) {
          const newSeats = Array.from({ length: data.totalSeats - existing.totalSeats }).map((_, index) => ({
            busId: id,
            seatNumber: existing.totalSeats + index + 1,
            label: `S${existing.totalSeats + index + 1}`
          }));

          await tx.busSeat.createMany({ data: newSeats });
        } else {
          await tx.busSeat.deleteMany({
            where: {
              busId: id,
              seatNumber: { gt: data.totalSeats }
            }
          });
        }
      }

      return updatedBus;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('Bus number already exists', 409, [{ field: 'busNumber', message: 'Bus number already exists' }]);
    }
    throw error;
  }
};

const updateBusStatus = async (id, status) => {
  const bus = await prisma.bus.findUnique({ where: { id } });
  if (!bus) {
    throw new AppError('Bus not found', 404);
  }

  return prisma.bus.update({
    where: { id },
    data: { status },
    select: busSelect
  });
};

const deleteBus = async (id) => {
  const bus = await prisma.bus.findUnique({ where: { id } });
  if (!bus) {
    throw new AppError('Bus not found', 404);
  }

  const activeTrip = await prisma.trip.findFirst({
    where: {
      busId: id,
      status: {
        in: ['SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'DELAYED']
      }
    },
    select: { id: true }
  });

  if (activeTrip) {
    throw new AppError('Cannot delete bus with active trips assigned', 409);
  }

  const anyTrip = await prisma.trip.findFirst({
    where: { busId: id },
    select: { id: true }
  });

  if (anyTrip) {
    throw new AppError('Cannot delete bus with trip history. Set status to INACTIVE instead.', 409);
  }

  await prisma.bus.delete({ where: { id } });
  return { id };
};

module.exports = {
  createBus,
  listBuses,
  getBusById,
  updateBus,
  updateBusStatus,
  deleteBus
};
