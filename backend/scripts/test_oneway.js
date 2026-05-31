const fetch = require('node-fetch');

async function testOneWaySearch() {
    const baseUrl = 'https://fyp-code-backend.onrender.com/api';

    // Construct date for tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];

    // Params for one-way search (no returnDate)
    // Using widely available route per typical seeding
    const params = new URLSearchParams({
        from: 'Kathmandu',
        to: 'Pokhara',
        date: dateStr,
        sortBy: 'price'
    });

    console.log(`Searching One-Way with params: ${params.toString()}`);

    try {
        const response = await fetch(`${baseUrl}/buses?${params.toString()}`);
        const data = await response.json();

        console.log('Response Success:', data.success);

        if (data.success) {
            if (Array.isArray(data.data)) {
                console.log(`SUCCESS: Received array of ${data.data.length} buses.`);
                data.data.forEach(b => console.log(` - [${b.id}] ${b.busName} (${b.route}) ${b.date}`));
            } else {
                console.log('FAILURE: Expected data to be an array, got:', typeof data.data);
                console.log(JSON.stringify(data.data, null, 2));
            }
        } else {
            console.log('FAILURE: API returned success=false');
            console.log(data);
        }

    } catch (error) {
        console.error('Fetch error:', error);
    }
}

testOneWaySearch();
