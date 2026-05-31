const prisma = require('../../lib/prisma');

const getSummaryStats = async () => {
  const [
    totalBuses,
    activeBuses,
    totalRoutes,
    totalTrips,
    activeTrips,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    seatsAgg,
    paidRevenueAgg
  ] = await Promise.all([
    prisma.bus.count(),
    prisma.bus.count({ where: { status: 'ACTIVE' } }),
    prisma.route.count(),
    prisma.trip.count(),
    prisma.trip.count({
      where: {
        status: { in: ['SCHEDULED', 'BOARDING', 'IN_PROGRESS'] }
      }
    }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: 'CONFIRMED' } }),
    prisma.booking.count({ where: { status: 'CANCELLED' } }),
    prisma.trip.aggregate({
      _sum: {
        totalSeats: true,
        availableSeats: true
      }
    }),
    prisma.payment.aggregate({
      _sum: { amount: true },
      where: { status: 'PAID' }
    })
  ]);

  return {
    buses: {
      total: totalBuses,
      active: activeBuses
    },
    routes: {
      total: totalRoutes
    },
    trips: {
      total: totalTrips,
      active: activeTrips
    },
    bookings: {
      total: totalBookings,
      confirmed: confirmedBookings,
      cancelled: cancelledBookings
    },
    seats: {
      total: seatsAgg._sum.totalSeats || 0,
      available: seatsAgg._sum.availableSeats || 0
    },
    revenue: {
      paidTotal: paidRevenueAgg._sum.amount || 0
    }
  };
};

const getRecentActivity = async () => {
  const [recentBookings, recentTrips] = await Promise.all([
    prisma.booking.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        trip: {
          select: {
            id: true,
            travelDate: true,
            departureAt: true,
            route: { select: { source: true, destination: true } },
            bus: { select: { busNumber: true, busName: true } }
          }
        }
      }
    }),
    prisma.trip.findMany({
      take: 5,
      orderBy: { updatedAt: 'desc' },
      include: {
        bus: { select: { busNumber: true, busName: true } },
        route: { select: { source: true, destination: true } }
      }
    })
  ]);

  return {
    bookings: recentBookings,
    trips: recentTrips
  };
};

module.exports = {
  getSummaryStats,
  getRecentActivity
};
