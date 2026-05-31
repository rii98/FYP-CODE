# Database Setup Guide

## Issue: Authentication Failed

If you're getting a database authentication error, verify your MongoDB Atlas connection details.

## Step 1: Check MongoDB Atlas Access

Make sure:
- your cluster is running
- the database user `Travel_db_user` exists
- your current IP address is allowed in Atlas Network Access

## Step 2: Verify the Connection String

Edit `backend/.env` and set `DATABASE_URL` to your Atlas URI:

```env
DATABASE_URL="mongodb+srv://Travel_db_user:<db_password>@travel.xcplxsa.mongodb.net/travelport?retryWrites=true&w=majority&appName=Travel"
```

Replace `<db_password>` with the actual password for `Travel_db_user`.

## Step 3: Sync the Prisma Schema

After updating `.env`, run:

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate
```

In this project, `npm run prisma:migrate` now runs `prisma db push`, which is the correct Prisma workflow for MongoDB.

## Step 4: Seed the Database

Once the connection is working:

```bash
npm run prisma:seed
```

## Common Issues

### Issue: Authentication failed
- Verify the Atlas database username and password
- Make sure special characters in the password are URL-encoded if needed

### Issue: IP not allowed
- Add your current IP address in MongoDB Atlas Network Access
- For quick testing, you can temporarily allow `0.0.0.0/0` in Atlas

### Issue: Server selection timeout
- Confirm the cluster is active
- Check local firewall or VPN restrictions

## Quick Test

If Prisma can generate the client and `prisma db push` succeeds, the connection is working.
