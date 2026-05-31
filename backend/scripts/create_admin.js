const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function createAdmin() {
    const email = process.argv[2];
    const password = process.argv[3];
    const name = process.argv[4] || 'Admin User';

    if (!email || !password) {
        console.log('Usage: node create_admin.js <email> <password> [name]');
        process.exit(1);
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const admin = await prisma.user.upsert({
            where: { email },
            update: {
                role: 'admin',
                password: hashedPassword,
                name
            },
            create: {
                email,
                password: hashedPassword,
                name,
                role: 'admin',
                phone: '0000000000'
            }
        });

        console.log('Admin user created/updated successfully:', admin.email);
    } catch (error) {
        console.error('Error creating admin:', error);
    } finally {
        await prisma.$disconnect();
    }
}

createAdmin();
