const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');

const prisma = new PrismaClient();

// Get all users
router.get('/', authenticateToken, authorizeAdmin, async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                createdAt: true,
                _count: {
                    select: { bookings: true }
                }
            }
        });

        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching users', error: error.message });
    }
});

// Get user details
router.get('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const user = await prisma.user.findUnique({
            where: { id },
            include: {
                bookings: {
                    orderBy: { createdAt: 'desc' },
                    include: {
                        schedule: {
                            include: {
                                route: true,
                                bus: true
                            }
                        }
                    }
                }
            }
        });

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        // Remove password
        const { password, ...userData } = user;
        res.json({ success: true, data: userData });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching user details', error: error.message });
    }
});

module.exports = router;
