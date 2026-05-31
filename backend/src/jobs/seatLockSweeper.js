const prisma = require('../lib/prisma');

let timer = null;

// Releases temporary seat holds whose lock has expired, so abandoned selections
// (user closed the tab / never paid) return to the pool automatically. The lock
// checks already treat expired locks as free, but this keeps the stored seat
// state clean so the live seat map shows them as available promptly.
const sweepExpiredLocks = async () => {
  const result = await prisma.seat.updateMany({
    where: {
      status: 'locked',
      isBooked: false,
      lockExpiresAt: { lt: new Date() }
    },
    data: { status: 'available', lockedBy: null, lockExpiresAt: null }
  });

  if (result.count > 0) {
    // eslint-disable-next-line no-console
    console.log(`🔓 Released ${result.count} expired seat hold(s).`);
  }
};

const startSeatLockSweeper = () => {
  if (timer) {
    return;
  }
  timer = setInterval(() => {
    sweepExpiredLocks().catch((error) => {
      // eslint-disable-next-line no-console
      console.error('Seat lock sweeper run failed:', error.message);
    });
  }, 60 * 1000);
};

module.exports = { startSeatLockSweeper, sweepExpiredLocks };
