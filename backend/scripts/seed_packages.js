const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Cleaning up existing packages...');
  await prisma.package.deleteMany({});

  const packages = [
    {
      title: "Annapurna Base Camp Expedition",
      description: "A legendary trek to the heart of the Annapurna massif. Experience diverse landscapes, from lush rhododendron forests to the stark bellezza of high-altitude alpine terrain.",
      location: "Pokhara / ABC",
      duration: "7 Days, 6 Nights",
      price: 45000,
      originalPrice: 55000,
      rating: 4.9,
      reviews: 128,
      image: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957",
      includes: JSON.stringify(["Trek Permit", "TIMS Card", "Full Board Meals", "Professional Guide", "Porters"]),
      highlights: JSON.stringify(["Machhapuchhre Views", "Natural Hot Spring", "Glacial Sanctuary", "Local Guesthouses"]),
      itinerary: JSON.stringify([
        { title: "Arrival in Pokhara", description: "Transfer to hotel, trek orientation and gear check." },
        { title: "Pokhara to Nayapul & Trek to Ulleri", description: "Drive to Nayapul and start the walk through forest trails." },
        { title: "Ulleri to Ghorepani", description: "Ascend through stone steps to the village of Ghorepani." },
        { title: "Poon Hill Sunrise & Trek to Tadapani", description: "Early morning hike for 360-degree Himalayan views." },
        { title: "Tadapani to Chhomrong", description: "Walk through deep forests and Gurung settlements." },
        { title: "Chhomrong to Himalaya", description: "Steep descents and climbs towards the high sanctuary." },
        { title: "ABC Final Push", description: "Reach the base camp of the 10th highest peak in the world." }
      ]),
      hotels: JSON.stringify([
        { dayRange: "Day 1", hotelName: "Hotel Lakeside View", location: "Pokhara", roomType: "Deluxe", facilities: "WiFi, Hot Water, Breakfast", notes: "Lakeside base before trek" },
        { dayRange: "Day 2-6", hotelName: "Alpine Tea Houses", location: "Trail Side", roomType: "Standard", facilities: "Basic Stay, Shared Bath", notes: "Authentic mountain experience" }
      ]),
      transportDetails: JSON.stringify({ type: "Private Jeep", pickup: "Pokhara Airport", drop: "Nayapul", notes: "Round trip included" }),
      packageType: "PREDEFINED",
      isPublished: true,
      activitiesCost: 15000,
      transportCost: 8000,
      hotelCost: 12000,
      extraCharges: 10000,
      advanceAmount: 5000
    },
    {
      title: "Everest Luxury Panorama",
      description: "Experience the magic of the Everest region without the extreme trek. This helicopter-assisted tour offers luxury stays and breathtaking views of the world's highest peaks.",
      location: "Namche Bazaar",
      duration: "5 Days, 4 Nights",
      price: 125000,
      originalPrice: 150000,
      rating: 5.0,
      reviews: 45,
      image: "https://images.unsplash.com/photo-1544735716-392fe2489ffa",
      includes: JSON.stringify(["Heli Transfers", "Luxury Lodges", "Champagne Breakfast", "Sherpa Guide", "O2 Support"]),
      highlights: JSON.stringify(["Everest Heli landing", "Kalapatthar Views", "Khumjung Monastery", "Luxury Everest View Hotel stay"]),
      itinerary: JSON.stringify([
        { title: "KTM to Lukla Landing", description: "Thrilling flight to Lukla and easy walk to Phakding." },
        { title: "Namche Hike", description: "Ascend to the Sherpa capital with first hidden views of Everest." },
        { title: "Everest View Hotel", description: "Stay at the world's highest hotel. Breakfast with a view." },
        { title: "Heli to Everest BC", description: "Leisurely flight over the icefall and landing at Kalapatthar." },
        { title: "Lukla to KTM", description: "Scenic departure back to the valley." }
      ]),
      hotels: JSON.stringify([
        { dayRange: "Day 1-2", hotelName: "Yeti Mountain Home", location: "Phakding/Namche", roomType: "Premium", facilities: "Heated Rooms, Electric Blanket, WiFi", notes: "Best luxury on trail" },
        { dayRange: "Day 3-4", hotelName: "Hotel Everest View", location: "Syangboche", roomType: "Suite", facilities: "Oxygen vent, Balcony, Gourmet Dining", notes: "Waking up to Everest" }
      ]),
      transportDetails: JSON.stringify({ type: "Helicopter", pickup: "Kathmandu Airport", drop: "Lukla/Syangboche", notes: "Private charter experience" }),
      packageType: "CUSTOMIZABLE",
      isPublished: true,
      allowHotelUpgrade: true,
      allowActivitySelection: true,
      activitiesCost: 50000,
      transportCost: 40000,
      hotelCost: 25000,
      extraCharges: 10000,
      advanceAmount: 15000
    },
    {
      title: "Chitwan Jungle Safari Deluxe",
      description: "Dive into the subtropical jungles of Chitwan. Encounter one-horned rhinos, crocodiles, and if you're lucky, the Bengal Tiger.",
      location: "Chitwan National Park",
      duration: "3 Days, 2 Nights",
      price: 18500,
      originalPrice: 22000,
      rating: 4.8,
      reviews: 89,
      image: "https://images.unsplash.com/photo-1581404111306-0248dc69904d",
      includes: JSON.stringify(["Park Entrance", "Jeep Safari", "Canoe Ride", "Tharu Culture Dance", "All Meals"]),
      highlights: JSON.stringify(["Rhino Sighting", "Elephant Breeding Center", "Sunset at Rapti River", "Tiger Track"]),
      itinerary: JSON.stringify([
        { title: "Arrival & Tharu Village", description: "Check-in and evening cultural performance." },
        { title: "Jungle Safari & Canoeing", description: "Full day of wildlife exploration." },
        { title: "Bird Watching & Departure", description: "Early morning nature walk before check-out." }
      ]),
      hotels: JSON.stringify([
        { dayRange: "Day 1-2", hotelName: "Barahi Jungle Lodge", location: "Meghauli", roomType: "Deluxe Cottage", facilities: "Pool, WiFi, Outdoor Shower", notes: "Riverfront luxury" }
      ]),
      transportDetails: JSON.stringify({ type: "Tourist Bus", pickup: "Kathmandu/Pokhara", drop: "Sauraha", notes: "AC Bus transfers" }),
      packageType: "PREDEFINED",
      isPublished: true,
      activitiesCost: 5500,
      transportCost: 3000,
      hotelCost: 8000,
      extraCharges: 2000,
      advanceAmount: 3000
    },
    {
      title: "Muktinath Pilgrimage & Jeep Adventure",
      description: "A spiritual and adventurous journey to the sacred Muktinath Temple. Travel through the deepest gorge in the world and enjoy the Martian landscapes of Mustang.",
      location: "Mustang / Jomsom",
      duration: "4 Days, 3 Nights",
      price: 28000,
      originalPrice: 32000,
      rating: 4.7,
      reviews: 62,
      image: "https://images.unsplash.com/photo-1623492701902-47dc207df5dc",
      includes: JSON.stringify(["AC Jeep", "Temple Entry", "Permits", "Breakfast", "Guide"]),
      highlights: JSON.stringify(["108 Water Spouts", "Eternal Flame", "Kaligandaki River", "Jomsom Apple Orchards"]),
      itinerary: JSON.stringify([
        { title: "Pokhara to Tatopani", description: "Scenic drive alongside the river and bath in natural hot springs." },
        { title: "Tatopani to Kagbeni", description: "Enter the restricted gateway of Mustang. Incredible breeze and desert views." },
        { title: "Muktinath Darshan", description: "Reach the sacred height of 3,800m. 108 spouts and holy baths." },
        { title: "Return to Pokhara", description: "Full day drive back through Marpha village." }
      ]),
      hotels: JSON.stringify([
        { dayRange: "Day 1", hotelName: "Tatopani Guest House", location: "Tatopani", roomType: "Standard", facilities: "Hot Spring Access", notes: "Best for relaxation" },
        { dayRange: "Day 2-3", hotelName: "Hotel Red House", location: "Kagbeni", roomType: "Deluxe", facilities: "Classic Mustang Vibe, WiFi", notes: "Historical setting" }
      ]),
      transportDetails: JSON.stringify({ type: "4WD Scorpio Jeep", pickup: "Pokhara Hotel", drop: "Pokhara Hotel", notes: "Experienced mountain driver" }),
      packageType: "PREDEFINED",
      isPublished: true,
      activitiesCost: 4000,
      transportCost: 12000,
      hotelCost: 7000,
      extraCharges: 5000,
      advanceAmount: 4000
    },
    {
      title: "Lumbini: Birthplace of Buddha",
      description: "A peaceful retreat to the birthplace of Lord Buddha. Explore diverse monasteries from around the world and soak in the spiritual energy of the Maya Devi Temple.",
      location: "Lumbini",
      duration: "3 Days, 2 Nights",
      price: 15500,
      originalPrice: 18000,
      rating: 4.9,
      reviews: 34,
      image: "https://images.unsplash.com/photo-1590059510521-f187d7f7669d",
      includes: JSON.stringify(["Hotel stays", "Guide", "Monastic Zone Pass", "Breakfast"]),
      highlights: JSON.stringify(["Maya Devi Temple", "World Peace Pagoda", "Eternal Flame", "International Monasteries"]),
      itinerary: JSON.stringify([
        { title: "Arrival in Lumbini", description: "Transfer to Buddhist theme hotel and evening stroll." },
        { title: "Spiritual Exploration", description: "Full day tour of the Monastic Zone via E-Rickshaw." },
        { title: "Final Prayer & Departure", description: "Morning meditation at the garden before heading back." }
      ]),
      hotels: JSON.stringify([
        { dayRange: "Day 1-2", hotelName: "Hotel Kasai", location: "Lumbini Garden", roomType: "Zen Premium", facilities: "Garden View, AC, WiFi", notes: "Inside the peaceful zone" }
      ]),
      transportDetails: JSON.stringify({ type: "AC Tourist Bus", pickup: "Kathmandu/Pokhara", drop: "Lumbini", notes: "Comfortable highway journey" }),
      packageType: "CUSTOMIZABLE",
      isPublished: true,
      allowHotelUpgrade: true,
      activitiesCost: 3000,
      transportCost: 4500,
      hotelCost: 6500,
      extraCharges: 1500,
      advanceAmount: 2500
    }
  ];

  for (const pkg of packages) {
    await prisma.package.create({ data: pkg });
  }

  console.log('Successfully seeded 3 premium packages.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
