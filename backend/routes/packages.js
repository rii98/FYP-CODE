const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');

const prisma = new PrismaClient();
const parseJsonArray = (value) => {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return [];
    }
  }
  return [];
};

const parseJsonObject = (value) => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value;
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return {};
    }
  }
  return {};
};

// Get all packages

// Get all packages
router.get('/', async (req, res) => {
  try {
    const packages = await prisma.package.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' }
    });

    // Parse JSON fields
    const formattedPackages = packages.map(pkg => ({
      ...pkg,
      includes: parseJsonArray(pkg.includes),
      highlights: parseJsonArray(pkg.highlights),
      itinerary: parseJsonArray(pkg.itinerary),
      hotels: parseJsonArray(pkg.hotels),
      transportDetails: parseJsonObject(pkg.transportDetails)
    }));

    res.json({
      success: true,
      data: formattedPackages
    });
  } catch (error) {
    console.error('Get packages error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching packages',
      error: error.message
    });
  }
});

router.get('/admin/all', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const packages = await prisma.package.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const formattedPackages = packages.map(pkg => ({
      ...pkg,
      includes: parseJsonArray(pkg.includes),
      highlights: parseJsonArray(pkg.highlights),
      itinerary: parseJsonArray(pkg.itinerary),
      hotels: parseJsonArray(pkg.hotels),
      transportDetails: parseJsonObject(pkg.transportDetails)
    }));

    res.json({
      success: true,
      data: formattedPackages
    });
  } catch (error) {
    console.error('Get admin packages error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching packages',
      error: error.message
    });
  }
});

// Get single package
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const pkg = await prisma.package.findFirst({
      where: { id, isPublished: true }
    });

    if (!pkg) {
      return res.status(404).json({
        success: false,
        message: 'Package not found'
      });
    }

    const formattedPackage = {
      ...pkg,
      includes: parseJsonArray(pkg.includes),
      highlights: parseJsonArray(pkg.highlights),
      itinerary: parseJsonArray(pkg.itinerary),
      hotels: parseJsonArray(pkg.hotels),
      transportDetails: parseJsonObject(pkg.transportDetails)
    };

    res.json({
      success: true,
      data: formattedPackage
    });
  } catch (error) {
    console.error('Get package error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching package',
      error: error.message
    });
  }
});

// --- Admin Endpoints ---

// Create Package
router.post('/', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { 
      title, description, location, duration, price, originalPrice, rating, reviews, image, 
      includes, highlights, itinerary, hotels, transportDetails, packageType, isPublished,
      allowHotelUpgrade, allowActivitySelection, allowTransportChange,
      activitiesCost, transportCost, hotelCost, extraCharges, advanceAmount
    } = req.body;

    const pkg = await prisma.package.create({
      data: {
        title,
        description,
        location,
        duration,
        price: parseFloat(price),
        originalPrice: originalPrice ? parseFloat(originalPrice) : null,
        rating: parseFloat(rating) || 0,
        reviews: parseInt(reviews) || 0,
        image: image || null,
        includes: typeof includes === 'string' ? includes : JSON.stringify(includes || []),
        highlights: typeof highlights === 'string' ? highlights : JSON.stringify(highlights || []),
        itinerary: typeof itinerary === 'string' ? itinerary : JSON.stringify(itinerary || []),
        hotels: typeof hotels === 'string' ? hotels : JSON.stringify(hotels || []),
        transportDetails: typeof transportDetails === 'string' ? transportDetails : JSON.stringify(transportDetails || {}),
        packageType: packageType || 'PREDEFINED',
        isPublished: isPublished || false,
        allowHotelUpgrade: Boolean(allowHotelUpgrade),
        allowActivitySelection: Boolean(allowActivitySelection),
        allowTransportChange: Boolean(allowTransportChange),
        activitiesCost: parseFloat(activitiesCost || 0),
        transportCost: parseFloat(transportCost || 0),
        hotelCost: parseFloat(hotelCost || 0),
        extraCharges: parseFloat(extraCharges || 0),
        advanceAmount: parseFloat(advanceAmount || 0)
      }
    });

    res.status(201).json({ success: true, message: 'Package created successfully', data: pkg });
  } catch (error) {
    console.error('Create package error:', error);
    res.status(500).json({ success: false, message: 'Error creating package', error: error.message });
  }
});

// Update Package
router.put('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      title, description, location, duration, price, originalPrice, rating, reviews, image, 
      includes, highlights, itinerary, hotels, transportDetails, packageType, isPublished,
      allowHotelUpgrade, allowActivitySelection, allowTransportChange,
      activitiesCost, transportCost, hotelCost, extraCharges, advanceAmount 
    } = req.body;

    const updateData = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (location !== undefined) updateData.location = location;
    if (duration !== undefined) updateData.duration = duration;
    if (price !== undefined) updateData.price = parseFloat(price);
    if (originalPrice !== undefined) updateData.originalPrice = originalPrice ? parseFloat(originalPrice) : null;
    if (rating !== undefined) updateData.rating = parseFloat(rating);
    if (reviews !== undefined) updateData.reviews = parseInt(reviews);
    if (image !== undefined) updateData.image = image;
    
    if (includes !== undefined) updateData.includes = typeof includes === 'string' ? includes : JSON.stringify(includes);
    if (highlights !== undefined) updateData.highlights = typeof highlights === 'string' ? highlights : JSON.stringify(highlights);
    if (itinerary !== undefined) updateData.itinerary = typeof itinerary === 'string' ? itinerary : JSON.stringify(itinerary);
    if (hotels !== undefined) updateData.hotels = typeof hotels === 'string' ? hotels : JSON.stringify(hotels);
    if (transportDetails !== undefined) updateData.transportDetails = typeof transportDetails === 'string' ? transportDetails : JSON.stringify(transportDetails);
    
    if (packageType !== undefined) updateData.packageType = packageType;
    if (isPublished !== undefined) updateData.isPublished = isPublished;
    if (allowHotelUpgrade !== undefined) updateData.allowHotelUpgrade = Boolean(allowHotelUpgrade);
    if (allowActivitySelection !== undefined) updateData.allowActivitySelection = Boolean(allowActivitySelection);
    if (allowTransportChange !== undefined) updateData.allowTransportChange = Boolean(allowTransportChange);
    
    if (activitiesCost !== undefined) updateData.activitiesCost = parseFloat(activitiesCost);
    if (transportCost !== undefined) updateData.transportCost = parseFloat(transportCost);
    if (hotelCost !== undefined) updateData.hotelCost = parseFloat(hotelCost);
    if (extraCharges !== undefined) updateData.extraCharges = parseFloat(extraCharges);
    if (advanceAmount !== undefined) updateData.advanceAmount = parseFloat(advanceAmount);

    const pkg = await prisma.package.update({
      where: { id },
      data: updateData
    });

    res.json({ success: true, message: 'Package updated successfully', data: pkg });
  } catch (error) {
    console.error('Update package error:', error);
    res.status(500).json({ success: false, message: 'Error updating package', error: error.message });
  }
});

// Delete Package
router.delete('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.package.delete({ where: { id } });
    res.json({ success: true, message: 'Package deleted successfully' });
  } catch (error) {
    console.error('Delete package error:', error);
    res.status(500).json({ success: false, message: 'Error deleting package', error: error.message });
  }
});

module.exports = router;

