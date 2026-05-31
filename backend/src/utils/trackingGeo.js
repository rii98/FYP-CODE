const cityCoordinates = {
  // Core cities
  kathmandu:  { lat: 27.7172, lng: 85.3240 },
  pokhara:    { lat: 28.2096, lng: 83.9856 },
  chitwan:    { lat: 27.5291, lng: 84.3542 },
  lumbini:    { lat: 27.4751, lng: 83.2760 },
  biratnagar: { lat: 26.4525, lng: 87.2718 },
  janakpur:   { lat: 26.7288, lng: 85.9263 },

  // Previously missing — add all of these
  bhaktapur:  { lat: 27.6710, lng: 85.4298 },
  lalitpur:   { lat: 27.6644, lng: 85.3188 },
  butwal:     { lat: 27.7006, lng: 83.4532 },
  birgunj:    { lat: 27.0124, lng: 84.8773 },
  hetauda:    { lat: 27.4269, lng: 85.0316 },
  dharan:     { lat: 26.8120, lng: 87.2840 },
  nepalgunj:  { lat: 28.0500, lng: 81.6167 },
  dhangadhi:  { lat: 28.6833, lng: 80.5833 },
  bharatpur:  { lat: 27.6833, lng: 84.4333 },
  itahari:    { lat: 26.6630, lng: 87.2795 },
  damak:      { lat: 26.6524, lng: 87.6980 },
  ilam:       { lat: 26.9120, lng: 87.9240 },
  baglung:    { lat: 28.2667, lng: 83.5833 },
  gorkha:     { lat: 28.0000, lng: 84.6333 },
  palpa:      { lat: 27.8667, lng: 83.5500 },
};

const toRad = (deg) => (deg * Math.PI) / 180;

const haversineKm = (a, b) => {
  const earthKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const y = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return earthKm * y;
};

const routeCoordinates = (source, destination) => {
  const from = cityCoordinates[String(source || '').trim().toLowerCase()];
  const to = cityCoordinates[String(destination || '').trim().toLowerCase()];
  return { from: from || null, to: to || null };
};

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const computeProgress = ({ source, destination, current, routeDistanceKm }) => {
  if (!source || !destination || !current) {
    return null;
  }

  const total = routeDistanceKm || haversineKm(source, destination);
  const covered = haversineKm(source, current);
  if (!total || total <= 0) {
    return null;
  }

  return clamp((covered / total) * 100, 0, 100);
};

const computeEtaMinutes = ({ destination, current, speedKph, fallbackArrivalAt }) => {
  if (destination && current && speedKph && speedKph > 3) {
    const remainingKm = haversineKm(current, destination);
    return Math.max(Math.round((remainingKm / speedKph) * 60), 0);
  }

  if (fallbackArrivalAt) {
    const mins = Math.round((new Date(fallbackArrivalAt).getTime() - Date.now()) / 60000);
    return Math.max(mins, 0);
  }

  return null;
};

module.exports = {
  routeCoordinates,
  computeProgress,
  computeEtaMinutes
};

