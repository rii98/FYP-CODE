const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding round-trip dummy data...');

  const routes = await prisma.route.findMany();
  let ktmpkr = routes.find(r => r.from.toLowerCase() === 'kathmandu' && r.to.toLowerCase() === 'pokhara');
  let pkrktm = routes.find(r => r.from.toLowerCase() === 'pokhara' && r.to.toLowerCase() === 'kathmandu');

  if (!ktmpkr) {
    ktmpkr = await prisma.route.create({
      data: { from: 'Kathmandu', to: 'Pokhara', distance: 200, duration: '6 hours', basePrice: 1000, isPopular: true }
    });
  }

  if (!pkrktm) {
    pkrktm = await prisma.route.create({
      data: { from: 'Pokhara', to: 'Kathmandu', distance: 200, duration: '6 hours', basePrice: 1000, isPopular: true }
    });
  }

  // Get some buses
  const buses = await prisma.bus.findMany({ take: 3 });
  if (buses.length < 2) {
    console.log('Not enough buses found. Please create buses first.');
    return;
  }

  const outboundBus = buses[0];
  const returnBus = buses[1];

  let schedulesCreated = 0;

  for (let i = 0; i < 7; i++) {
    const outDate = new Date();
    outDate.setDate(outDate.getDate() + i);
    outDate.setHours(18, 0, 0, 0);

    const retDate = new Date();
    retDate.setDate(retDate.getDate() + i + 2); // Return is 2 days later
    retDate.setHours(18, 0, 0, 0);

    // Outbound Schedule
    const outSched = await prisma.busSchedule.create({
      data: {
        busId: outboundBus.id,
        routeId: ktmpkr.id,
        departureTime: '08:00 AM',
        arrivalTime: '02:00 PM',
        price: ktmpkr.basePrice,
        boardingPoint: 'Kathmandu Bus Park',
        droppingPoint: 'Tourist Bus Park, PKR',
        availableSeats: outboundBus.totalSeats,
        date: outDate
      }
    });

    const outSeats = [];
    for (let s = 1; s <= outboundBus.totalSeats; s++) {
      outSeats.push({ scheduleId: outSched.id, seatNumber: s, isLadiesSeat: s <= 4 });
    }
    await prisma.seat.createMany({ data: outSeats });

    // Return Schedule
    const retSched = await prisma.busSchedule.create({
      data: {
        busId: returnBus.id,
        routeId: pkrktm.id,
        departureTime: '03:00 PM',
        arrivalTime: '09:00 PM',
        price: pkrktm.basePrice,
        boardingPoint: 'Tourist Bus Park, PKR',
        droppingPoint: 'Kathmandu Bus Park',
        availableSeats: returnBus.totalSeats,
        date: retDate
      }
    });

    const retSeats = [];
    for (let s = 1; s <= returnBus.totalSeats; s++) {
      retSeats.push({ scheduleId: retSched.id, seatNumber: s, isLadiesSeat: s <= 4 });
    }
    await prisma.seat.createMany({ data: retSeats });

    schedulesCreated += 2;
  }

  console.log(`Successfully created ${schedulesCreated} round-trip schedules.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
