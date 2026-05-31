const { computeEtaMinutes } = require('./trackingGeo');

// All known bus park / drop-off coordinates by city name
const cityBusParkCoordinates = {
  kathmandu:  { lat: 27.6958, lng: 85.3147 },  // Sajha Bus Park
  bhaktapur:  { lat: 27.6710, lng: 85.4298 },
  lalitpur:   { lat: 27.6644, lng: 85.3188 },
  pokhara:    { lat: 28.2096, lng: 83.9856 },
  chitwan:    { lat: 27.5291, lng: 84.3542 },
  lumbini:    { lat: 27.4751, lng: 83.2760 },
  biratnagar: { lat: 26.4525, lng: 87.2718 },
  janakpur:   { lat: 26.7288, lng: 85.9263 },
  butwal:     { lat: 27.7006, lng: 83.4532 },
  birgunj:    { lat: 27.0124, lng: 84.8773 },
  hetauda:    { lat: 27.4269, lng: 85.0316 },
  dharan:     { lat: 26.8120, lng: 87.2840 },
  nepalgunj:  { lat: 28.0500, lng: 81.6167 },
  dhangadhi:  { lat: 28.6833, lng: 80.5833 },
  bharatpur:  { lat: 27.6833, lng: 84.4333 },
  itahari:    { lat: 26.6630, lng: 87.2795 },
};

const normalize = (value = '') => String(value).trim().toLowerCase();

/**
 * Resolve pickup/drop-off coordinates for a destination city.
 * Used to show ETA to where the bus is heading.
 * @param {string} destinationCity - The route's destination city name (e.g. "Bhaktapur")
 * @returns {{ lat: number, lng: number } | null}
 */
const resolvePickupPoint = (destinationCity) => {
  if (!destinationCity) return null;
  const key = normalize(destinationCity);
  return cityBusParkCoordinates[key] || null;
};

/**
 * Human-readable label for the drop-off/pickup point.
 * @param {string} destinationCity
 * @returns {string}
 */
const getPickupLabel = (destinationCity) => {
  if (!destinationCity) return 'Destination Bus Park';
  const city = String(destinationCity).trim();
  const key = normalize(city);
  // Special case for well-known bus parks
  if (key === 'kathmandu') return 'Sajha Bus Park, Kathmandu';
  if (key === 'pokhara')   return 'Prithvi Bus Park, Pokhara';
  if (key === 'birgunj')   return 'Birgunj Bus Park';
  return `${city} Bus Park`;
};

const getEtaFromOsrm = async ({ origin, destination }) => {
  if (!origin || !destination) return null;
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=false`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    const durationSeconds = data?.routes?.[0]?.duration;
    if (!durationSeconds || Number.isNaN(durationSeconds)) return null;
    return Math.max(Math.round(durationSeconds / 60), 0);
  } catch {
    return null;
  }
};

const getEtaToPickupMinutes = async ({ current, pickupPoint, fallbackArrivalAt, speedKph }) => {
  const osrmEta = await getEtaFromOsrm({ origin: current, destination: pickupPoint });
  if (osrmEta !== null) return osrmEta;
  return computeEtaMinutes({
    destination: pickupPoint,
    current,
    speedKph,
    fallbackArrivalAt
  });
};

module.exports = {
  resolvePickupPoint,
  getPickupLabel,
  getEtaToPickupMinutes
};
