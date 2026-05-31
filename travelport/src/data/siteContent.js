import pokharaImg from "../assets/pokhara.jpg";
import chitwanImg from "../assets/chitwan.jpg";
import lumbiniImg from "../assets/lumbini.jpg";

export const CITY_IMAGE_MAP = {
  Kathmandu:
    "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=80",
  Pokhara: pokharaImg,
  Lumbini: lumbiniImg,
  Chitwan: chitwanImg,
  Mustang:
    "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80",
  Ilam:
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
  Janakpur:
    "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80",
  Bandipur:
    "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80",
  Gorkha:
    "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=80",
  Bardia:
    "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1200&q=80",
  "Rara Lake":
    "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
  Kalinchowk:
    "https://images.unsplash.com/photo-1482862549707-f63cb32c5fd9?auto=format&fit=crop&w=1200&q=80",
  Dhulikhel:
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
  Nagarkot:
    "https://images.unsplash.com/photo-1518098268026-4e43a1a009de?auto=format&fit=crop&w=1200&q=80",
  Langtang:
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
};

export const DESTINATIONS = [
  {
    name: "Kathmandu",
    description: "Heritage squares, rooftop cafes, and city energy before the long road out.",
    price: "From Rs. 900",
    image: CITY_IMAGE_MAP.Kathmandu,
  },
  {
    name: "Pokhara",
    description: "Lakeside mornings, mountain reflections, and soft adventure weekends.",
    price: "From Rs. 800",
    image: CITY_IMAGE_MAP.Pokhara,
  },
  {
    name: "Lumbini",
    description: "Peaceful pilgrimage routes with calm stays and spiritual landmarks.",
    price: "From Rs. 1,100",
    image: CITY_IMAGE_MAP.Lumbini,
  },
  {
    name: "Chitwan",
    description: "Wildlife lodges, safari rides, and jungle experiences in one itinerary.",
    price: "From Rs. 950",
    image: CITY_IMAGE_MAP.Chitwan,
  },
  {
    name: "Mustang",
    description: "Remote landscapes, dramatic roads, and premium mountain travel planning.",
    price: "From Rs. 3,400",
    image: CITY_IMAGE_MAP.Mustang,
  },
  {
    name: "Bardia",
    description: "Deep forests, crocodile rivers, and premium safari lodges in tiger territory.",
    price: "From Rs. 18,500",
    image: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1200&q=80",
  },
  {
    name: "Ilam",
    description: "Lush rolling tea estates, serene misty mornings, and organic cheeses.",
    price: "From Rs. 14,000",
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
  },
  {
    name: "Rara Lake",
    description: "The crown jewel turquoise lake of deep west Nepal, surrounded by pines.",
    price: "From Rs. 32,000",
    image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
  },
  {
    name: "Gorkha",
    description: "The ancestral capital durbar Palace, birthplace of unified Nepal.",
    price: "From Rs. 11,000",
    image: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=80",
  }
];

export const TESTIMONIALS = [
  {
    name: "Sujata Karki",
    role: "Weekend Traveler",
    quote:
      "The Kathmandu to Pokhara booking flow felt fast, the bus was exactly as shown, and tracking updates removed the usual guesswork.",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Rabin Shrestha",
    role: "Frequent Commuter",
    quote:
      "TravelPort Nepal is the first local booking site that feels organized end to end. Search, booking, seat view, and email updates all worked.",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Asha Gurung",
    role: "Family Trip Planner",
    quote:
      "Package planning was much easier than calling multiple operators. The premium layout finally makes the platform feel trustworthy.",
    avatar:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=300&q=80",
  },
];

export const TRUST_BADGES = [
  "eSewa & Cash booking ready",
  "Live bus tracking and travel emails",
  "Verified operators and curated packages",
  "24/7 support for route and itinerary help",
];

export const FAQS = [
  {
    question: "Can I book bus seats and packages from the same account?",
    answer:
      "Yes. The same TravelPort Nepal account supports bus booking, package inquiries, custom plans, tracking, and profile history.",
  },
  {
    question: "Do I get updates after booking?",
    answer:
      "Confirmed bookings can trigger email updates, including tracking links and arrival-related notifications when enabled on the backend.",
  },
  {
    question: "Can I request a custom trip instead of a fixed package?",
    answer:
      "Yes. Use Start Custom Plan to define destination, budget, travel days, and trip style, then continue into the trip planning flow.",
  },
];

export const BUS_SUGGESTIONS = [
  "Kathmandu - Pokhara",
  "Pokhara - Kathmandu",
  "Kathmandu - Chitwan",
  "Lumbini - Kathmandu",
];

export const PACKAGE_CATEGORIES = [
  "All",
  "Pilgrimage",
  "Adventure",
  "Nature",
  "Wildlife",
  "Luxury",
  "Family",
];
