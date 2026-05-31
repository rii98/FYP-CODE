# TravelPort Nepal - Full Stack Travel Booking Application

A complete travel booking platform for bus tickets and travel packages in Nepal, built with React frontend and Express.js backend.

## 🚀 Features

- **User Authentication** - Secure registration and login system
- **Bus Search & Booking** - Search buses by route, date, and filter by type
- **Seat Selection** - Interactive seat map with real-time availability
- **Travel Packages** - Browse and view travel packages
- **Routes Management** - View all available routes
- **Contact Form** - Submit inquiries and feedback
- **File Uploads** - Image uploads for packages and buses

## 📁 Project Structure

```
FYP-CODE/
├── travelport/          # Frontend (React)
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
│
└── backend/            # Backend (Express.js + Prisma + MySQL)
    ├── routes/
    ├── middleware/
    ├── prisma/
    │   ├── schema.prisma
    │   └── seed.js
    └── server.js
```

## 🛠️ Tech Stack

### Frontend
- React 18
- React Router DOM
- Tailwind CSS
- Lucide React (Icons)
- Axios (HTTP client)

### Backend
- Node.js & Express.js
- Prisma ORM
- MySQL Database
- JWT Authentication
- Multer (File Uploads)
- bcryptjs (Password Hashing)

## 📋 Prerequisites

- Node.js (v16 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

## 🚀 Quick Start

### 1. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Create .env file (copy from .env.example)
cp .env.example .env

# Update .env with your database credentials
# DATABASE_URL="mysql://username:password@localhost:3306/travelport_db"

# Generate Prisma Client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# Seed database with initial data
npm run prisma:seed

# Start backend server
npm run dev
```

Backend will run on `http://localhost:5001`

### 2. Frontend Setup

```bash
# Navigate to frontend directory
cd travelport

# Install dependencies
npm install

# Start development server
npm start
```

Frontend will run on `http://localhost:3000`

## 📝 Environment Variables

### Backend (.env)
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://username:password@localhost:3306/travelport_db"
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
FRONTEND_URL=http://localhost:3000
```

### Frontend
Create `.env` in `travelport/` directory:
```env
REACT_APP_API_URL=https://fyp-code-backend.onrender.com/api
```

## 🗄️ Database Schema

- **User** - User accounts and authentication
- **Route** - Travel routes (from, to, distance, duration)
- **Bus** - Bus information (name, operator, type, amenities)
- **BusSchedule** - Bus schedules on specific routes
- **Seat** - Seat availability for each schedule
- **Package** - Travel packages
- **Booking** - User bookings
- **Contact** - Contact form submissions

## 🔑 Default Users

After seeding, you can login with:

**Admin:**
- Email: `admin@travelport.com`
- Password: `admin123`

**Test User:**
- Email: `user@travelport.com`
- Password: `user123`

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Routes
- `GET /api/routes` - Get all routes
- `GET /api/routes/:id` - Get single route
- `GET /api/routes/popular/list` - Get popular routes

### Buses
- `GET /api/buses` - Search buses (query params: from, to, date, busType, sortBy)
- `GET /api/buses/:id` - Get single bus schedule

### Packages
- `GET /api/packages` - Get all packages
- `GET /api/packages/:id` - Get single package

### Seats
- `GET /api/seats/:scheduleId` - Get seats for a schedule
- `POST /api/seats/check` - Check seat availability

### Bookings
- `POST /api/bookings` - Create booking (requires auth)
- `GET /api/bookings/my-bookings` - Get user bookings (requires auth)
- `GET /api/bookings/:id` - Get single booking (requires auth)
- `PATCH /api/bookings/:id/cancel` - Cancel booking (requires auth)

### Contact
- `POST /api/contact` - Submit contact form

### Upload
- `POST /api/upload/single` - Upload single image
- `POST /api/upload/multiple` - Upload multiple images

## 🧪 Development

### Backend Commands
```bash
npm run dev          # Start with nodemon
npm run prisma:generate  # Generate Prisma Client
npm run prisma:migrate   # Run migrations
npm run prisma:seed      # Seed database
npm run prisma:studio    # Open Prisma Studio
```

### Frontend Commands
```bash
npm start           # Start development server
npm run build       # Build for production
```

## 📦 File Uploads

Uploaded files are stored in `backend/uploads/`:
- Package images: `uploads/packages/`
- Bus images: `uploads/buses/`
- General uploads: `uploads/general/`

Files are accessible via: `http://localhost:5001/uploads/<folder>/<filename>`

## 🔒 Security Features

- Password hashing with bcryptjs
- JWT token-based authentication
- Input validation with express-validator
- CORS configuration
- File upload validation

## 📚 Documentation

- Backend setup guide: `backend/guide.md`
- API documentation: See `backend/guide.md` for detailed endpoint documentation

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📄 License

This project is part of a Final Year Project (FYP).

## 👥 Authors

- Your Name/Team

## 🙏 Acknowledgments

- Built with React, Express.js, Prisma, and MySQL
- UI components styled with Tailwind CSS
- Icons from Lucide React

