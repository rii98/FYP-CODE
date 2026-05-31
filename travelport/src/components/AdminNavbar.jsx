import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { authAPI } from "../utils/api";
import { toast } from 'react-toastify';

export default function AdminNavbar() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLogout = () => {
    authAPI.logout();
    setUser(null);
    toast.success("Logged out successfully");
    navigate("/admin/login");
  };

  return (
    <nav className="w-full bg-slate-900 shadow-md border-b border-slate-800">
      <div className="container mx-auto flex items-center justify-between py-3 px-4">

        {/* LOGO + BRAND */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">T</span>
          </div>
          <div className="leading-tight">
            <h1 className="text-xl font-bold text-white">
              TravelPort Admin
            </h1>
            <p className="text-xs text-slate-400 -mt-1">
              Management Panel
            </p>
          </div>
        </div>

        {/* ADMIN NAV LINKS */}
        <div className="flex items-center gap-6 font-medium text-slate-300">
          <Link 
            className="hover:text-blue-400 transition-colors" 
            to="/admin/dashboard"
          >
            Dashboard
          </Link>
          <Link 
            className="hover:text-blue-400 transition-colors" 
            to="/admin/buses"
          >
            Buses
          </Link>
          <Link 
            className="hover:text-blue-400 transition-colors" 
            to="/admin/routes"
          >
            Routes
          </Link>
          <Link 
            className="hover:text-blue-400 transition-colors" 
            to="/admin/bookings"
          >
            Bookings
          </Link>
          <Link 
            className="hover:text-blue-400 transition-colors" 
            to="/admin/users"
          >
            Users
          </Link>
          {user && (
            <>
              <div className="flex items-center gap-2 text-slate-300">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-blue-100 font-bold">
                  A
                </div>
                <span>{user.name}</span>
              </div>
              <button
                onClick={handleLogout}
                className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-4 py-2 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
              >
                Logout
              </button>
            </>
          )}
        </div>

      </div>
    </nav>
  );
}
