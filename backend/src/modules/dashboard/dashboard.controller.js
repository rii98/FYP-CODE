const prisma = require('../../lib/prisma');
const { ok } = require('../../utils/apiResponse');
const parseBookingSeatCount = (seatNumbers) => {
  try {
    const parsed = JSON.parse(seatNumbers || '[]');
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch (_error) {
    return 0;
  }
};

const getDashboard = async (_req, res) => {
  const [counts, recentBookings] = await Promise.all([
    Promise.all([
      prisma.bus.count(),
      prisma.route.count(),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: 'cancelled' } }),
      prisma.user.count(),
      prisma.booking.findMany({
        where: { paymentStatus: 'paid' },
        select: { totalPrice: true }
      })
    ]),
    prisma.booking.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, email: true } },
        schedule: {
          include: {
            bus: { select: { busName: true } },
            route: { select: { from: true, to: true } }
          }
        }
      }
    })
  ]);

  const [buses, routes, bookings, cancelled, users, paidBookings] = counts;
  const revenue = paidBookings.reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);

  return ok(
    res,
    {
      summary: {
        buses: { total: buses, active: buses },
        routes: { total: routes },
        bookings: { total: bookings, cancelled },
        users: { total: users },
        revenue: { paidTotal: revenue }
      },
      recentActivity: {
        bookings: recentBookings
      }
    },
    'Dashboard data loaded'
  );
};

const getLegacyStats = async (_req, res) => {
  const [busCount, routeCount, bookingCount, cancelledCount, userCount, bookingRevenue, recentBookings] = await Promise.all([
    prisma.bus.count(),
    prisma.route.count(),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: 'cancelled' } }),
    prisma.user.count(),
    prisma.booking.findMany({ select: { totalPrice: true, paymentStatus: true } }),
    prisma.booking.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, email: true } },
        schedule: {
          include: {
            bus: { select: { busName: true } },
            route: { select: { from: true, to: true } }
          }
        }
      }
    })
  ]);

  const mappedBookings = recentBookings.map((booking) => ({
    id: booking.id,
    createdAt: booking.createdAt,
    status: String(booking.status || '').toLowerCase(),
    user: {
      name: booking.contactName || booking.user?.name || 'Traveler',
      email: booking.contactEmail || booking.user?.email || '-'
    },
    schedule: {
      bus: { busName: booking.schedule?.bus?.busName || '-' },
      route: {
        from: booking.schedule?.route?.from || '-',
        to: booking.schedule?.route?.to || '-'
      }
    },
    passengerCount: parseBookingSeatCount(booking.seatNumbers)
  }));

  const paidRevenue = bookingRevenue
    .filter((booking) => String(booking.paymentStatus || '').toLowerCase() === 'paid')
    .reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);

  return ok(
    res,
    {
      counts: {
        buses: busCount,
        routes: routeCount,
        bookings: bookingCount,
        cancelled: cancelledCount,
        users: userCount,
        revenue: paidRevenue
      },
      recentBookings: mappedBookings
    },
    'Dashboard stats loaded'
  );
};

module.exports = {
  getDashboard,
  getLegacyStats
};
