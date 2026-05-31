const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🚀 Seeding database...');

  const upsertRoute = async (routeData) => {
    const existing = await prisma.route.findFirst({
      where: {
        from: routeData.from,
        to: routeData.to
      }
    });

    if (existing) {
      return prisma.route.update({
        where: { id: existing.id },
        data: routeData
      });
    }

    return prisma.route.create({ data: routeData });
  };

  const upsertBus = async (busData) => {
    const existing = await prisma.bus.findFirst({
      where: {
        busName: busData.busName,
        operator: busData.operator
      }
    });

    if (existing) {
      return prisma.bus.update({
        where: { id: existing.id },
        data: busData
      });
    }

    return prisma.bus.create({ data: busData });
  };

  const upsertSchedule = async (scheduleData) => {
    const existing = await prisma.busSchedule.findFirst({
      where: {
        busId: scheduleData.busId,
        routeId: scheduleData.routeId,
        departureTime: scheduleData.departureTime,
        date: scheduleData.date
      }
    });

    if (existing) {
      return prisma.busSchedule.update({
        where: { id: existing.id },
        data: scheduleData
      });
    }

    return prisma.busSchedule.create({ data: scheduleData });
  };

  const upsertPackage = async (packageData) => {
    const existing = await prisma.package.findFirst({
      where: { title: packageData.title }
    });

    if (existing) {
      return prisma.package.update({
        where: { id: existing.id },
        data: packageData
      });
    }

    return prisma.package.create({ data: packageData });
  };

  // Create admin user
  const hashedPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@travelport.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@travelport.com',
      password: hashedPassword,
      phone: '+977 980-0000000',
      role: 'admin'
    }
  });
  console.log('👤 Created admin user');

  // Create test user
  const userPassword = await bcrypt.hash('user123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'user@travelport.com' },
    update: {},
    create: {
      name: 'Test User',
      email: 'user@travelport.com',
      password: userPassword,
      phone: '+977 980-1111111',
      role: 'passenger'
    }
  });
  console.log('👤 Created test user');

  // Create routes (Adding new beautiful routes with both outbound and return)
  const routes = [
    // Existing Routes
    { from: 'Kathmandu', to: 'Pokhara', distance: 200, duration: '6 hours', basePrice: 900, description: 'Scenic route through the hills with beautiful mountain views', isPopular: true },
    { from: 'Pokhara', to: 'Kathmandu', distance: 200, duration: '6 hours', basePrice: 900, description: 'Return route from Pokhara back to Kathmandu', isPopular: true },
    { from: 'Kathmandu', to: 'Chitwan', distance: 150, duration: '5 hours', basePrice: 700, description: 'Direct route to the wildlife capital of Nepal', isPopular: true },
    { from: 'Chitwan', to: 'Kathmandu', distance: 150, duration: '5 hours', basePrice: 700, description: 'Return route from Chitwan back to Kathmandu', isPopular: true },
    { from: 'Pokhara', to: 'Lumbini', distance: 250, duration: '7 hours', basePrice: 1100, description: 'Journey to the birthplace of Lord Buddha', isPopular: false },
    { from: 'Lumbini', to: 'Pokhara', distance: 250, duration: '7 hours', basePrice: 1100, description: 'Return journey from Lumbini to Pokhara', isPopular: false },
    { from: 'Kathmandu', to: 'Biratnagar', distance: 300, duration: '8 hours', basePrice: 1200, description: 'Long distance route to the eastern industrial hub', isPopular: false },
    { from: 'Biratnagar', to: 'Kathmandu', distance: 300, duration: '8 hours', basePrice: 1200, description: 'Return route from Biratnagar to Kathmandu', isPopular: false },
    { from: 'Pokhara', to: 'Chitwan', distance: 120, duration: '4 hours', basePrice: 800, description: 'Short and comfortable journey between two popular destinations', isPopular: false },
    { from: 'Chitwan', to: 'Pokhara', distance: 120, duration: '4 hours', basePrice: 800, description: 'Return route from Chitwan to Pokhara', isPopular: false },
    { from: 'Kathmandu', to: 'Janakpur', distance: 220, duration: '6.5 hours', basePrice: 1000, description: 'Cultural route to the ancient city of Janakpur', isPopular: false },
    { from: 'Janakpur', to: 'Kathmandu', distance: 220, duration: '6.5 hours', basePrice: 1000, description: 'Return route from Janakpur to Kathmandu', isPopular: false },

    // New Routes
    { from: 'Kathmandu', to: 'Mustang', distance: 380, duration: '12 hours', basePrice: 2200, description: 'Overland adventure to the forbidden kingdom of Mustang', isPopular: true },
    { from: 'Mustang', to: 'Kathmandu', distance: 380, duration: '12 hours', basePrice: 2200, description: 'Return overland route from Mustang to Kathmandu', isPopular: true },
    { from: 'Kathmandu', to: 'Dharan', distance: 350, duration: '9 hours', basePrice: 1400, description: 'Scenic drive to the base of eastern hills', isPopular: false },
    { from: 'Dharan', to: 'Kathmandu', distance: 350, duration: '9 hours', basePrice: 1400, description: 'Return drive from Dharan to Kathmandu', isPopular: false },
    { from: 'Kathmandu', to: 'Bardia', distance: 580, duration: '14 hours', basePrice: 1800, description: 'Long distance comfort line to Bardia National Park', isPopular: false },
    { from: 'Bardia', to: 'Kathmandu', distance: 580, duration: '14 hours', basePrice: 1800, description: 'Return route from Bardia to Kathmandu', isPopular: false },
    { from: 'Kathmandu', to: 'Ilam', distance: 680, duration: '15 hours', basePrice: 2000, description: 'Comfortable night liner to the beautiful tea gardens of Ilam', isPopular: false },
    { from: 'Ilam', to: 'Kathmandu', distance: 680, duration: '15 hours', basePrice: 2000, description: 'Return route from Ilam to Kathmandu', isPopular: false },
    { from: 'Kathmandu', to: 'Butwal', distance: 260, duration: '7 hours', basePrice: 1100, description: 'Key highway route linking Kathmandu to the western plains', isPopular: false },
    { from: 'Butwal', to: 'Kathmandu', distance: 260, duration: '7 hours', basePrice: 1100, description: 'Return route from Butwal to Kathmandu', isPopular: false },
    { from: 'Kathmandu', to: 'Nepalgunj', distance: 510, duration: '12 hours', basePrice: 1600, description: 'Liner to the mid-western transport hub of Nepalgunj', isPopular: false },
    { from: 'Nepalgunj', to: 'Kathmandu', distance: 510, duration: '12 hours', basePrice: 1600, description: 'Return route from Nepalgunj to Kathmandu', isPopular: false },
    { from: 'Pokhara', to: 'Mustang', distance: 180, duration: '6 hours', basePrice: 1500, description: 'Highly requested mountain route starting from Pokhara', isPopular: true },
    { from: 'Mustang', to: 'Pokhara', distance: 180, duration: '6 hours', basePrice: 1500, description: 'Return mountain route from Mustang to Pokhara', isPopular: true },
    { from: 'Kathmandu', to: 'Lumbini', distance: 280, duration: '8 hours', basePrice: 1150, description: 'Highway route to the peaceful gardens of Lumbini', isPopular: true },
    { from: 'Lumbini', to: 'Kathmandu', distance: 280, duration: '8 hours', basePrice: 1150, description: 'Return route from Lumbini to Kathmandu', isPopular: true }
  ];

  const createdRoutes = [];
  for (const route of routes) {
    const created = await upsertRoute(route);
    createdRoutes.push(created);
  }
  console.log(`🛣️ Created/Updated ${createdRoutes.length} routes`);

  // Create buses (Initial 5 + 30 more = 35 buses total!)
  const buses = [
    // Existing 5 Buses
    {
      busName: 'Deluxe Express',
      operator: 'Deluxe Travels',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Entertainment']),
      rating: 4.8,
      reviews: 245
    },
    {
      busName: 'Greenline Bus',
      operator: 'Greenline Travels',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats']),
      rating: 4.7,
      reviews: 189
    },
    {
      busName: 'Himalayan Travels',
      operator: 'Himalayan Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Entertainment', 'Charging Port']),
      rating: 4.6,
      reviews: 156
    },
    {
      busName: 'Sajha Yatayat',
      operator: 'Sajha Cooperative',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water']),
      rating: 4.5,
      reviews: 312
    },
    {
      busName: 'Yeti Travels',
      operator: 'Yeti Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Entertainment', 'Charging Port', 'Blanket']),
      rating: 4.9,
      reviews: 278
    },

    // 30 Brand New Premium Buses
    {
      busName: 'Pokhara Super Deluxe',
      operator: 'Lakeside Travels',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Blanket', 'Charging Port']),
      rating: 4.8,
      reviews: 112
    },
    {
      busName: 'Mountain Cruiser',
      operator: 'Mountain View Tours',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Charging Port']),
      rating: 4.6,
      reviews: 84
    },
    {
      busName: 'Mechi Super Express',
      operator: 'Mechi Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port', 'Entertainment']),
      rating: 4.7,
      reviews: 95
    },
    {
      busName: 'Koshi Bullet',
      operator: 'Koshi Yatayat',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Charging Port']),
      rating: 4.4,
      reviews: 130
    },
    {
      busName: 'West Nepal Night Rider',
      operator: 'West Nepal Travels',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Blanket', 'Charging Port', 'Toilet']),
      rating: 4.9,
      reviews: 145
    },
    {
      busName: 'Mithila Cultural Ride',
      operator: 'Mithila Tours',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats']),
      rating: 4.5,
      reviews: 62
    },
    {
      busName: 'Lumbini Peace Chariot',
      operator: 'Peace Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Blanket']),
      rating: 4.8,
      reviews: 78
    },
    {
      busName: 'Annapurna Premium Coach',
      operator: 'Annapurna Luxury Coach',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Entertainment', 'Charging Port', 'Snacks']),
      rating: 4.9,
      reviews: 210
    },
    {
      busName: 'Mustang Mountain Cruiser',
      operator: 'Muktinath Travels',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Blanket', 'Charging Port']),
      rating: 4.6,
      reviews: 88
    },
    {
      busName: 'Rhino Jungle Safari Liner',
      operator: 'Narayani Yatayat',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'WiFi']),
      rating: 4.3,
      reviews: 54
    },
    {
      busName: 'Karnali Tiger Explorer',
      operator: 'Karnali Deluxe',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port', 'Toilet', 'Blanket']),
      rating: 4.9,
      reviews: 92
    },
    {
      busName: 'Rara Heavenly Liner',
      operator: 'Rara Explorer',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Blanket', 'Snacks']),
      rating: 4.7,
      reviews: 41
    },
    {
      busName: 'Langtang Valley Breeze',
      operator: 'Langtang View Travels',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'WiFi']),
      rating: 4.5,
      reviews: 67
    },
    {
      busName: 'Sindhuli Express',
      operator: 'BP Highway Line',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Charging Port']),
      rating: 4.4,
      reviews: 73
    },
    {
      busName: 'Srinagar Express',
      operator: 'Palpa Srinagar Coach',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats']),
      rating: 4.6,
      reviews: 59
    },
    {
      busName: 'Kavre Metro Gold',
      operator: 'Kavre Metro',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water']),
      rating: 4.2,
      reviews: 104
    },
    {
      busName: 'Snowy Peak Cruiser',
      operator: 'Kalinchowk Express',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Blanket', 'Charging Port']),
      rating: 4.7,
      reviews: 119
    },
    {
      busName: 'Bandipur Heritage Coach',
      operator: 'Bandipur Express',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats']),
      rating: 4.8,
      reviews: 90
    },
    {
      busName: 'Gorakhnath Heritage Royal',
      operator: 'Gorkha Heritage',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port']),
      rating: 4.6,
      reviews: 76
    },
    {
      busName: 'Everest View Chariot',
      operator: 'Sagarmatha Travels',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Blanket', 'Charging Port']),
      rating: 4.8,
      reviews: 133
    },
    {
      busName: 'Janaki Dham Luxury',
      operator: 'Janaki Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port', 'Blanket']),
      rating: 4.7,
      reviews: 82
    },
    {
      busName: 'Hetauda Valley Liner',
      operator: 'Makwanpur Tours',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'WiFi']),
      rating: 4.4,
      reviews: 49
    },
    {
      busName: 'Dhulikhel Breeze',
      operator: 'Dhulikhel Breeze',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water']),
      rating: 4.5,
      reviews: 111
    },
    {
      busName: 'Kakani Pine View',
      operator: 'Kakani Ride',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water']),
      rating: 4.3,
      reviews: 58
    },
    {
      busName: 'Helambu Yolmo Express',
      operator: 'Helambu Line',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Blanket']),
      rating: 4.6,
      reviews: 64
    },
    {
      busName: 'BP Highway Bullet',
      operator: 'BP Highway Super',
      busType: 'AC Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Charging Port']),
      rating: 4.5,
      reviews: 125
    },
    {
      busName: 'Everest Highway Gold',
      operator: 'Everest Express',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Blanket', 'Charging Port']),
      rating: 4.8,
      reviews: 142
    },
    {
      busName: 'Swargadwari Chariot',
      operator: 'Swargadwari Yatayat',
      busType: 'AC Semi-Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1509749837427-ac94a2553d0e?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'WiFi', 'Reclining Seats']),
      rating: 4.5,
      reviews: 37
    },
    {
      busName: 'Bardia Safari Cruiser',
      operator: 'Bardia Safari Tours',
      busType: 'AC Sleeper',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'WiFi', 'Water', 'Reclining Seats', 'Charging Port', 'Blanket', 'Toilet']),
      rating: 4.9,
      reviews: 101
    },
    {
      busName: 'Thakali Mountain Liner',
      operator: 'Thakali Line',
      busType: 'Deluxe Seater',
      totalSeats: 40,
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=1200&q=80',
      amenities: JSON.stringify(['AC', 'Water', 'Blanket', 'Charging Port', 'Snacks']),
      rating: 4.7,
      reviews: 79
    }
  ];

  const createdBuses = [];
  for (const bus of buses) {
    const created = await upsertBus(bus);
    createdBuses.push(created);
  }
  console.log(`🚌 Created/Updated ${createdBuses.length} buses`);

  // Create bus schedules and seats (mapping outbound and return templates for all 35 buses!)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const routeByPath = Object.fromEntries(createdRoutes.map((route) => [`${route.from}->${route.to}`, route]));

  // Setup rich schedules templates representing outbound and return routes for each bus
  const scheduleTemplates = [
    // Bus 0 (Deluxe Express)
    { busId: createdBuses[0].id, routeId: routeByPath['Kathmandu->Pokhara'].id, departureTime: '07:00 AM', arrivalTime: '01:00 PM', price: 1100, originalPrice: 1300, boardingPoint: 'New Bus Park, Kathmandu', droppingPoint: 'Pokhara Bus Park', availableSeats: 12, cancellation: 'Free cancellation' },
    { busId: createdBuses[0].id, routeId: routeByPath['Pokhara->Kathmandu'].id, departureTime: '02:30 PM', arrivalTime: '08:30 PM', price: 1050, originalPrice: 1250, boardingPoint: 'Pokhara Bus Park', droppingPoint: 'New Bus Park, Kathmandu', availableSeats: 16, cancellation: 'Free cancellation' },

    // Bus 1 (Greenline Bus)
    { busId: createdBuses[1].id, routeId: routeByPath['Kathmandu->Chitwan'].id, departureTime: '06:30 AM', arrivalTime: '11:30 AM', price: 900, originalPrice: 1100, boardingPoint: 'New Bus Park, Kathmandu', droppingPoint: 'Chitwan Bus Park', availableSeats: 8, cancellation: 'Free cancellation' },
    { busId: createdBuses[1].id, routeId: routeByPath['Chitwan->Kathmandu'].id, departureTime: '01:30 PM', arrivalTime: '06:30 PM', price: 900, originalPrice: 1100, boardingPoint: 'Chitwan Bus Park', droppingPoint: 'New Bus Park, Kathmandu', availableSeats: 11, cancellation: 'Free cancellation' },

    // Bus 2 (Himalayan Travels)
    { busId: createdBuses[2].id, routeId: routeByPath['Pokhara->Lumbini'].id, departureTime: '08:00 AM', arrivalTime: '03:00 PM', price: 1000, originalPrice: 1200, boardingPoint: 'Pokhara Bus Park', droppingPoint: 'Lumbini Bus Park', availableSeats: 15, cancellation: 'Free cancellation' },
    { busId: createdBuses[2].id, routeId: routeByPath['Lumbini->Pokhara'].id, departureTime: '04:00 PM', arrivalTime: '11:00 PM', price: 1000, originalPrice: 1200, boardingPoint: 'Lumbini Bus Park', droppingPoint: 'Pokhara Bus Park', availableSeats: 14, cancellation: 'Free cancellation' },

    // Bus 3 (Sajha Yatayat)
    { busId: createdBuses[3].id, routeId: routeByPath['Kathmandu->Pokhara'].id, departureTime: '06:00 AM', arrivalTime: '12:00 PM', price: 800, originalPrice: 900, boardingPoint: 'Sajha Bus Park, Kathmandu', droppingPoint: 'Pokhara Bus Park', availableSeats: 20, cancellation: 'Cancellation charges apply' },
    { busId: createdBuses[3].id, routeId: routeByPath['Pokhara->Kathmandu'].id, departureTime: '03:00 PM', arrivalTime: '09:00 PM', price: 800, originalPrice: 900, boardingPoint: 'Pokhara Bus Park', droppingPoint: 'Sajha Bus Park, Kathmandu', availableSeats: 18, cancellation: 'Cancellation charges apply' },

    // Bus 4 (Yeti Travels)
    { busId: createdBuses[4].id, routeId: routeByPath['Kathmandu->Chitwan'].id, departureTime: '07:30 AM', arrivalTime: '12:30 PM', price: 950, originalPrice: 1100, boardingPoint: 'New Bus Park, Kathmandu', droppingPoint: 'Chitwan Bus Park', availableSeats: 5, cancellation: 'Free cancellation' },
    { busId: createdBuses[4].id, routeId: routeByPath['Chitwan->Kathmandu'].id, departureTime: '02:00 PM', arrivalTime: '07:00 PM', price: 950, originalPrice: 1100, boardingPoint: 'Chitwan Bus Park', droppingPoint: 'New Bus Park, Kathmandu', availableSeats: 9, cancellation: 'Free cancellation' }
  ];

  // Dynamically map outbound and return schedule templates for the 30 new buses!
  const newBusRouteMappings = [
    { bus: createdBuses[5], path: 'Kathmandu->Pokhara', retPath: 'Pokhara->Kathmandu', outDep: '08:15 AM', outArr: '02:15 PM', retDep: '04:15 PM', retArr: '10:15 PM', price: 1150 },
    { bus: createdBuses[6], path: 'Kathmandu->Pokhara', retPath: 'Pokhara->Kathmandu', outDep: '09:30 AM', outArr: '03:30 PM', retDep: '05:30 PM', retArr: '11:30 PM', price: 950 },
    { bus: createdBuses[7], path: 'Kathmandu->Biratnagar', retPath: 'Biratnagar->Kathmandu', outDep: '06:00 PM', outArr: '02:00 AM', retDep: '07:00 PM', retArr: '03:00 AM', price: 1300 },
    { bus: createdBuses[8], path: 'Kathmandu->Biratnagar', retPath: 'Biratnagar->Kathmandu', outDep: '07:30 PM', outArr: '03:30 AM', retDep: '08:30 PM', retArr: '04:30 AM', price: 1250 },
    { bus: createdBuses[9], path: 'Kathmandu->Nepalgunj', retPath: 'Nepalgunj->Kathmandu', outDep: '05:00 PM', outArr: '05:00 AM', retDep: '05:00 PM', retArr: '05:00 AM', price: 1700 },
    { bus: createdBuses[10], path: 'Kathmandu->Janakpur', retPath: 'Janakpur->Kathmandu', outDep: '08:00 AM', outArr: '02:30 PM', retDep: '03:30 PM', retArr: '10:00 PM', price: 1100 },
    { bus: createdBuses[11], path: 'Kathmandu->Lumbini', retPath: 'Lumbini->Kathmandu', outDep: '07:00 AM', outArr: '03:00 PM', retDep: '04:00 PM', retArr: '12:00 AM', price: 1200 },
    { bus: createdBuses[12], path: 'Kathmandu->Lumbini', retPath: 'Lumbini->Kathmandu', outDep: '08:30 AM', outArr: '04:30 PM', retDep: '06:00 PM', retArr: '02:00 AM', price: 1250 },
    { bus: createdBuses[13], path: 'Pokhara->Lumbini', retPath: 'Lumbini->Pokhara', outDep: '09:00 AM', outArr: '04:00 PM', retDep: '08:00 AM', retArr: '03:00 PM', price: 1050 },
    { bus: createdBuses[14], path: 'Pokhara->Chitwan', retPath: 'Chitwan->Pokhara', outDep: '07:00 AM', outArr: '11:00 AM', retDep: '02:00 PM', retArr: '06:00 PM', price: 850 },
    { bus: createdBuses[15], path: 'Pokhara->Chitwan', retPath: 'Chitwan->Pokhara', outDep: '08:30 AM', outArr: '12:30 PM', retDep: '03:30 PM', retArr: '07:30 PM', price: 800 },
    { bus: createdBuses[16], path: 'Kathmandu->Mustang', retPath: 'Mustang->Kathmandu', outDep: '06:00 AM', outArr: '06:00 PM', retDep: '06:00 AM', retArr: '06:00 PM', price: 2300 },
    { bus: createdBuses[17], path: 'Kathmandu->Mustang', retPath: 'Mustang->Kathmandu', outDep: '07:30 AM', outArr: '07:30 PM', retDep: '07:30 AM', retArr: '07:30 PM', price: 2400 },
    { bus: createdBuses[18], path: 'Pokhara->Mustang', retPath: 'Mustang->Pokhara', outDep: '08:00 AM', outArr: '02:00 PM', retDep: '09:00 AM', retArr: '03:00 PM', price: 1600 },
    { bus: createdBuses[19], path: 'Pokhara->Mustang', retPath: 'Mustang->Pokhara', outDep: '10:00 AM', outArr: '04:00 PM', retDep: '01:00 PM', retArr: '07:00 PM', price: 1550 },
    { bus: createdBuses[20], path: 'Kathmandu->Dharan', retPath: 'Dharan->Kathmandu', outDep: '07:00 PM', outArr: '04:00 AM', retDep: '08:00 PM', retArr: '05:00 AM', price: 1450 },
    { bus: createdBuses[21], path: 'Kathmandu->Dharan', retPath: 'Dharan->Kathmandu', outDep: '08:15 PM', outArr: '05:15 AM', retDep: '09:15 PM', retArr: '06:15 AM', price: 1500 },
    { bus: createdBuses[22], path: 'Kathmandu->Bardia', retPath: 'Bardia->Kathmandu', outDep: '04:00 PM', outArr: '06:00 AM', retDep: '04:00 PM', retArr: '06:00 AM', price: 1900 },
    { bus: createdBuses[23], path: 'Kathmandu->Bardia', retPath: 'Bardia->Kathmandu', outDep: '05:30 PM', outArr: '07:30 AM', retDep: '05:30 PM', retArr: '07:30 AM', price: 1850 },
    { bus: createdBuses[24], path: 'Kathmandu->Ilam', retPath: 'Ilam->Kathmandu', outDep: '03:00 PM', outArr: '06:00 AM', retDep: '03:00 PM', retArr: '06:00 AM', price: 2100 },
    { bus: createdBuses[25], path: 'Kathmandu->Ilam', retPath: 'Ilam->Kathmandu', outDep: '04:30 PM', outArr: '07:30 AM', retDep: '04:30 PM', retArr: '07:30 AM', price: 2000 },
    { bus: createdBuses[26], path: 'Kathmandu->Butwal', retPath: 'Butwal->Kathmandu', outDep: '07:15 AM', outArr: '02:15 PM', retDep: '03:15 PM', retArr: '10:15 PM', price: 1150 },
    { bus: createdBuses[27], path: 'Kathmandu->Butwal', retPath: 'Butwal->Kathmandu', outDep: '09:00 AM', outArr: '04:00 PM', retDep: '05:00 PM', retArr: '12:00 AM', price: 1100 },
    { bus: createdBuses[28], path: 'Kathmandu->Nepalgunj', retPath: 'Nepalgunj->Kathmandu', outDep: '06:30 PM', outArr: '06:30 AM', retDep: '06:30 PM', retArr: '06:30 AM', price: 1650 },
    { bus: createdBuses[29], path: 'Kathmandu->Janakpur', retPath: 'Janakpur->Kathmandu', outDep: '06:45 PM', outArr: '01:15 AM', retDep: '07:45 PM', retArr: '02:15 AM', price: 1050 },
    { bus: createdBuses[30], path: 'Kathmandu->Pokhara', retPath: 'Pokhara->Kathmandu', outDep: '11:00 AM', outArr: '05:00 PM', retDep: '07:00 AM', retArr: '01:00 PM', price: 1000 },
    { bus: createdBuses[31], path: 'Kathmandu->Pokhara', retPath: 'Pokhara->Kathmandu', outDep: '01:30 PM', outArr: '07:30 PM', retDep: '09:00 AM', retArr: '03:00 PM', price: 1050 },
    { bus: createdBuses[32], path: 'Kathmandu->Chitwan', retPath: 'Chitwan->Kathmandu', outDep: '09:00 AM', outArr: '02:00 PM', retDep: '04:00 PM', retArr: '09:00 PM', price: 900 },
    { bus: createdBuses[33], path: 'Kathmandu->Chitwan', retPath: 'Chitwan->Kathmandu', outDep: '11:30 AM', outArr: '04:30 PM', retDep: '05:30 PM', retArr: '10:30 PM', price: 950 },
    { bus: createdBuses[34], path: 'Kathmandu->Biratnagar', retPath: 'Biratnagar->Kathmandu', outDep: '08:00 AM', outArr: '04:00 PM', retDep: '08:00 AM', retArr: '04:00 PM', price: 1200 }
  ];

  for (const m of newBusRouteMappings) {
    const outRoute = routeByPath[m.path];
    const retRoute = routeByPath[m.retPath];

    if (outRoute) {
      scheduleTemplates.push({
        busId: m.bus.id,
        routeId: outRoute.id,
        departureTime: m.outDep,
        arrivalTime: m.outArr,
        price: m.price,
        originalPrice: m.price + 200,
        boardingPoint: `${outRoute.from} Central Station`,
        droppingPoint: `${outRoute.to} Bus Park`,
        availableSeats: 15,
        cancellation: 'Free cancellation'
      });
    }

    if (retRoute) {
      scheduleTemplates.push({
        busId: m.bus.id,
        routeId: retRoute.id,
        departureTime: m.retDep,
        arrivalTime: m.retArr,
        price: m.price - 50,
        originalPrice: m.price + 150,
        boardingPoint: `${retRoute.from} Station`,
        droppingPoint: `${retRoute.to} Central Station`,
        availableSeats: 18,
        cancellation: 'Free cancellation'
      });
    }
  }

  // Generate 30 days of schedules
  const schedules = [];
  for (let dayOffset = 0; dayOffset <= 30; dayOffset += 1) {
    const scheduleDate = new Date(today);
    scheduleDate.setDate(today.getDate() + dayOffset);

    for (const template of scheduleTemplates) {
      schedules.push({
        ...template,
        availableSeats: Math.max(template.availableSeats - (dayOffset % 4), 3),
        date: new Date(scheduleDate)
      });
    }
  }

  const createdSchedules = [];
  for (const schedule of schedules) {
    const createdSchedule = await upsertSchedule(schedule);
    createdSchedules.push(createdSchedule);
  }
  console.log(`📅 Created/Updated ${createdSchedules.length} bus schedules`);

  // Create seats for each schedule
  console.log('🪑 Populating seats for schedules (this might take a moment)...');
  let seatCreationCount = 0;
  for (const schedule of createdSchedules) {
    const existingSeatCount = await prisma.seat.count({
      where: { scheduleId: schedule.id }
    });
    if (existingSeatCount > 0) {
      continue;
    }

    const bus = createdBuses.find(b => b.id === schedule.busId);
    const totalSeats = bus.totalSeats;
    
    // Create seats numbered 1 to totalSeats
    const seats = [];
    for (let i = 1; i <= totalSeats; i++) {
      seats.push({
        scheduleId: schedule.id,
        seatNumber: i,
        isBooked: false,
        status: 'available',
        isLadiesSeat: i <= 4 // Mark first 4 seats as ladies seats
      });
    }
    
    // Randomly mark some seats as booked for realistic data
    const bookedCount = Math.floor(Math.random() * (totalSeats - schedule.availableSeats));
    for (let i = 0; i < bookedCount; i++) {
      const randomIndex = Math.floor(Math.random() * seats.length);
      if (seats[randomIndex].status === 'available') {
        seats[randomIndex].isBooked = true;
        seats[randomIndex].status = 'booked';
      }
    }
    
    await prisma.seat.createMany({
      data: seats
    });
    seatCreationCount++;
  }
  console.log(`✅ Fully generated seats for ${seatCreationCount} new schedules`);

  // Create Packages (Adding a beautiful rich portfolio of 10 new fixed & customizable packages of different places!)
  const packages = [
    // Predefined Pokhara Package
    {
      title: 'Pokhara Adventure Package',
      description: 'Explore the beautiful lakes, mountains, and adventure activities in Pokhara.',
      location: 'Pokhara',
      duration: '3 Days / 2 Nights',
      price: 15000,
      originalPrice: 18000,
      image: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=80',
      rating: 4.8,
      reviews: 245,
      includes: JSON.stringify([
        'Hotel accommodation',
        'Breakfast & Dinner',
        'Guided city tour',
        'Boating in Fewa Lake',
        'Transportation'
      ]),
      highlights: JSON.stringify([
        'Fewa Lake',
        'World Peace Pagoda',
        'Davis Falls',
        'Sarangkot Sunrise'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Arrival & Fewa Lake', description: 'Arrive in Pokhara, check-in to your hotel, and enjoy a peaceful evening boating session on Fewa Lake followed by dinner.' },
        { title: 'Day 2: Full City Exploration', description: 'Early morning sunrise excursion to Sarangkot. After breakfast, visit Davis Falls, Gupteshwor Cave, and the World Peace Pagoda.' },
        { title: 'Day 3: Sightseeing & Departure', description: 'Visit Bindhyabasini Temple and local Old Bazaar for souvenir shopping before returning back.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1-2', hotelName: 'Lake View Premium Resort', roomType: 'Deluxe Queen', location: 'Lakeside Pokhara', facilities: 'AC, WiFi, Swimming Pool, Lake View', notes: 'Includes premium buffet breakfast' }
      ]),
      packageType: 'PREDEFINED',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: true,
      allowTransportChange: true,
      activitiesCost: 3000,
      transportCost: 4000,
      hotelCost: 6000,
      extraCharges: 2000,
      advanceAmount: 3000
    },

    // Customizable Bardia Package (Wildlife category)
    {
      title: 'Bardia Wild Tiger Encounter',
      description: 'An ultimate customizable wildlife safari into Bardia National Park, the prime wild tiger habitat of Nepal.',
      location: 'Bardia',
      duration: '4 Days / 3 Nights',
      price: 22000,
      originalPrice: 26000,
      image: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1200&q=80',
      rating: 4.9,
      reviews: 137,
      includes: JSON.stringify([
        'Eco Jungle Resort Lodge Stay',
        'All Meals (Breakfast, Lunch, Dinner)',
        'Full Day Jeep Safari & Walking Safari',
        'Tharu Cultural Dance Performance',
        'Park Entry Permits & Wildlife Guide'
      ]),
      highlights: JSON.stringify([
        'Karnali River Crocodile Sightings',
        'Deep Forest Wild Tiger Spotting',
        'Tharu Heritage Village Tour',
        'Wild Elephant Tracking'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Welcome to Bardia & Tharu Walk', description: 'Arrive in Bardia, drink local welcome refreshments, and stroll through the quaint Tharu village. Evening slide show on Bardia ecology.' },
        { title: 'Day 2: Full Day Jungle Walk & Crocodile Watching', description: 'Embark on a thrilling walking safari with experienced trackers. Stake out at river towers to spot tigers, rhinos, and river birds.' },
        { title: 'Day 3: Deep Forest Jeep Safari', description: 'A full-day jeep excursion deep into the park. Picnic lunch inside the park, visiting remote waterholes for maximum tiger viewing chances.' },
        { title: 'Day 4: River Bird Watch & Departure', description: 'Early morning bird watching by the Karnali River banks, breakfast, and departure.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1-3', hotelName: 'Bardia Tiger Tops Eco Lodge', roomType: 'Air-Cooled Eco Cottage', location: 'Bardia Outskirts', facilities: 'Jungle Views, WiFi in lounge, Organic Dining', notes: 'Best wildlife tracking team in the region' }
      ]),
      packageType: 'CUSTOMIZABLE',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: true,
      allowTransportChange: true,
      activitiesCost: 6000,
      transportCost: 5000,
      hotelCost: 8000,
      extraCharges: 3000,
      advanceAmount: 4000
    },

    // Customizable Ilam Tea Garden escape
    {
      title: 'Ilam Green Rolling Hills Tour',
      description: 'Wander through the spectacular tea gardens of eastern Nepal. Discover local tea culture and serene lakeside shrines.',
      location: 'Ilam',
      duration: '3 Days / 2 Nights',
      price: 14500,
      originalPrice: 17500,
      image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
      rating: 4.7,
      reviews: 94,
      includes: JSON.stringify([
        'Boutique Heritage Hotel stay',
        'Tea Plucking & Tasting Workshop',
        'Mai Pokhari Holy Lake tour',
        'Sunrise view from Kanyam',
        'All private transfers'
      ]),
      highlights: JSON.stringify([
        'Kanyam Tea Estate',
        'Mai Pokhari Sacred Pond',
        'Antu Danda Sunrise view',
        'Organic Cheese & Lollipop Tasting'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Arrival & Kanyam Tea Stroll', description: 'Arrive in beautiful Ilam, stroll through the Kanyam Tea Gardens, take pictures in traditional attire, and enjoy a hot tea tasting session.' },
        { title: 'Day 2: Antu Sunrise & Mai Pokhari sacred lake', description: 'Early morning drive to Antu Danda to catch a glorious sunrise over Mount Kanchenjunga. Afternoon trek to the biological RAMSAR site of Mai Pokhari.' },
        { title: 'Day 3: Cheese factory tour & Departure', description: 'Visit an authentic local yak cheese factory, sample sweet dairy lollipops, and depart for Kathmandu.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1-2', hotelName: 'Ilam Heritage Tea Resort', roomType: 'Garden View Room', location: 'Ilam Bazaar', facilities: 'WiFi, Hot Showers, Tea Terrace', notes: 'Includes private balcony facing tea hills' }
      ]),
      packageType: 'CUSTOMIZABLE',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: true,
      allowTransportChange: false,
      activitiesCost: 3500,
      transportCost: 4000,
      hotelCost: 5000,
      extraCharges: 2000,
      advanceAmount: 3000
    },

    // Fixed Gorkha Historical Tour (Nature/Culture category)
    {
      title: 'Gorkha Heritage & Historical Tour',
      description: 'Journey back in time to the birthplace of unified Nepal. Tour the grand Gorkha Durbar and spiritual cave shrines.',
      location: 'Gorkha',
      duration: '3 Days / 2 Nights',
      price: 11000,
      originalPrice: 13500,
      image: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=80',
      rating: 4.6,
      reviews: 82,
      includes: JSON.stringify([
        'Premium Hotel Accommodation',
        'Breakfast, Lunch & Dinner',
        'Private guided museum & palace tours',
        'Gorkha Durbar entrance ticket',
        'Transport via deluxe coach'
      ]),
      highlights: JSON.stringify([
        'Historic Gorkha Durbar Palace',
        'Gorakhnath Holy Cave Temple',
        'Gorkha Museum & Armory',
        'Panoramic views of Manaslu Range'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Arrival & Museum Exploration', description: 'Drive from Kathmandu to Gorkha, check-in, and tour the Gorkha Museum detailing the historic unification wars and vintage arms.' },
        { title: 'Day 2: Palace Hike & Gorakhnath Cave', description: 'Hike up 1500 stone stairs to the hilltop Gorkha Durbar. Tour the palace ruins, pay respects at the Gorakhnath Cave, and marvel at the massive Himalayan vistas.' },
        { title: 'Day 3: Return journey via historic villages', description: 'Enjoy breakfast and drive back, stopping at beautiful rural heritage viewpoints along the highway.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1-2', hotelName: 'Gorkha Hill Palace Resort', roomType: 'Mountain View Suite', location: 'Gorkha Ridge', facilities: 'AC, WiFi, Mountain View Bar', notes: 'Best views of Manaslu Peak in the region' }
      ]),
      packageType: 'PREDEFINED',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: false,
      allowTransportChange: true,
      activitiesCost: 2000,
      transportCost: 3000,
      hotelCost: 4500,
      extraCharges: 1500,
      advanceAmount: 2000
    },

    // Customizable Rara Lake Journey (Adventure category)
    {
      title: 'Rara Lake Heavenly Overland Journey',
      description: 'An epic customizable voyage through Nepals rugged west to the shimmering turquoise waters of Rara Lake.',
      location: 'Rara Lake',
      duration: '6 Days / 5 Nights',
      price: 32000,
      originalPrice: 38000,
      image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80',
      rating: 4.9,
      reviews: 110,
      includes: JSON.stringify([
        'Lakeside Tented Camping or Wooden Cottage Lodge',
        'Breakfast, Lunch, Dinner',
        'Horse Riding session by the lake',
        'Boating across Rara Lake',
        'Expert local mountain guides & park fees'
      ]),
      highlights: JSON.stringify([
        'Turquoise Shimmering Rara Lake',
        'Pine and Juniper Forest Hikes',
        'Murma Top Panoramic Viewpoint',
        'Rugged Western Overland Experience'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Kathmandu to Nepalgunj Transit', description: 'Comfort transit drive or flight to the warm western plains of Nepalgunj. Check-in to hotel.' },
        { title: 'Day 2: Nepalgunj to Talcha Mountain flight / Overland', description: 'Breathtaking short mountain flight landing at Talcha airport or scenic jeep drive to the foothills of Mugu. Trek 2 hours to Rara Lake.' },
        { title: 'Day 3: Shimmering Lake Exploration & Boating', description: 'Wake up to the pristine lake reflection. Enjoy horse riding along the 13km lake perimeter and a midday boating tour.' },
        { title: 'Day 4: Hike to Murma Top viewpoint', description: 'Challenging but rewarding 3-hour hike to Murma Top (3700m) for a complete bird-eye panorama of Rara Lake and surrounding peaks.' },
        { title: 'Day 5: Forest stroll & return transit', description: 'Hike back to Talcha, fly or drive back to Nepalgunj for a comfortable overnight stay.' },
        { title: 'Day 6: Return to Kathmandu', description: 'Return travel back to Kathmandu, concluding the legendary western journey.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1, 5', hotelName: 'Hotel Sneha Luxury', roomType: 'Executive Poolside', location: 'Nepalgunj', facilities: 'AC, Swimming Pool, Fine Dining', notes: 'Premium transit hotel' },
        { dayRange: 'Day 2-4', hotelName: 'Rara Heritage Wood Cottages', roomType: 'Lakeside Log Cabin', location: 'Rara Lake bank', facilities: 'Warm Bedding, Hot Water bucket, campfire', notes: 'Stunning rustic location right on lake shore' }
      ]),
      packageType: 'CUSTOMIZABLE',
      isPublished: true,
      allowHotelUpgrade: false,
      allowActivitySelection: true,
      allowTransportChange: true,
      activitiesCost: 8000,
      transportCost: 10000,
      hotelCost: 10000,
      extraCharges: 4000,
      advanceAmount: 5000
    },

    // Fixed Bandipur Newari Village Package (Nature/Culture)
    {
      title: 'Bandipur Ancient Newari Village Retreat',
      description: 'Unwind in the beautifully preserved 18th-century Newari merchant town of Bandipur, acting as a living museum.',
      location: 'Bandipur',
      duration: '2 Days / 1 Night',
      price: 8500,
      originalPrice: 10000,
      image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
      rating: 4.8,
      reviews: 145,
      includes: JSON.stringify([
        'Authentic Boutique Newari Lodge stay',
        'Traditional Newari Buffet dinner',
        'Guided historical town and temple walks',
        'Visit to the colossal Siddha Cave',
        'Round-trip transfers'
      ]),
      highlights: JSON.stringify([
        'Traditional Wooden Carved Balconies',
        'Siddha Cave Exploration (Largest in Nepal)',
        'Thani Mai Temple Sunset Viewpoint',
        'Car-free cobblestone streets'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Arrival & Cobblestone stroll', description: 'Arrive in Bandipur, walk through the vehicle-free brick-cobbled bazaar, photograph Newari wooden carvings, and watch a glorious sunset from Thani Mai hill.' },
        { title: 'Day 2: Siddha Cave adventure & Departure', description: 'After a hearty organic breakfast, hike down to Siddha Cave, marveling at stalactites and huge caverns, before returning.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1', hotelName: 'The Old Inn Bandipur', roomType: 'Heritage Boutique Double', location: 'Bandipur Main Street', facilities: 'Eco-WiFi, Hot showers, library terrace', notes: 'Exquisite restored 100-year-old merchant home' }
      ]),
      packageType: 'PREDEFINED',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: false,
      allowTransportChange: true,
      activitiesCost: 1500,
      transportCost: 2500,
      hotelCost: 3500,
      extraCharges: 1000,
      advanceAmount: 1500
    },

    // Fixed Kalinchowk Snow package (Adventure)
    {
      title: 'Kalinchowk Snowy Heights Tour',
      description: 'A thrilling high-altitude snow experience at Kalinchowk. Ride the scenic cable car and worship at the peak shrine.',
      location: 'Kalinchowk',
      duration: '2 Days / 1 Night',
      price: 7500,
      originalPrice: 9000,
      image: 'https://images.unsplash.com/photo-1482862549707-f63cb32c5fd9?auto=format&fit=crop&w=1200&q=80',
      rating: 4.7,
      reviews: 198,
      includes: JSON.stringify([
        'Cozy Alpine Wooden Lodge stay',
        'Warm Bonfire & Barbeque dinner',
        'Round-trip Cable Car Ticket',
        'Shrine tour & hiking guides',
        'Deluxe 4x4 Jeep transport'
      ]),
      highlights: JSON.stringify([
        'Kalinchowk Bhagwati Peak Shrine (3842m)',
        'Spectacular Gauri Shankar snow views',
        'Panoramic Cable Car Ride',
        'Kuri Village Snow Play'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Drive to Kuri & Evening Bonfire', description: 'Drive via scenic Araniko Highway up to Kuri Village. Check-in to your alpine lodge, play in the snow, and enjoy a warm bonfire dinner.' },
        { title: 'Day 2: Cable Car to Shrine & Return', description: 'Early morning cable car ride to the Kalinchowk Bhagwati temple. Capture breathtaking sunrise over the clouds and snowy peaks, hike back, and drive back.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1', hotelName: 'Kuri Alpine Resort', roomType: 'Insulated Wood Cabin', location: 'Kuri Village valley', facilities: 'Heated rooms, WiFi, Hot water showers', notes: 'Located directly next to cable car station' }
      ]),
      packageType: 'PREDEFINED',
      isPublished: true,
      allowHotelUpgrade: false,
      allowActivitySelection: false,
      allowTransportChange: true,
      activitiesCost: 1500,
      transportCost: 2500,
      hotelCost: 2500,
      extraCharges: 1000,
      advanceAmount: 1000
    },

    // Customizable Janakpur Pilgrimage
    {
      title: 'Janakpur Cultural & Ram Janaki Pilgrimage',
      description: 'Immerse yourself in Mithila heritage. Visit the stunning marble Janaki Temple and holy bathing ponds.',
      location: 'Janakpur',
      duration: '3 Days / 2 Nights',
      price: 13000,
      originalPrice: 15500,
      image: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
      rating: 4.8,
      reviews: 121,
      includes: JSON.stringify([
        'Premium City Hotel stay',
        'Mithila Art Painting workshop',
        'Guided temple & ancient pond tour',
        'Local Mithila Thali experience',
        'Comfort AC transport'
      ]),
      highlights: JSON.stringify([
        'Ornate Mughal-Hindu Janaki Mandir',
        'Mithila Art & Craft Heritage Center',
        'Ganga Sagar Evening Aarti',
        'Ram Sita Vivah Mandap'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Arrival & Ganga Sagar Aarti', description: 'Arrive in Janakpur, check-in, and attend the beautiful evening Ganga Sagar oil lamp Aarti ritual by the historical pond.' },
        { title: 'Day 2: Janaki Mandir & Mithila Art Tour', description: 'Tour the spectacular Janaki Mandir, Vivah Mandap, and participate in a hands-on Mithila painting workshop led by local women.' },
        { title: 'Day 3: Heritage shopping & Departure', description: 'Shop local handicrafts, sweet Mithila sweets (Maha Prasad), and drive back to Kathmandu.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1-2', hotelName: 'Hotel Welcome Premium', roomType: 'Executive AC Double', location: 'Janakpur Center', facilities: 'AC, WiFi, Restaurant, Room Service', notes: 'Best hospitality in Janakpur Dham' }
      ]),
      packageType: 'CUSTOMIZABLE',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: false,
      allowTransportChange: true,
      activitiesCost: 3000,
      transportCost: 4000,
      hotelCost: 4500,
      extraCharges: 1500,
      advanceAmount: 2000
    },

    // Fixed Dhulikhel Panoramic Getaway (Nature category)
    {
      title: 'Dhulikhel Himalayan Sunrise Getaway',
      description: 'Breathe clean air and watch the entire Himalayan ridge light up during sunrise. Perfect short escape.',
      location: 'Dhulikhel',
      duration: '2 Days / 1 Night',
      price: 6500,
      originalPrice: 7800,
      image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      rating: 4.6,
      reviews: 73,
      includes: JSON.stringify([
        'Luxe Hilltop Resort Cottage Stay',
        'Organic Farm-to-Table Dinner & Breakfast',
        'Sunset guided hike to Kali Temple',
        'Transportation via private car'
      ]),
      highlights: JSON.stringify([
        'Kali Temple Ridge Hike',
        'Breathtaking Langtang & Everest sunrise views',
        '1000 steps garden walk',
        'Quiet pine forests'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Scenic drive & Sunset hike', description: 'Drive to Dhulikhel, check-in to your resort cottage, and take a scenic forest hike to Kali Temple for an incredible sunset over the valleys.' },
        { title: 'Day 2: Sunrise & Farm stroll', description: 'Wake up at 5:30 AM to catch the glorious pink sunray on snow peaks. Stroll in the organic farm, enjoy breakfast, and return.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1', hotelName: 'Dhulikhel Mountain Resort', roomType: 'Deluxe Cottage Room', location: 'Dhulikhel Ridge', facilities: 'WiFi, Hot showers, garden balconies, organic cafe', notes: 'Unobstructed mountain viewing terraces' }
      ]),
      packageType: 'PREDEFINED',
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: false,
      allowTransportChange: false,
      activitiesCost: 1000,
      transportCost: 2000,
      hotelCost: 2500,
      extraCharges: 1000,
      advanceAmount: 1000
    },

    // Customizable Langtang Valley Trek (Nature/Adventure category)
    {
      title: 'Langtang Valley Glacial Trekking',
      description: 'Trek along rushing rivers, lush rhododendron forests, and massive yak pastures under towering snow mountains.',
      location: 'Langtang',
      duration: '7 Days / 6 Nights',
      price: 26000,
      originalPrice: 31000,
      image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      rating: 4.9,
      reviews: 154,
      includes: JSON.stringify([
        'Alpine Tea House accommodations',
        'Warm trekking meals (Breakfast, Lunch, Dinner)',
        'Langtang National Park Entry Permits & TIMS card',
        'Professional licensed mountain guide',
        'Jeep transport to Syabrubesi trailhead'
      ]),
      highlights: JSON.stringify([
        'Kyanjin Gompa ancient monastery (3870m)',
        'Climb Kyanjin Ri (4773m) peak viewpoint',
        'Syabrubesi to Langtang Tamang culture',
        'Breathtaking glacial scenery'
      ]),
      itinerary: JSON.stringify([
        { title: 'Day 1: Drive to Syabrubesi', description: 'Scenic drive via Trishuli valley up to the trekking gateway town of Syabrubesi. Rest at the guest house.' },
        { title: 'Day 2: Trek to Lama Hotel', description: 'Cross suspension bridges and climb steadily through bamboo and rhododendron forests beside the Langtang River to Lama Hotel.' },
        { title: 'Day 3: Trek to Langtang Village', description: 'Climb further through forest paths, enjoying the first massive views of Langtang Lirung, reaching the reconstructed Langtang Village.' },
        { title: 'Day 4: Trek to Kyanjin Gompa', description: 'A short, beautiful walk up to Kyanjin Gompa. Explore the cheese factory and ancient local monastery in the afternoon.' },
        { title: 'Day 5: Kyanjin Ri Peak climb & exploration', description: 'Early morning climb to Kyanjin Ri (4773m) for a complete 360-degree panorama of Langtang glaciers and peaks. Rest afternoon.' },
        { title: 'Day 6: Trek back to Lama Hotel', description: 'Descend back along the valley, enjoying easier downhill walking to Lama Hotel.' },
        { title: 'Day 7: Trek to Syabrubesi & Drive back', description: 'Walk down to Syabrubesi, board your private jeep, and drive back to Kathmandu.' }
      ]),
      hotels: JSON.stringify([
        { dayRange: 'Day 1, 6', hotelName: 'Syabrubesi River View Lodge', roomType: 'Standard twin sharing', location: 'Syabrubesi', facilities: 'WiFi, Hot water shower', notes: 'Comfortable trailhead rest' },
        { dayRange: 'Day 2-5', hotelName: 'Langtang Valley Tea Houses', roomType: 'Wooden Alpine Room', location: 'Trek Route', facilities: 'Warm beds, common dining heater', notes: 'Authentic local family-run teahouses' }
      ]),
      packageType: 'CUSTOMIZABLE',
      isPublished: true,
      allowHotelUpgrade: false,
      allowActivitySelection: true,
      allowTransportChange: true,
      activitiesCost: 5000,
      transportCost: 6000,
      hotelCost: 9000,
      extraCharges: 6000,
      advanceAmount: 4000
    }
  ];

  for (const pkg of packages) {
    await upsertPackage(pkg);
  }
  console.log(`📦 Created/Updated ${packages.length} premium fixed and customizable packages`);

  console.log('🎉 Seeding successfully completed! Database is fully loaded with realistic rich data.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
