const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const { getLiveGps } = require('../services/gpsStore');
const { syncScheduleDatesIfStale } = require('../services/scheduleDates');

const prisma = new PrismaClient();

const toDayRange = (value) => {
  if (!value) {
    return null;
  }

  // Parse YYYY-MM-DD manually to create local date, avoiding UTC timezone differences
  const parts = value.split('-');
  let start;
  if (parts.length === 3) {
    start = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  } else {
    start = new Date(value);
  }

  if (Number.isNaN(start.getTime())) {
    return null;
  }

  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
};

const isToday = (dateStr) => {
  if (!dateStr) return false;
  const parts = dateStr.split('-');
  let searchDate;
  if (parts.length === 3) {
    searchDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  } else {
    searchDate = new Date(dateStr);
  }
  searchDate.setHours(0, 0, 0, 0);
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return searchDate.getTime() === today.getTime();
};

const isPast = (dateStr) => {
  if (!dateStr) return false;
  const parts = dateStr.split('-');
  let searchDate;
  if (parts.length === 3) {
    searchDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  } else {
    searchDate = new Date(dateStr);
  }
  searchDate.setHours(0, 0, 0, 0);
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return searchDate.getTime() < today.getTime();
};

const parseAmenities = (value) => {
  try {
    return JSON.parse(value || '[]');
  } catch (_error) {
    return [];
  }
};

const formatScheduleItem = (bus, schedule) => {
  const departed = hasDeparted(schedule);
  return {
    id: schedule.id,
    busId: bus.id,
    busName: bus.busName,
    operator: bus.operator,
    route: `${schedule.route.from} -> ${schedule.route.to}`,
    routeDetails: {
      from: schedule.route.from,
      to: schedule.route.to
    },
    from: schedule.route.from,
    to: schedule.route.to,
    price: schedule.price,
    originalPrice: schedule.originalPrice,
    departure: schedule.departureTime,
    arrival: schedule.arrivalTime,
    duration: schedule.route.duration,
    distance: `${schedule.route.distance} km`,
    seats: schedule._count.seats,
    totalSeats: bus.totalSeats,
    isFull: schedule.availableSeats <= 0,
    busType: bus.busType,
    rating: bus.rating,
    reviews: bus.reviews,
    amenities: parseAmenities(bus.amenities),
    cancellation: schedule.cancellation,
    boardingPoint: schedule.boardingPoint,
    droppingPoint: schedule.droppingPoint,
    image: bus.image || null,
    date: schedule.date,
    gps: getLiveGps(schedule),
    isAvailable: !departed,
    hasDeparted: departed,
    availabilityMessage: departed ? "Departed" : "Available"
  };
};

const hasDeparted = (schedule) => {
  const now = new Date();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Get schedule date and normalize to midnight
  let scheduleDate;
  if (schedule.date instanceof Date) {
    scheduleDate = new Date(schedule.date);
  } else {
    scheduleDate = new Date(schedule.date);
  }
  scheduleDate.setHours(0, 0, 0, 0);
  
  // If schedule date is not today, check if it's in the past
  if (scheduleDate.getTime() < today.getTime()) {
    return true; // Past date, so departed
  }
  
  // If schedule date is in the future, not departed
  if (scheduleDate.getTime() > today.getTime()) {
    return false; // Future date, not departed
  }
  
  // Schedule is today - check departure time
  let departureHour = 0;
  let departureMinutes = 0;
  const timeStr = String(schedule.departureTime || "").trim();
  const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
  if (match) {
    departureHour = parseInt(match[1], 10);
    departureMinutes = parseInt(match[2], 10);
    const ampm = match[3];
    if (ampm) {
      if (ampm.toUpperCase() === 'PM' && departureHour < 12) departureHour += 12;
      if (ampm.toUpperCase() === 'AM' && departureHour === 12) departureHour = 0;
    }
  } else {
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
      departureHour = parseInt(parts[0], 10) || 0;
      departureMinutes = parseInt(parts[1], 10) || 0;
    }
  }
  
  // Create departure datetime for today
  const departureDate = new Date();
  departureDate.setHours(departureHour, departureMinutes, 0, 0);

  // Mark as departed exactly when the scheduled time passes (no grace buffer).
  const bufferTimeMs = 0;

  // Bus has departed if current time is past its departure time
  return departureDate.getTime() <= (now.getTime() - bufferTimeMs);
};

// Converts a "hh:mm AM/PM" string into minutes-since-midnight for correct
// chronological ordering (plain string sort puts "01:00 PM" before "05:00 AM").
const departureMinutes = (timeStr) => {
  const match = String(timeStr || '').trim().match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
  if (!match) return 0;
  let hour = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3];
  if (ampm) {
    if (ampm.toUpperCase() === 'PM' && hour < 12) hour += 12;
    if (ampm.toUpperCase() === 'AM' && hour === 12) hour = 0;
  }
  return hour * 60 + minutes;
};

const fetchFeaturedBuses = async () => {
  // The default view should surface buses the user can actually still board, so
  // we show today's NOT-yet-departed buses first, then upcoming days. We must do
  // the departed-filtering in JS because departureTime is stored as a string
  // ("01:00 PM"), which can't be compared chronologically in the database.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const include = {
    bus: true,
    route: true,
    _count: {
      select: {
        seats: { where: { isBooked: false } }
      }
    }
  };

  // Today's schedules: fetch all, then drop the ones that have already left.
  const todaySchedules = await prisma.busSchedule.findMany({
    where: { date: { gte: startOfToday, lt: startOfTomorrow } },
    include
  });

  // Upcoming days are always boardable; cap to keep the payload reasonable.
  const futureSchedules = await prisma.busSchedule.findMany({
    where: { date: { gte: startOfTomorrow } },
    orderBy: [{ date: 'asc' }],
    take: 200,
    include
  });

  const todayAvailable = todaySchedules
    .map((schedule) => formatScheduleItem(schedule.bus, schedule))
    .filter((bus) => !bus.hasDeparted);

  const futureList = futureSchedules.map((schedule) =>
    formatScheduleItem(schedule.bus, schedule)
  );

  const busList = [...todayAvailable, ...futureList];

  // Chronological order: soonest boardable bus first.
  busList.sort((a, b) => {
    const da = new Date(a.date).setHours(0, 0, 0, 0);
    const db = new Date(b.date).setHours(0, 0, 0, 0);
    if (da !== db) return da - db;
    return departureMinutes(a.departure) - departureMinutes(b.departure);
  });

  return busList.slice(0, 100);
};

const fetchBuses = async (from, to, date, busType, sortBy) => {
  const dayRange = toDayRange(date);
  const whereClause = { schedules: { some: {} } };

  if (from && to) {
    whereClause.schedules.some.route = {
      from: { contains: from, mode: 'insensitive' },
      to: { contains: to, mode: 'insensitive' }
    };
  }

  if (dayRange) {
    whereClause.schedules.some.date = {
      gte: dayRange.start,
      lt: dayRange.end
    };
  }

  if (busType && busType !== 'all') {
    whereClause.busType = { contains: busType, mode: 'insensitive' };
  }

  const buses = await prisma.bus.findMany({
    where: whereClause,
    include: {
      schedules: {
        where: {
          ...(dayRange && {
            date: {
              gte: dayRange.start,
              lt: dayRange.end
            }
          })
        },
        include: {
          route: true,
          _count: {
            select: {
              seats: {
                where: { isBooked: false }
              }
            }
          }
        }
      }
    }
  });

  const busList = [];
  buses.forEach((bus) => {
    bus.schedules.forEach((schedule) => {
      if (from && to) {
        if (
          !schedule.route.from.toLowerCase().includes(from.toLowerCase()) ||
          !schedule.route.to.toLowerCase().includes(to.toLowerCase())
        ) {
          return;
        }
      }

      busList.push(formatScheduleItem(bus, schedule));
    });
  });

  const isSearchForToday = isToday(date);

  if (isSearchForToday) {
    busList.sort((a, b) => {
      if (a.hasDeparted && !b.hasDeparted) return 1;
      if (!a.hasDeparted && b.hasDeparted) return -1;
      
      if (sortBy === 'price') {
        return a.price - b.price;
      } else if (sortBy === 'rating') {
        return b.rating - a.rating;
      } else {
        return a.departure.localeCompare(b.departure);
      }
    });
  } else {
    if (sortBy === 'price') {
      busList.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'rating') {
      busList.sort((a, b) => b.rating - a.rating);
    } else {
      busList.sort((a, b) => a.departure.localeCompare(b.departure));
    }
  }

  return busList;
};

router.get('/', async (req, res) => {
  try {
    const { from, to, date, returnDate, busType, sortBy = 'price' } = req.query;

    await syncScheduleDatesIfStale(prisma);

    if (!from && !to && !date && !returnDate) {
      const featuredBuses = await fetchFeaturedBuses();
      return res.json({
        success: true,
        data: featuredBuses
      });
    }

    if ((from || to || returnDate) && !date) {
      return res.status(400).json({
        success: false,
        message: 'Please select a travel date before searching buses'
      });
    }

    if (date && isPast(date)) {
      return res.status(400).json({
        success: false,
        message: 'Past travel dates cannot be searched. Please select today or a future date.'
      });
    }

    if (returnDate && isPast(returnDate)) {
      return res.status(400).json({
        success: false,
        message: 'Past return dates cannot be searched. Please select a future date.'
      });
    }

    const outboundBuses = await fetchBuses(from, to, date, busType, sortBy);

    if (returnDate) {
      const returnBuses = await fetchBuses(to, from, returnDate, busType, sortBy);
      return res.json({
        success: true,
        data: {
          outbound: outboundBuses,
          return: returnBuses
        }
      });
    }

    res.json({
      success: true,
      data: outboundBuses
    });
  } catch (error) {
    console.error('Get buses error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching buses',
      error: error.message
    });
  }
});

// Debug endpoint to check schedule dates
router.get('/debug/schedules', async (req, res) => {
  try {
    const schedules = await prisma.busSchedule.findMany({
      take: 5,
      include: {
        bus: { select: { busName: true } },
        route: { select: { from: true, to: true } }
      },
      orderBy: { date: 'desc' }
    });

    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const debugData = schedules.map(s => ({
      id: s.id,
      busName: s.bus.busName,
      route: `${s.route.from} -> ${s.route.to}`,
      date: s.date,
      dateISO: s.date.toISOString(),
      departureTime: s.departureTime,
      isDateToday: new Date(s.date).setHours(0,0,0,0) === today.getTime(),
      now: now.toISOString(),
      today: today.toISOString()
    }));

    res.json({
      success: true,
      data: debugData
    });
  } catch (error) {
    console.error('Debug schedules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching debug data',
      error: error.message
    });
  }
});

// Fix schedule dates endpoint
router.get('/debug/fix-schedules', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all schedules with their full data
    const schedules = await prisma.busSchedule.findMany({
      include: {
        bus: true,
        route: true
      }
    });

    // Find the earliest schedule date
    const minDate = schedules.reduce((min, s) => 
      s.date < min ? s.date : min, schedules[0].date
    );

    // Calculate the shift needed to bring the earliest schedule to today
    const shiftMs = today.getTime() - minDate.getTime();

    // Delete all existing schedules (this will cascade delete seats and bookings)
    await prisma.busSchedule.deleteMany({});

    // Recreate schedules with shifted dates
    for (const schedule of schedules) {
      const newDate = new Date(schedule.date.getTime() + shiftMs);
      
      // Create new schedule
      const newSchedule = await prisma.busSchedule.create({
        data: {
          busId: schedule.busId,
          routeId: schedule.routeId,
          departureTime: schedule.departureTime,
          arrivalTime: schedule.arrivalTime,
          price: schedule.price,
          originalPrice: schedule.originalPrice,
          boardingPoint: schedule.boardingPoint,
          droppingPoint: schedule.droppingPoint,
          availableSeats: schedule.bus.totalSeats,
          cancellation: schedule.cancellation,
          date: newDate
        }
      });

      // Recreate seats for this schedule
      const seatData = [];
      for (let s = 1; s <= schedule.bus.totalSeats; s++) {
        seatData.push({
          scheduleId: newSchedule.id,
          seatNumber: s,
          isBooked: false,
          status: 'available',
          isLadiesSeat: s <= 4
        });
      }
      await prisma.seat.createMany({ data: seatData });
    }

    res.json({
      success: true,
      message: `Recreated ${schedules.length} schedules with shifted dates by ${shiftMs / (1000 * 60 * 60 * 24)} days`,
      shiftedCount: schedules.length
    });
  } catch (error) {
    console.error('Fix schedules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fixing schedule dates',
      error: error.message
    });
  }
});

// Seed multiple buses with different departure times for today
router.get('/debug/seed-buses', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get existing buses and routes
    const buses = await prisma.bus.findMany();
    const routes = await prisma.route.findMany();

    if (buses.length === 0 || routes.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No buses or routes found in database'
      });
    }

    // Delete all existing schedules
    await prisma.busSchedule.deleteMany({});

    // Create schedules for today with different departure times
    const departureTimes = [
      '06:00 AM', '07:30 AM', '09:00 AM', '10:30 AM', 
      '12:00 PM', '01:30 PM', '03:00 PM', '04:30 PM', 
      '06:00 PM', '07:30 PM', '09:00 PM'
    ];

    const createdSchedules = [];

    for (const bus of buses) {
      for (const route of routes) {
        // Create 3-4 schedules per bus-route combination with different times
        const timesToUse = departureTimes.slice(0, 4);
        
        for (const departureTime of timesToUse) {
          const arrivalHour = (parseInt(departureTime) + 7) % 24;
          const arrivalTime = `${arrivalHour}:00 ${arrivalHour >= 12 ? 'PM' : 'AM'}`;
          
          const schedule = await prisma.busSchedule.create({
            data: {
              busId: bus.id,
              routeId: route.id,
              departureTime,
              arrivalTime,
              price: route.basePrice || 1000,
              originalPrice: (route.basePrice || 1000) + 200,
              boardingPoint: `${route.from} Central Bus Park`,
              droppingPoint: `${route.to} Tourist Bus Park`,
              availableSeats: bus.totalSeats,
              cancellation: 'Free cancellation',
              date: today
            }
          });

          // Create seats for this schedule
          const seatData = [];
          for (let s = 1; s <= bus.totalSeats; s++) {
            seatData.push({
              scheduleId: schedule.id,
              seatNumber: s,
              isBooked: false,
              status: 'available',
              isLadiesSeat: s <= 4
            });
          }
          await prisma.seat.createMany({ data: seatData });

          createdSchedules.push({
            bus: bus.busName,
            route: `${route.from} -> ${route.to}`,
            departureTime,
            date: today.toISOString()
          });
        }
      }
    }

    res.json({
      success: true,
      message: `Created ${createdSchedules.length} schedules for today`,
      data: createdSchedules
    });
  } catch (error) {
    console.error('Seed buses error:', error);
    res.status(500).json({
      success: false,
      message: 'Error seeding buses',
      error: error.message
    });
  }
});

router.get('/list', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, busType } = req.query;
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;
    const whereClause = {};

    if (search) {
      whereClause.OR = [
        { busName: { contains: search } },
        { operator: { contains: search } }
      ];
    }

    if (busType && busType !== 'all') {
      whereClause.busType = busType;
    }

    const [buses, total] = await Promise.all([
      prisma.bus.findMany({
        where: whereClause,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.bus.count({ where: whereClause })
    ]);

    res.json({
      success: true,
      data: buses,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get buses list error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching buses',
      error: error.message
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bus schedule ID'
      });
    }

    const schedule = await prisma.busSchedule.findUnique({
      where: { id },
      include: {
        bus: true,
        route: true,
        _count: {
          select: {
            seats: {
              where: { isBooked: false }
            }
          }
        }
      }
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Bus schedule not found'
      });
    }

    res.json({
      success: true,
      data: {
        id: schedule.id,
        busId: schedule.bus.id,
        busName: schedule.bus.busName,
        operator: schedule.bus.operator,
        route: `${schedule.route.from} -> ${schedule.route.to}`,
        from: schedule.route.from,
        to: schedule.route.to,
        price: schedule.price,
        originalPrice: schedule.originalPrice,
        departure: schedule.departureTime,
        arrival: schedule.arrivalTime,
        duration: schedule.route.duration,
        distance: `${schedule.route.distance} km`,
        seats: schedule._count.seats,
        totalSeats: schedule.bus.totalSeats,
        busType: schedule.bus.busType,
        rating: schedule.bus.rating,
        reviews: schedule.bus.reviews,
        amenities: parseAmenities(schedule.bus.amenities),
        cancellation: schedule.cancellation,
        boardingPoint: schedule.boardingPoint,
        droppingPoint: schedule.droppingPoint,
        image: schedule.bus.image || null,
        date: schedule.date,
        gps: getLiveGps(schedule)
      }
    });
  } catch (error) {
    console.error('Get bus error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bus',
      error: error.message
    });
  }
});

router.post(
  '/',
  authenticateToken,
  authorizeAdmin,
  [
    body('busName').notEmpty().withMessage('Bus name is required'),
    body('operator').notEmpty().withMessage('Operator is required'),
    body('busType').notEmpty().withMessage('Bus type is required'),
    body('totalSeats').isInt({ min: 1 }).withMessage('Total seats must be a positive integer'),
    body('amenities').isArray().withMessage('Amenities must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation errors',
          errors: errors.array()
        });
      }

      const { busName, operator, busType, totalSeats, amenities, rating = 0, reviews = 0, image } = req.body;
      const bus = await prisma.bus.create({
        data: {
          busName,
          operator,
          busType,
          totalSeats: parseInt(totalSeats, 10),
          amenities: JSON.stringify(amenities || []),
          rating: parseFloat(rating) || 0,
          reviews: parseInt(reviews, 10) || 0,
          image: image || null
        }
      });

      // Automatically generate a 7-day schedule to ensure it appears on the frontend
      try {
        const { routeId } = req.body;
        let route = null;
        
        if (routeId) {
          route = await prisma.route.findUnique({ where: { id: routeId } });
        }

        if (!route) {
          route = await prisma.route.findFirst({
            where: { 
              OR: [
                { from: 'Kathmandu', to: 'Pokhara' },
                { from: 'Kathmandu' },
                {}
              ]
            }
          });
        }

        if (route) {
          const defaultPrice = route.basePrice || 1000;
          for (let i = 0; i < 7; i++) {
            const date = new Date();
            date.setDate(date.getDate() + i);
            // Different times for variety
            const departureTime = i % 2 === 0 ? '06:15 AM' : '07:30 PM';
            const arrivalTime = i % 2 === 0 ? '02:00 PM' : '04:00 AM';
            
            date.setHours(departureTime.includes('AM') ? 6 : 19, departureTime.includes('AM') ? 15 : 30, 0, 0);
            
            const schedule = await prisma.busSchedule.create({
              data: {
                busId: bus.id,
                routeId: route.id,
                departureTime,
                arrivalTime,
                price: defaultPrice,
                originalPrice: defaultPrice + 200,
                boardingPoint: `${route.from} Central Bus Park`,
                droppingPoint: `${route.to} Tourist Bus Park`,
                availableSeats: bus.totalSeats,
                date: date
              }
            });

            // Initialize seats for this schedule
            const seatData = [];
            for (let s = 1; s <= bus.totalSeats; s++) {
              seatData.push({
                scheduleId: schedule.id,
                seatNumber: s,
                isBooked: false,
                status: 'available',
                isLadiesSeat: s <= 4
              });
            }
            await prisma.seat.createMany({ data: seatData });
          }
        }
      } catch (err) {
        console.error('Auto scheduler error:', err.message);
      }

      res.status(201).json({ success: true, message: 'Bus created successfully', data: bus });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Error creating bus', error: error.message });
    }
  }
);

router.put(
  '/:id',
  authenticateToken,
  authorizeAdmin,
  [
    body('busName').optional().notEmpty().withMessage('Bus name cannot be empty'),
    body('operator').optional().notEmpty().withMessage('Operator cannot be empty'),
    body('busType').optional().notEmpty().withMessage('Bus type cannot be empty'),
    body('totalSeats').optional().isInt({ min: 1 }).withMessage('Total seats must be a positive integer'),
    body('amenities').optional().isArray().withMessage('Amenities must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation errors',
          errors: errors.array()
        });
      }

      const { id } = req.params;
      const { busName, operator, busType, totalSeats, amenities, rating, reviews, image } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Invalid bus ID'
        });
      }

      const updateData = {};
      if (busName !== undefined) updateData.busName = busName;
      if (operator !== undefined) updateData.operator = operator;
      if (busType !== undefined) updateData.busType = busType;
      if (totalSeats !== undefined) updateData.totalSeats = parseInt(totalSeats, 10);
      if (amenities !== undefined) updateData.amenities = JSON.stringify(amenities);
      if (rating !== undefined) updateData.rating = parseFloat(rating);
      if (reviews !== undefined) updateData.reviews = parseInt(reviews, 10);
      if (image !== undefined) updateData.image = image;

      const bus = await prisma.bus.update({
        where: { id },
        data: updateData
      });

      res.json({ success: true, message: 'Bus updated successfully', data: bus });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Error updating bus', error: error.message });
    }
  }
);

router.delete('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bus ID'
      });
    }

    // Delete all associated data manually if needed, 
    // although Prisma with onDelete: Cascade should handle it.
    // For MongoDB, it's safer to ensure they are gone.
    const schedules = await prisma.busSchedule.findMany({
      where: { busId: id },
      select: { id: true }
    });

    const scheduleIds = schedules.map(s => s.id);
    
    if (scheduleIds.length > 0) {
      await prisma.seat.deleteMany({
        where: { scheduleId: { in: scheduleIds } }
      });
      await prisma.busSchedule.deleteMany({
        where: { busId: id }
      });
    }

    await prisma.bus.delete({ where: { id } });
    res.json({ success: true, message: 'Bus deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting bus', error: error.message });
  }
});

module.exports = router;
