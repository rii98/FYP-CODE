const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient(); // Just to keep process alive if needed, but we will use fetch

async function testSearch() {
    const baseUrl = 'https://fyp-code-backend.onrender.com/api';

    // 1. Login to get token (if needed, but search is public usually?)
    // Checking routes/buses.js... it doesn't utilize authenticateToken middleware globally, only inside?
    // routes/buses.js: router.get('/', ...) - No authenticateToken middleware used in the route definition I saw earlier.

    // Let's try to search
    const params = new URLSearchParams({
        from: 'Kathmandu',
        to: 'Pokhara',
        date: new Date(new Date().getTime() + 86400000).toISOString().split('T')[0], // Tomorrow
        returnDate: new Date(new Date().getTime() + 172800000).toISOString().split('T')[0], // Day after tomorrow
        tripType: 'round-trip' // effectively just implied by returnDate
    });

    console.log(`Searching with params: ${params.toString()}`);

    try {
        const response = await fetch(`${baseUrl}/buses?${params.toString()}`);
        const data = await response.json();

        console.log('Response Success:', data.success);
        if (data.data) {
            if (data.data.outbound) {
                console.log(`Outbound Buses Found: ${data.data.outbound.length}`);
                data.data.outbound.forEach(b => console.log(` - ${b.busName} (${b.route})`));
            } else {
                console.log('No outbound field in data');
            }

            if (data.data.return) {
                console.log(`Return Buses Found: ${data.data.return.length}`);
                data.data.return.forEach(b => console.log(` - ${b.busName} (${b.route})`));
            } else {
                console.log('No return field in data');
            }

            if (Array.isArray(data.data)) {
                console.log(`Data is an array of length ${data.data.length} (One-way format?)`);
            }
        } else {
            console.log('No data in response');
        }

    } catch (error) {
        console.error('Fetch error:', error);
    }
}

testSearch();
