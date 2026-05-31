const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('🔄 Checking and creating return data...');

    // 1. Get all existing routes
    const routes = await prisma.route.findMany();
    console.log(`Found ${routes.length} existing routes.`);

    const routeMap = new Map(); // "From-To" => RouteID
    routes.forEach(r => routeMap.set(`${r.from}-${r.to}`, r));

    const reverseRoutes = [];

    for (const route of routes) {
        const reverseKey = `${route.to}-${route.from}`;
        if (!routeMap.has(reverseKey)) {
            console.log(`Creating reverse route: ${route.to} -> ${route.from}`);
            const newRoute = await prisma.route.create({
                data: {
                    from: route.to,
                    to: route.from,
                    distance: route.distance,
                    duration: route.duration,
                    basePrice: route.basePrice,
                    description: `Return journey from ${route.to} to ${route.from}`,
                    isPopular: route.isPopular
                }
            });
            reverseRoutes.push(newRoute);
            routeMap.set(reverseKey, newRoute);
        } else {
            reverseRoutes.push(routeMap.get(reverseKey));
        }
    }

    // 2. Get all Buses
    const buses = await prisma.bus.findMany();
    if (buses.length === 0) {
        console.log('❌ No buses found. Please run seed.js first.');
        return;
    }

    // 3. Create Schedules for Return Routes
    // We will create schedules for the next 7 days for all reverse routes
    const today = new Date();

    let createdCount = 0;

    for (const route of reverseRoutes) {
        // Pick a few random buses for this route
        const randomBuses = buses.sort(() => 0.5 - Math.random()).slice(0, 3);

        for (const bus of randomBuses) {
            // Create schedules for next 30 days
            for (let i = 0; i < 30; i++) {
                const scheduleDate = new Date(today);
                scheduleDate.setDate(today.getDate() + i);
                scheduleDate.setHours(0, 0, 0, 0);

                // Check if schedule already exists
                const existing = await prisma.busSchedule.findFirst({
                    where: {
                        busId: bus.id,
                        routeId: route.id,
                        date: scheduleDate
                    }
                });

                if (!existing) {
                    await prisma.busSchedule.create({
                        data: {
                            busId: bus.id,
                            routeId: route.id,
                            departureTime: '8:00 AM', // Generic time
                            arrivalTime: '2:00 PM',
                            price: route.basePrice,
                            originalPrice: route.basePrice + 200,
                            boardingPoint: `${route.from} Bus Park`,
                            droppingPoint: `${route.to} Bus Park`,
                            availableSeats: bus.totalSeats - Math.floor(Math.random() * 10), // Random availability
                            cancellation: 'Free cancellation within 24hrs',
                            date: scheduleDate
                        }
                    });
                    createdCount++;
                }
            }
        }
    }

    console.log(`✅ Created ${createdCount} new return schedules.`);
    console.log('🎉 Return data population complete!');
}

main()
    .catch((e) => {
        console.error('❌ Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
