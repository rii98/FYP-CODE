const startOfToday = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
};

const countUpcoming = async (prisma, days = 7) => {
  const start = startOfToday();
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return prisma.busSchedule.count({
    where: {
      date: {
        gte: start,
        lt: end
      }
    }
  });
};

/**
 * If every schedule is in the past or too far in the future, shift all schedule dates 
 * so the earliest departure lands on today (preserves spacing between trips).
 */
const syncScheduleDatesIfStale = async (prisma) => {
  const today = startOfToday();
  const upcoming = await countUpcoming(prisma, 7);
  
  // If we have schedules in the next 7 days, no need to shift
  if (upcoming > 0) {
    return { shifted: false, upcoming };
  }

  const minAgg = await prisma.busSchedule.aggregate({ _min: { date: true } });
  const minDate = minAgg._min?.date;
  if (!minDate) {
    return { shifted: false, upcoming: 0 };
  }

  // Calculate shift needed to bring earliest schedule to today
  const shiftMs = today.getTime() - minDate.getTime();
  
  // Only shift if schedules are in the past OR more than 7 days in the future
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (shiftMs > -sevenDaysMs && shiftMs <= 0) {
    // Schedules are within the next 7 days, no need to shift
    return { shifted: false, upcoming: 0 };
  }

  const schedules = await prisma.busSchedule.findMany({ select: { id: true, date: true } });
  for (const schedule of schedules) {
    await prisma.busSchedule.update({
      where: { id: schedule.id },
      data: { date: new Date(schedule.date.getTime() + shiftMs) }
    });
  }

  const after = await countUpcoming(prisma, 7);
  return { shifted: true, count: schedules.length, upcoming: after };
};

module.exports = { syncScheduleDatesIfStale, countUpcoming };
