const prisma = require('../src/lib/prisma');

const getAdminUsers = () =>
  prisma.user.findMany({
    where: {
      OR: [
        { role: 'ADMIN' },
        { role: 'admin' }
      ]
    },
    select: { id: true }
  });

const notifyAdmins = async ({ title, message, link = null }) => {
  try {
    const admins = await getAdminUsers();
    if (!admins.length) {
      return;
    }

    await Promise.all(
      admins.map((admin) =>
        prisma.notification.create({
          data: {
            userId: admin.id,
            title,
            message,
            link
          }
        })
      )
    );
  } catch (error) {
    console.error('Admin notification failed:', error.message);
  }
};

module.exports = {
  notifyAdmins
};
