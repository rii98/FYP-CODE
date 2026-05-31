export const NEPAL_LOCATION_OPTIONS = [
  'Kathmandu, Bagmati',
  'Tribhuvan International Airport, Kathmandu',
  'Thamel, Kathmandu',
  'New Bus Park, Kathmandu',
  'Patan Durbar Square, Lalitpur',
  'Bhaktapur Durbar Square, Bhaktapur',
  'Pokhara Lakeside, Kaski',
  'Pokhara Airport, Kaski',
  'Sarangkot, Pokhara',
  'Tourist Bus Park, Pokhara',
  'Chitwan National Park, Chitwan',
  'Sauraha, Chitwan',
  'Bharatpur Airport, Chitwan',
  'Lumbini Garden, Rupandehi',
  'Bhairahawa Airport, Rupandehi',
  'Butwal, Rupandehi',
  'Bandipur, Tanahun',
  'Ilam Bazaar, Ilam',
  'Birtamod, Jhapa',
  'Dharan, Sunsari',
  'Itahari, Sunsari',
  'Janakpur Airport, Dhanusha',
  'Janakpur Dham, Dhanusha',
  'Biratnagar Airport, Morang',
  'Biratnagar, Morang',
  'Nepalgunj Airport, Banke',
  'Nepalgunj, Banke',
  'Dhangadhi Airport, Kailali',
  'Dhangadhi, Kailali',
  'Hetauda, Makwanpur',
  'Gorkha Bazaar, Gorkha',
  'Besisahar, Lamjung',
  'Nagarkot, Bhaktapur',
  'Dhulikhel, Kavrepalanchok',
  'Mustang, Gandaki',
  'Jomsom Airport, Mustang'
];

export const filterNepalLocations = (query) => {
  const normalized = String(query || '').trim().toLowerCase();
  if (!normalized) {
    return NEPAL_LOCATION_OPTIONS.slice(0, 8);
  }

  return NEPAL_LOCATION_OPTIONS.filter((place) => place.toLowerCase().includes(normalized)).slice(0, 8);
};
