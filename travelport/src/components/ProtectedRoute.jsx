import { Navigate } from "react-router-dom";
import { useState, useEffect } from "react";

const ProtectedRoute = ({ children, requiredRole = 'passenger' }) => {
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
        // Redirect to login based on required role
        const loginPath = requiredRole === 'admin' ? '/admin/login' : '/login';
        return <Navigate to={loginPath} replace />;
    }

    if (requiredRole === 'admin' && user.role !== 'admin') {
        // If user is not admin, redirect to user dashboard
        return <Navigate to="/" replace />;
    }

    if (requiredRole === 'passenger' && user.role === 'admin') {
        // If admin tries to access user routes, redirect to admin dashboard
        return <Navigate to="/admin/dashboard" replace />;
    }

    return children;
};

export default ProtectedRoute;
