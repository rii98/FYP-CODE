const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('🧪 Testing Prisma Query with insensitive mode...');

    const from = 'Kathmandu';
    const to = 'Pokhara';

    try {
        const buses = await prisma.bus.findMany({
            where: {
                schedules: {
                    some: {
                        route: {
                            from: { contains: from },
                            to: { contains: to }
                        }
                    }
                }
            },
            include: {
                schedules: {
                    include: { route: true }
                }
            }
        });
        console.log('✅ Query successful!');
        console.log(`Found ${buses.length} buses.`);

    } catch (error) {
        console.error('❌ Query failed!');
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
