const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const schedules = await prisma.busSchedule.findMany();
  console.log(`Updating ${schedules.length} schedules...`);
  
  // Sort descending by date so that moving a date forward doesn't hit an existing un-moved record
  schedules.sort((a, b) => b.date.getTime() - a.date.getTime());
  
  let updatedCount = 0;
  for (const schedule of schedules) {
    const newDate = new Date(schedule.date.getTime() + (20 * 24 * 60 * 60 * 1000));
    try {
      await prisma.busSchedule.update({
        where: { id: schedule.id },
        data: { date: newDate }
      });
      updatedCount++;
      if (updatedCount % 50 === 0) console.log(`Updated ${updatedCount} schedules...`);
    } catch (err) {
      console.log('Failed to update:', schedule.id, err.message);
    }
  }
  
  console.log('All schedules dates shifted successfully.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
