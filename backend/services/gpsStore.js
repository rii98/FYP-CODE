const manualGpsBySchedule = new Map();
const historyBySchedule = new Map();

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

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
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

const parseTimeOnDate = (timeLabel, date) => {
  if (!timeLabel || !date) return null;
  const match = String(timeLabel).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toUpperCase();

  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;

  const result = new Date(date);
  result.setHours(hour, minute, 0, 0);
  return result;
};

const getRouteCityCoord = (cityName) => {
  if (!cityName) return null;
  const key = String(cityName).trim().toLowerCase();
  return cityCoordinates[key] || null;
};

const buildStageGpsPoint = (schedule, stage) => {
  const fromCoord = getRouteCityCoord(schedule.route?.from);
  const toCoord = getRouteCityCoord(schedule.route?.to);
  if (!fromCoord || !toCoord) {
    const missing = [
      !fromCoord && schedule.route?.from,
      !toCoord && schedule.route?.to
    ].filter(Boolean).join(', ');
    console.warn(`[gpsStore] No coordinates found for city: "${missing}". Add it to cityCoordinates.`);
    return null;
  }

  const normalizedStage = String(stage || '').trim().toLowerCase();
  if (normalizedStage === 'at_station') {
    return {
      lat: fromCoord.lat,
      lng: fromCoord.lng,
      speedKph: 0,
      heading: 0,
      status: 'scheduled'
    };
  }

  if (normalizedStage === 'left_station') {
    return {
      lat: Number((fromCoord.lat + (toCoord.lat - fromCoord.lat) * 0.15).toFixed(6)),
      lng: Number((fromCoord.lng + (toCoord.lng - fromCoord.lng) * 0.15).toFixed(6)),
      speedKph: 32,
      heading: 0,
      status: 'moving'
    };
  }

  if (normalizedStage === 'arrived') {
    return {
      lat: toCoord.lat,
      lng: toCoord.lng,
      speedKph: 0,
      heading: 0,
      status: 'arrived'
    };
  }

  if (normalizedStage === 'delayed') {
    return {
      lat: Number((fromCoord.lat + (toCoord.lat - fromCoord.lat) * 0.35).toFixed(6)),
      lng: Number((fromCoord.lng + (toCoord.lng - fromCoord.lng) * 0.35).toFixed(6)),
      speedKph: 12,
      heading: 0,
      status: 'delayed'
    };
  }

  if (normalizedStage === 'completed') {
    return {
      lat: toCoord.lat,
      lng: toCoord.lng,
      speedKph: 0,
      heading: 0,
      status: 'arrived'
    };
  }

  return null;
};

const pushHistory = (scheduleId, point) => {
  if (!historyBySchedule.has(scheduleId)) {
    historyBySchedule.set(scheduleId, []);
  }
  const history = historyBySchedule.get(scheduleId);
  history.push(point);
  if (history.length > 80) {
    history.splice(0, history.length - 80);
  }
};

const updateManualGps = (scheduleId, payload) => {
  const point = {
    scheduleId,
    lat: payload.lat,
    lng: payload.lng,
    speedKph: payload.speedKph ?? 0,
    heading: payload.heading ?? 0,
    status: payload.status || 'moving',
    updatedAt: new Date().toISOString(),
    source: 'manual'
  };

  manualGpsBySchedule.set(scheduleId, point);
  pushHistory(scheduleId, point);
  return point;
};

const getSimulatedGps = (schedule) => {
  const fromCoord = getRouteCityCoord(schedule.route?.from);
  const toCoord = getRouteCityCoord(schedule.route?.to);
  if (!fromCoord || !toCoord) return null;

  const now = new Date();
  const scheduleDate = new Date(schedule.date);
  const departureAt = parseTimeOnDate(schedule.departureTime, scheduleDate) || scheduleDate;
  const arrivalAt = parseTimeOnDate(schedule.arrivalTime, scheduleDate) || new Date(departureAt.getTime() + 6 * 60 * 60 * 1000);
  const durationMs = Math.max(30 * 60 * 1000, arrivalAt.getTime() - departureAt.getTime());
  const normalProgress = clamp((now.getTime() - departureAt.getTime()) / durationMs, 0, 1);
  const demoAlwaysMoving =
    String(process.env.GPS_DEMO_ALWAYS_MOVING || '').toLowerCase() === 'true' ||
    process.env.NODE_ENV !== 'production';
  // Dev/demo mode: keep movement visible even before actual departure.
  const demoCycleMins = Math.max(Number(process.env.GPS_DEMO_CYCLE_MINUTES || 30), 5);
  const demoProgress = ((now.getTime() / 1000 / 60) % demoCycleMins) / demoCycleMins;
  const progress = normalProgress <= 0 && demoAlwaysMoving ? demoProgress : normalProgress;

  const lat = fromCoord.lat + (toCoord.lat - fromCoord.lat) * progress;
  const lng = fromCoord.lng + (toCoord.lng - fromCoord.lng) * progress;
  const distanceKm = Number(schedule.route?.distance || 0);
  const speedKph = progress >= 1 || progress <= 0 ? 0 : clamp((distanceKm / (durationMs / (1000 * 60 * 60))) * 0.9, 25, 85);
  const status = normalProgress <= 0 && demoAlwaysMoving ? 'moving' : progress <= 0 ? 'scheduled' : progress >= 1 ? 'arrived' : 'moving';
  const remainingMs =
    normalProgress <= 0 && demoAlwaysMoving
      ? Math.max((1 - demoProgress) * durationMs, 0)
      : Math.max(arrivalAt.getTime() - now.getTime(), 0);
  const etaMinutes = Math.round(remainingMs / 60000);
  const expectedArrivalAt = new Date(now.getTime() + remainingMs).toISOString();

  return {
    scheduleId: schedule.id,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    speedKph: Number(speedKph.toFixed(1)),
    heading: 0,
    status,
    etaMinutes,
    expectedArrivalAt,
    updatedAt: new Date().toISOString(),
    source: 'simulated'
  };
};

const getLiveGps = (schedule) => {
  const manual = manualGpsBySchedule.get(schedule.id);
  if (manual) {
    const toCoord = getRouteCityCoord(schedule.route?.to);
    const now = new Date();
    const scheduleDate = new Date(schedule.date);
    const arrivalAt = parseTimeOnDate(schedule.arrivalTime, scheduleDate);
    let etaMinutes = null;
    let expectedArrivalAt = arrivalAt ? arrivalAt.toISOString() : null;

    if (toCoord && manual.speedKph && manual.speedKph > 3) {
      const remainingKm = haversineKm({ lat: manual.lat, lng: manual.lng }, toCoord);
      etaMinutes = Math.max(Math.round((remainingKm / manual.speedKph) * 60), 0);
      expectedArrivalAt = new Date(now.getTime() + etaMinutes * 60 * 1000).toISOString();
    } else if (arrivalAt) {
      etaMinutes = Math.max(Math.round((arrivalAt.getTime() - now.getTime()) / 60000), 0);
    }

    return {
      ...manual,
      etaMinutes,
      expectedArrivalAt
    };
  }
  return getSimulatedGps(schedule);
};

const getGpsHistory = (scheduleId) => {
  return historyBySchedule.get(scheduleId) || [];
};

module.exports = {
  buildStageGpsPoint,
  updateManualGps,
  getLiveGps,
  getGpsHistory
};
