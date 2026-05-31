import { Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { toast } from "react-toastify";

const UserRoute = ({ children }) => {
    const location = useLocation();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkAuth = () => {
            try {
                const token = localStorage.getItem('token');
                const userData = localStorage.getItem('user');
                
                if (!token || !userData) {
                    setLoading(false);
                    return;
                }

                const parsedUser = JSON.parse(userData);
                setUser(parsedUser);
                setLoading(false);
            } catch (error) {
                console.error('Auth check error:', error);
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    useEffect(() => {
        if (!loading && !user) {
            toast.error("Log in to continue");
        }
    }, [loading, user]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    // Admin credentials must not be used to access the customer dashboard redirect to admin dashboard
    if (user && String(user.role || '').toUpperCase() === 'ADMIN') {
        return <Navigate to="/admin/dashboard" replace />;
    }

    return children;
};

export default UserRoute;
