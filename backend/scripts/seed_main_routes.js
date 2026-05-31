/**
 * Seeds dense, always-available bus schedules between the main Nepali cities in
 * BOTH directions, with many departure times spread across the day.
 *
 * Real-time behaviour (handled by the app): for the selected date, any bus
 * whose departure time is in the past shows as "Already Departed", while buses
 * later than now stay bookable — for one-way and round trip alike.
 *
 * Distances/durations/prices are derived from city coordinates (haversine), so
 * adding a new city only needs a coordinate entry below.
 *
 * Safe to re-run: existing buses/routes are reused and schedules that already
 * exist (same bus + route + date + time) are skipped. Uses bulk inserts so it
 * is reasonably fast even for many routes.
 *
 * Usage:  node scripts/seed_main_routes.js
 */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// City coordinates (lat, lng). Add a city here to include it in all routes.
const CITY_COORDS = {
  Kathmandu: { lat: 27.7172, lng: 85.324 },
  Pokhara: { lat: 28.2096, lng: 83.9856 },
  Chitwan: { lat: 27.5291, lng: 84.3542 },
  Lumbini: { lat: 27.6792, lng: 83.507 },
  Bhaktapur: { lat: 27.671, lng: 85.4298 },
  Butwal: { lat: 27.7006, lng: 83.4484 },
  Birgunj: { lat: 27.0104, lng: 84.8821 },
  Janakpur: { lat: 26.7288, lng: 85.9263 },
  Biratnagar: { lat: 26.4525, lng: 87.2718 }
};

const CITIES = Object.keys(CITY_COORDS);

// Departure times spread across the day so something is always "upcoming".
const DEPARTURE_TIMES = [
  '05:30 AM',
  '07:30 AM',
  '09:30 AM',
  '11:30 AM',
  '01:30 PM',
  '03:30 PM',
  '05:30 PM',
  '07:30 PM',
  '09:30 PM',
  '11:30 PM'
];

const DAYS_AHEAD = 7;

const BUS_DEFS = [
  { busName: 'Yeti Travels', operator: 'Yeti Express', busType: 'AC Sleeper', totalSeats: 40, amenities: ['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port', 'Blanket'], rating: 4.3, reviews: 12 },
  { busName: 'Buddha Deluxe', operator: 'Buddha Travels', busType: 'AC Seater', totalSeats: 40, amenities: ['AC', 'WiFi', 'Water', 'Charging Port'], rating: 4.1, reviews: 9 },
  { busName: 'Mountain Star', operator: 'Greenline Tours', busType: 'Sleeper', totalSeats: 36, amenities: ['AC', 'Water', 'Blanket', 'Reclining Seats'], rating: 4.5, reviews: 18 },
  { busName: 'Himalayan Cruiser', operator: 'Sajha Yatayat', busType: 'AC Seater', totalSeats: 45, amenities: ['AC', 'WiFi', 'Charging Port'], rating: 4.0, reviews: 6 },
  { busName: 'Lumbini Express', operator: 'Sworgadwari', busType: 'Seater', totalSeats: 40, amenities: ['WiFi', 'Water'], rating: 3.9, reviews: 4 }
];

const toRad = (deg) => (deg * Math.PI) / 180;

const haversineKm = (a, b) => {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
};

// Derive route metadata from straight-line distance (roads are longer, so scale up).
const routeMeta = (from, to) => {
  const straight = haversineKm(CITY_COORDS[from], CITY_COORDS[to]);
  const distance = Math.max(15, Math.round(straight * 1.35));
  const hours = Math.max(1, Math.round(distance / 45));
  const basePrice = Math.max(300, Math.round((distance * 5) / 50) * 50);
  return { distance, hours, basePrice };
};

const parseTime = (timeStr) => {
  const match = String(timeStr).trim().match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
  if (!match) return { hour: 0, minutes: 0 };
  let hour = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3];
  if (ampm) {
    if (ampm.toUpperCase() === 'PM' && hour < 12) hour += 12;
    if (ampm.toUpperCase() === 'AM' && hour === 12) hour = 0;
  }
  return { hour, minutes };
};

const formatTime = (hour, minutes) => {
  const period = hour >= 12 ? 'PM' : 'AM';
  let displayHour = hour % 12;
  if (displayHour === 0) displayHour = 12;
  return `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};

const addHours = (timeStr, hoursToAdd) => {
  const { hour, minutes } = parseTime(timeStr);
  return formatTime(((hour + hoursToAdd) % 24 + 24) % 24, minutes);
};

const chunk = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

async function ensureRoutes() {
  const routeMap = {};
  for (const from of CITIES) {
    for (const to of CITIES) {
      if (from === to) continue;
      const meta = routeMeta(from, to);
      const route = await prisma.route.upsert({
        where: { from_to: { from, to } },
        update: {},
        create: {
          from,
          to,
          distance: meta.distance,
          duration: `${meta.hours} hours`,
          basePrice: meta.basePrice,
          isPopular: true
        }
      });
      routeMap[`${from}->${to}`] = route;
    }
  }
  return routeMap;
}

async function ensureBuses() {
  const buses = [];
  for (const def of BUS_DEFS) {
    const bus = await prisma.bus.upsert({
      where: { busName_operator: { busName: def.busName, operator: def.operator } },
      update: {},
      create: {
        busName: def.busName,
        operator: def.operator,
        busType: def.busType,
        totalSeats: def.totalSeats,
        amenities: JSON.stringify(def.amenities),
        rating: def.rating,
        reviews: def.reviews
      }
    });
    buses.push(bus);
  }
  return buses;
}

async function main() {
  console.log(`Seeding schedules for ${CITIES.length} cities (both directions)...`);

  const routeMap = await ensureRoutes();
  const buses = await ensureBuses();
  const busById = new Map(buses.map((b) => [b.id, b]));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const horizon = new Date(today);
  horizon.setDate(horizon.getDate() + DAYS_AHEAD);

  // Preload existing schedules in range so we can skip duplicates in memory.
  const existing = await prisma.busSchedule.findMany({
    where: { date: { gte: today, lt: horizon } },
    select: { busId: true, routeId: true, date: true, departureTime: true }
  });
  const existingKeys = new Set(
    existing.map((s) => `${s.busId}|${s.routeId}|${new Date(s.date).getTime()}|${s.departureTime}`)
  );

  // Build all schedule rows to create.
  const rows = [];
  for (let dayOffset = 0; dayOffset < DAYS_AHEAD; dayOffset += 1) {
    const date = new Date(today);
    date.setDate(date.getDate() + dayOffset);

    for (const from of CITIES) {
      for (const to of CITIES) {
        if (from === to) continue;
        const route = routeMap[`${from}->${to}`];
        const meta = routeMeta(from, to);

        for (let t = 0; t < DEPARTURE_TIMES.length; t += 1) {
          const departureTime = DEPARTURE_TIMES[t];
          const bus = buses[(t + dayOffset) % buses.length];
          const key = `${bus.id}|${route.id}|${date.getTime()}|${departureTime}`;
          if (existingKeys.has(key)) continue;
          existingKeys.add(key);

          rows.push({
            busId: bus.id,
            routeId: route.id,
            departureTime,
            arrivalTime: addHours(departureTime, meta.hours),
            price: meta.basePrice,
            originalPrice: meta.basePrice + 200,
            boardingPoint: `${from} Central Bus Park`,
            droppingPoint: `${to} Tourist Bus Park`,
            availableSeats: bus.totalSeats,
            cancellation: 'Free cancellation',
            date: new Date(date)
          });
        }
      }
    }
  }

  console.log(`Creating ${rows.length} new schedules (bulk)...`);
  for (const batch of chunk(rows, 500)) {
    await prisma.busSchedule.createMany({ data: batch });
  }

  // Fetch back the schedules that still have no seats, then bulk-create seats.
  const allInRange = await prisma.busSchedule.findMany({
    where: { date: { gte: today, lt: horizon } },
    select: { id: true, busId: true, _count: { select: { seats: true } } }
  });
  const needSeats = allInRange.filter((s) => s._count.seats === 0);
  console.log(`Creating seats for ${needSeats.length} schedules (bulk)...`);

  const seatRows = [];
  for (const s of needSeats) {
    const bus = busById.get(s.busId);
    const total = bus ? bus.totalSeats : 40;
    for (let n = 1; n <= total; n += 1) {
      seatRows.push({
        scheduleId: s.id,
        seatNumber: n,
        isBooked: false,
        status: 'available',
        isLadiesSeat: n <= 4
      });
    }
  }
  for (const batch of chunk(seatRows, 2000)) {
    await prisma.seat.createMany({ data: batch });
  }

  console.log(`\nDone. New schedules: ${rows.length}. Seats added: ${seatRows.length}.`);
  console.log(`Cities: ${CITIES.length}, routes: ${CITIES.length * (CITIES.length - 1)}, ${DEPARTURE_TIMES.length} times/day x ${DAYS_AHEAD} days.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
