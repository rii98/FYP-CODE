# TravelPort Backend Setup Guide

This guide will help you set up and run the TravelPort backend API.

## Prerequisites

- Node.js (v16 or higher)
- MongoDB Atlas
- npm or yarn

## Installation Steps

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Database Setup

1. Create a `.env` file in the `backend` directory.

2. Set your MongoDB Atlas connection string:
   ```env
   DATABASE_URL="mongodb+srv://Travel_db_user:<db_password>@travel.xcplxsa.mongodb.net/travelport?retryWrites=true&w=majority&appName=Travel"
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   PORT=5000
   FRONTEND_URL=http://localhost:3000
   ```

3. Replace `<db_password>` with the real password for `Travel_db_user`.

4. Make sure your IP address is allowed in MongoDB Atlas Network Access.

### 3. Prisma Setup

1. Generate Prisma Client:
   ```bash
   npm run prisma:generate
   ```

2. Push the Prisma schema to MongoDB:
   ```bash
   npm run prisma:migrate
   ```

3. Seed the database with initial data:
   ```bash
   npm run prisma:seed
   ```

### 4. Create Uploads Directory

The uploads directory will be created automatically, but you can create it manually:

```bash
mkdir -p uploads/packages uploads/buses uploads/general
```

### 5. Start the Server

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The server will start on `http://localhost:5001` unless overridden in `.env`.

## Development Tools

- Prisma Studio:
  ```bash
  npm run prisma:studio
  ```

- Prisma schema sync for MongoDB:
  ```bash
  npm run prisma:migrate
  ```

## Troubleshooting

### Database Connection Issues
- Verify the Atlas username and password
- Ensure your IP is whitelisted in MongoDB Atlas
- Confirm the cluster is active

### Prisma Issues
- Run `npm run prisma:generate` after schema changes
- Use `npm run prisma:migrate` to push schema changes to MongoDB

## Production Deployment

1. Set `NODE_ENV=production` in `.env`.
2. Use a strong `JWT_SECRET`.
3. Configure proper CORS settings.
4. Keep database credentials and secrets in environment variables only.
5. Use proper file storage for uploads.
6. Enable HTTPS.
