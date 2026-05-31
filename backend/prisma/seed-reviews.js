const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting reviews seeding...');

  // 1. Fetch or create test users to own the reviews (multiple for realism)
  const reviewerProfiles = [
    { name: 'Sanjeev Sharma', email: 'passenger@travelport.com', phone: '9841234567' },
    { name: 'Priya Adhikari', email: 'priya.adhikari@travelport.com', phone: '9812345678' },
    { name: 'Rajesh Thapa', email: 'rajesh.thapa@travelport.com', phone: '9801234567' },
    { name: 'Anita Gurung', email: 'anita.gurung@travelport.com', phone: '9867123456' },
    { name: 'Bikash Shrestha', email: 'bikash.shrestha@travelport.com', phone: '9845678901' },
    { name: 'Sita Rai', email: 'sita.rai@travelport.com', phone: '9823456789' },
  ];

  const users = [];
  for (const profile of reviewerProfiles) {
    let user = await prisma.user.findFirst({ where: { email: profile.email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          role: 'passenger'
        }
      });
      console.log(`Created reviewer: ${user.name}`);
    }
    users.push(user);
  }

  console.log(`Using ${users.length} reviewers for seeding.`);

  // 2. Add reviews for Buses
  const buses = await prisma.bus.findMany({
    include: { schedules: true }
  });

  console.log(`Found ${buses.length} buses total.`);

  // Skip a few buses randomly (3 buses won't get reviews)
  const SKIP_COUNT = 3;
  const skipIndices = new Set();
  while (skipIndices.size < Math.min(SKIP_COUNT, buses.length)) {
    skipIndices.add(Math.floor(Math.random() * buses.length));
  }
  const skippedBusNames = [...skipIndices].map(i => buses[i].busName);
  console.log(`Skipping reviews for ${SKIP_COUNT} buses: ${skippedBusNames.join(', ')}`);

  const busReviewTemplates = [
    { rating: 5, text: 'Extremely clean bus, highly professional driver and helper! Kept strictly to schedule. The air conditioning was perfect throughout the journey.' },
    { rating: 4, text: 'Comfortable luxury seats and good air conditioning. Arrived 15 minutes late due to traffic on the highway, but overall a great experience.' },
    { rating: 5, text: 'Best booking experience ever! The seats were spacious, mineral water was provided, and the entertainment system worked perfectly. Highly recommend.' },
    { rating: 4, text: 'Smooth ride from start to finish. Charging ports were working perfectly and WiFi was available. Only minor issue was a short delay at the boarding point.' },
    { rating: 5, text: 'Traveled with my family and everyone was comfortable. The bus was well-maintained, staff was courteous, and we reached on time. Will definitely book again!' },
    { rating: 3, text: 'Decent service overall. Bus was clean but the AC was a bit too cold. Arrival was on time which was good. Average experience for the price.' },
    { rating: 5, text: 'Outstanding service! The driver was experienced and drove safely through mountain roads. Blankets and pillows were provided. Premium experience.' },
    { rating: 4, text: 'Good value for money. The bus departed right on schedule and the journey was comfortable. Snacks were provided midway. Would recommend to friends.' },
    { rating: 5, text: 'Booked through TravelPort and the entire process was seamless. The live tracking feature gave me peace of mind. Bus quality was top-notch!' },
    { rating: 4, text: 'Nice and clean bus with friendly staff. The rest stop was well-timed and the driver maintained a safe speed throughout. Comfortable reclining seats.' },
    { rating: 3, text: 'The bus was okay but could use better suspension. Seats were comfortable enough for the journey duration. Reached destination safely.' },
    { rating: 5, text: 'Absolutely loved the night bus experience! Sleeper berths were spacious, curtains for privacy, and the bus was whisper-quiet. Best overnight travel option in Nepal.' },
    { rating: 4, text: 'Very professional service. The bus was spotless and had a pleasant fragrance. Music system was good. Only wish the legroom was slightly more.' },
    { rating: 5, text: 'Traveled during festival season and was worried about delays, but the bus maintained its schedule perfectly. Excellent service by the operator!' },
    { rating: 4, text: 'Good experience overall. The booking was easy, seat selection worked great, and the journey was smooth. AC worked well even in the heat.' },
    { rating: 5, text: 'This operator never disappoints! Have traveled multiple times and the quality is always consistent. Clean bus, safe driving, and punctual departures.' },
  ];

  for (let i = 0; i < buses.length; i++) {
    if (skipIndices.has(i)) {
      console.log(`⏭️  Skipping bus: ${buses[i].busName} (intentionally no reviews)`);
      continue;
    }

    const bus = buses[i];

    // Find or create a schedule for this bus
    let schedule = bus.schedules[0];
    if (!schedule) {
      console.log(`Creating dummy schedule for bus ${bus.busName}...`);
      const route = await prisma.route.findFirst();
      if (!route) continue;

      schedule = await prisma.busSchedule.create({
        data: {
          busId: bus.id,
          routeId: route.id,
          departureTime: '07:00 AM',
          arrivalTime: '02:00 PM',
          price: 1200,
          boardingPoint: 'Gongabu Bus Park',
          droppingPoint: 'Prithvi Chowk',
          availableSeats: 30,
          date: new Date()
        }
      });
    }

    // Check if there are already reviews for this bus
    const existingReviews = await prisma.busReview.findMany({ where: { busId: bus.id } });
    if (existingReviews.length > 0) {
      console.log(`Bus ${bus.busName} already has ${existingReviews.length} reviews, skipping.`);
      continue;
    }

    // Add 2-4 reviews per bus (vary the count)
    const reviewCount = 2 + (i % 3); // 2, 3, or 4 reviews
    for (let r = 0; r < reviewCount; r++) {
      const template = busReviewTemplates[(i * 3 + r) % busReviewTemplates.length];
      const reviewer = users[(i + r) % users.length];

      // Create a unique completed booking for this review
      const seatNumbers = [r + 5];
      const passengerDetails = [{ name: reviewer.name, age: 28 + r, gender: r % 2 === 0 ? 'Male' : 'Female', seatNumber: r + 5 }];
      const booking = await prisma.booking.create({
        data: {
          userId: reviewer.id,
          scheduleId: schedule.id,
          seatNumbers: JSON.stringify(seatNumbers),
          passengerDetails: JSON.stringify(passengerDetails),
          totalPrice: schedule.price,
          status: 'completed',
          paymentStatus: 'paid',
          contactName: reviewer.name,
          contactEmail: reviewer.email,
          contactPhone: reviewer.phone || '9841234567'
        }
      });

      // Create approved bus review with varied dates
      const reviewDate = new Date();
      reviewDate.setDate(reviewDate.getDate() - Math.floor(Math.random() * 60 + 1)); // 1-60 days ago

      await prisma.busReview.create({
        data: {
          userId: reviewer.id,
          busId: bus.id,
          bookingId: booking.id,
          rating: template.rating,
          reviewText: template.text,
          status: 'approved',
          createdAt: reviewDate
        }
      });
    }

    // Update the bus average rating
    const allReviews = await prisma.busReview.findMany({
      where: { busId: bus.id, status: 'approved' }
    });
    const avg = allReviews.reduce((sum, rv) => sum + rv.rating, 0) / allReviews.length;
    await prisma.bus.update({
      where: { id: bus.id },
      data: {
        rating: parseFloat(avg.toFixed(1)),
        reviews: allReviews.length
      }
    });

    console.log(`✅ Seeded ${reviewCount} reviews for bus: ${bus.busName} (avg: ${avg.toFixed(1)})`);
  }

  // 3. Add reviews for Packages
  const packages = await prisma.package.findMany();
  console.log(`Found ${packages.length} packages to seed reviews for.`);

  const pkgReviewTemplates = [
    { rating: 5, text: 'An absolutely magical trip! The hotel in Pokhara was premium, and the sunrise at Sarangkot was unforgettable.' },
    { rating: 4, text: 'Nicely managed tour. The itinerary was well balanced, and transport was extremely comfortable. Highly recommended.' },
    { rating: 5, text: 'Unbelievable experience in Chitwan! Saw rhinos and loved the canoe ride. Guides were super helpful.' },
    { rating: 5, text: 'Perfect custom honeymoon package. TravelPort handled all modifications seamlessly. 10/10!' },
    { rating: 4, text: 'Great value for money. The hotel was clean and the food was delicious. The tour guide was knowledgeable.' },
    { rating: 5, text: 'Everything was perfectly organized. From pickup to drop-off, the entire experience was hassle-free and enjoyable.' },
  ];

  for (let i = 0; i < packages.length; i++) {
    const pkg = packages[i];

    // Check if there are already reviews for this package
    const existingReviews = await prisma.packageReview.findMany({ where: { packageId: pkg.id } });
    if (existingReviews.length > 0) {
      console.log(`Package ${pkg.title} already has reviews, skipping.`);
      continue;
    }

    // Add 2 reviews per package
    for (let r = 0; r < 2; r++) {
      const template = pkgReviewTemplates[(i * 2 + r) % pkgReviewTemplates.length];
      const reviewer = users[(i + r) % users.length];
      const mockBookingId = `TRV-${Math.floor(100000 + Math.random() * 900000)}`;

      const payload = {
        bookingId: mockBookingId,
        packageId: pkg.id,
        bookingType: 'fixed-package',
        packageTitle: pkg.title,
        displayTitle: pkg.title,
        destination: pkg.location,
        travelerCount: 2,
        totalPrice: pkg.price * 2,
        status: 'completed'
      };

      // Create a completed contact record (package booking representation)
      const contact = await prisma.contact.create({
        data: {
          name: reviewer.name,
          email: reviewer.email,
          phone: reviewer.phone || '9841234567',
          subject: `PACKAGE_BOOKING::${mockBookingId}`,
          message: JSON.stringify(payload),
          status: 'completed'
        }
      });

      const reviewDate = new Date();
      reviewDate.setDate(reviewDate.getDate() - Math.floor(Math.random() * 45 + 1));

      // Create approved package review
      await prisma.packageReview.create({
        data: {
          userId: reviewer.id,
          packageId: pkg.id,
          bookingId: contact.id,
          rating: template.rating,
          reviewText: template.text,
          status: 'approved',
          createdAt: reviewDate
        }
      });
    }

    // Update package average rating
    const allReviews = await prisma.packageReview.findMany({
      where: { packageId: pkg.id, status: 'approved' }
    });
    const avg = allReviews.reduce((sum, rv) => sum + rv.rating, 0) / allReviews.length;
    await prisma.package.update({
      where: { id: pkg.id },
      data: {
        rating: parseFloat(avg.toFixed(1)),
        reviews: allReviews.length
      }
    });

    console.log(`✅ Seeded reviews for package: ${pkg.title}`);
  }

  console.log('\n🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seeding reviews failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
