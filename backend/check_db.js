const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const schedules = await prisma.busSchedule.findMany();
  console.log('Total schedules:', schedules.length);
  if (schedules.length > 0) {
    console.log('Min date:', new Date(Math.min(...schedules.map(s => s.date.getTime()))));
    console.log('Max date:', new Date(Math.max(...schedules.map(s => s.date.getTime()))));
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
