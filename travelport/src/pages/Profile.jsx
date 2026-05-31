import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { User, Mail, Phone, Lock, Calendar, Bus, MapPin, Loader2, LocateFixed, History, Bell, Ticket } from 'lucide-react';
import { toast } from 'react-toastify';
import { validatePassword } from '../utils/validation';
import { packageBookingAPI } from '../utils/api';
import { generateAndPrintTicket } from '../utils/ticket';
import ReviewModal from '../components/ReviewModal';

const Profile = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const [user, setUser] = useState(null);
    const [bookings, setBookings] = useState([]);
    const [packageTrips, setPackageTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(location.state?.tab || searchParams.get('tab') || 'profile');
    const [bookingSection, setBookingSection] = useState(searchParams.get('section') || 'active');
    const [passwords, setPasswords] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [reviewType, setReviewType] = useState('bus');
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [reviewSubmitLoading, setReviewSubmitLoading] = useState(false);

    const handleOpenReviewModal = (type, booking) => {
        setReviewType(type);
        setSelectedBooking(booking);
        setIsReviewModalOpen(true);
    };

    const handleReviewSubmit = async ({ rating, reviewText }) => {
        if (!selectedBooking) return;
        setReviewSubmitLoading(true);
        try {
            const token = localStorage.getItem('token');
            const endpoint = reviewType === 'bus' 
                ? 'https://fyp-code-backend.onrender.com/api/reviews/bus'
                : 'https://fyp-code-backend.onrender.com/api/reviews/package';

            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    bookingId: selectedBooking.id,
                    rating,
                    reviewText
                })
            });

            const data = await res.json();
            if (data.success) {
                toast.success(data.message || 'Review submitted successfully!');
                setIsReviewModalOpen(false);
                fetchProfileData();
            } else {
                toast.error(data.message || 'Failed to submit review');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error submitting review');
        } finally {
            setReviewSubmitLoading(false);
        }
    };

    const highlightedBookingId = searchParams.get('bookingId');
    const highlightedBookingType = searchParams.get('type');
    const notificationDetail = location.state?.notification || null;

    const getPackageTypeLabel = (trip) => (
        trip.bookingType === 'custom-package' ? 'Custom Package' : 'Fixed Package'
    );

    useEffect(() => {
        fetchProfileData();
    }, []);

    useEffect(() => {
        setActiveTab(location.state?.tab || searchParams.get('tab') || 'profile');
        setBookingSection(searchParams.get('section') || 'active');
    }, [location.state, searchParams]);

    useEffect(() => {
        if (loading || activeTab !== 'bookings' || !highlightedBookingId) {
            return;
        }

        const target = highlightedBookingType
            ? document.getElementById(`booking-card-${highlightedBookingType}-${highlightedBookingId}`)
            : document.getElementById(`booking-card-bus-${highlightedBookingId}`) || document.getElementById(`booking-card-package-${highlightedBookingId}`);
        if (target) {
            setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
        }
    }, [loading, activeTab, highlightedBookingId, highlightedBookingType, bookings, packageTrips]);

    const isHistoryStatus = (status) => ['cancelled', 'completed', 'rejected'].includes(String(status || '').toLowerCase());

    const activePackageTrips = useMemo(() => packageTrips.filter((trip) => !isHistoryStatus(trip.status)), [packageTrips]);
    const historyPackageTrips = useMemo(() => packageTrips.filter((trip) => isHistoryStatus(trip.status)), [packageTrips]);
    const activeBusBookings = useMemo(() => bookings.filter((booking) => !isHistoryStatus(booking.status)), [bookings]);
    const historyBusBookings = useMemo(() => bookings.filter((booking) => isHistoryStatus(booking.status)), [bookings]);

    const visiblePackageTrips = bookingSection === 'history' ? historyPackageTrips : activePackageTrips;
    const visibleBusBookings = bookingSection === 'history' ? historyBusBookings : activeBusBookings;

    const isHighlighted = (type, item) => {
        if (!highlightedBookingId) return false;
        if (highlightedBookingType && highlightedBookingType !== type) return false;
        const candidates = type === 'package' ? [item.id, item.bookingId] : [item.id];
        return candidates.map(String).includes(String(highlightedBookingId));
    };

    const getStoredUser = () => {
        try {
            return JSON.parse(localStorage.getItem('user') || 'null');
        } catch (error) {
            return null;
        }
    };

    const getInitials = (name) => {
        return String(name || 'U')
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('') || 'U';
    };

    const fetchProfileData = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                navigate('/login');
                return;
            }

            const headers = {
                Authorization: `Bearer ${token}`
            };

            const userRes = await fetch('https://fyp-code-backend.onrender.com/api/auth/me', { headers });
            const userData = await userRes.json();

            if (userData.success) {
                const storedUser = getStoredUser();
                const mergedUser = {
                    ...userData.data,
                    avatarUrl: userData.data.avatarUrl || storedUser?.avatarUrl || null
                };
                setUser(mergedUser);
                localStorage.setItem('user', JSON.stringify(mergedUser));
            } else {
                toast.error('Failed to load profile');
            }

            const bookingRes = await fetch('https://fyp-code-backend.onrender.com/api/bookings/my-bookings', { headers });
            const bookingData = await bookingRes.json();
            if (bookingData.success) {
                setBookings(bookingData.data || []);
            }

            const packageTripsData = await packageBookingAPI.getMyTrips();
            if (packageTripsData.success) {
                setPackageTrips(packageTripsData.data || []);
            }

            setLoading(false);
        } catch (error) {
            console.error(error);
            toast.error('Error fetching data');
            setLoading(false);
        }
    };

    const handleCancelBooking = async (bookingId) => {
        if (!window.confirm('Are you sure you want to cancel this booking? This action cannot be undone.')) {
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/bookings/${bookingId}/cancel`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await res.json();
            if (data.success) {
                toast.success('Booking cancelled successfully');
                fetchProfileData();
            } else {
                toast.error(data.message || 'Failed to cancel booking');
            }
        } catch (error) {
            console.error('Cancellation error:', error);
            toast.error('An error occurred while cancelling');
        }
    };

    const handleCancelPackage = async (tripId) => {
        if (!window.confirm('Are you sure you want to cancel this package trip? This action cannot be undone.')) {
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/contact/package-booking/${tripId}/cancel`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await res.json();
            if (data.success) {
                toast.success('Package trip booking cancelled successfully');
                fetchProfileData();
            } else {
                toast.error(data.message || 'Failed to cancel package trip');
            }
        } catch (error) {
            console.error('Package cancellation error:', error);
            toast.error('An error occurred while cancelling');
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (passwords.newPassword !== passwords.confirmPassword) {
            toast.error("New passwords don't match");
            return;
        }

        const { isValid, message } = validatePassword(passwords.newPassword);
        if (!isValid) {
            toast.error(message);
            return;
        }

        try {
            const res = await fetch('https://fyp-code-backend.onrender.com/api/auth/change-password', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    currentPassword: passwords.currentPassword,
                    newPassword: passwords.newPassword
                })
            });

            const data = await res.json();
            if (data.success) {
                toast.success(data.message);
                setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
            } else {
                toast.error(data.message);
            }
        } catch (error) {
            toast.error('Failed to update password');
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-screen">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
            <div className={activeTab === 'bookings' ? 'max-w-7xl mx-auto' : 'max-w-4xl mx-auto'}>
                <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                    <div className="bg-blue-600 px-6 py-8">
                        <div className="flex items-center space-x-4">
                            {user?.avatarUrl ? (
                                <img
                                    src={user.avatarUrl}
                                    alt={user.name}
                                    className="w-16 h-16 rounded-full object-cover border-4 border-white/30 bg-white"
                                />
                            ) : (
                                <div className="bg-white w-16 h-16 rounded-full flex items-center justify-center text-blue-600 text-xl font-bold">
                                    {getInitials(user?.name)}
                                </div>
                            )}
                            <div className="text-white">
                                <h1 className="text-2xl font-bold">{user?.name}</h1>
                                <p className="opacity-90">{user?.email}</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex border-b">
                        <button
                            onClick={() => setActiveTab('profile')}
                            className={`flex-1 py-4 text-center font-medium ${activeTab === 'profile' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-blue-500'}`}
                        >
                            Profile Details
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('bookings');
                                setBookingSection('active');
                            }}
                            className={`flex-1 py-4 text-center font-medium ${activeTab === 'bookings' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-blue-500'}`}
                        >
                            My Bookings
                        </button>
                        <button
                            onClick={() => setActiveTab('security')}
                            className={`flex-1 py-4 text-center font-medium ${activeTab === 'security' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-blue-500'}`}
                        >
                            Security
                        </button>
                    </div>

                    <div className="p-6">
                        {activeTab === 'profile' && (
                            <div className="space-y-6">
                                <h2 className="text-xl font-semibold mb-4">Personal Information</h2>
                                {user?.avatarUrl && (
                                    <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
                                        <img
                                            src={user.avatarUrl}
                                            alt={user.name}
                                            className="w-20 h-20 rounded-full object-cover"
                                        />
                                        <div>
                                            <p className="text-sm text-gray-500">Google Profile Photo</p>
                                            <p className="font-semibold text-gray-900">Connected from your Gmail account</p>
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                                        <User className="text-gray-400" />
                                        <div>
                                            <p className="text-sm text-gray-500">Full Name</p>
                                            <p className="font-medium">{user?.name}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                                        <Mail className="text-gray-400" />
                                        <div>
                                            <p className="text-sm text-gray-500">Email Address</p>
                                            <p className="font-medium">{user?.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                                        <Phone className="text-gray-400" />
                                        <div>
                                            <p className="text-sm text-gray-500">Phone Number</p>
                                            <p className="font-medium">{user?.phone || 'Not details'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                                        <Calendar className="text-gray-400" />
                                        <div>
                                            <p className="text-sm text-gray-500">Member Since</p>
                                            <p className="font-medium">{new Date(user?.createdAt).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'bookings' && (
                            <div className="space-y-6">
                                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                    <div>
                                        <h2 className="text-xl font-semibold">My Bookings</h2>
                                        <p className="mt-1 text-sm text-gray-500">Review active bookings, completed trips, and cancellations in one place.</p>
                                    </div>
                                    <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1">
                                        <button
                                            type="button"
                                            onClick={() => setBookingSection('active')}
                                            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${bookingSection === 'active' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:text-blue-700'}`}
                                        >
                                            Active ({activePackageTrips.length + activeBusBookings.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setBookingSection('history')}
                                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${bookingSection === 'history' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:text-blue-700'}`}
                                        >
                                            <History className="h-4 w-4" />
                                            History ({historyPackageTrips.length + historyBusBookings.length})
                                        </button>
                                    </div>
                                </div>

                                {notificationDetail && (
                                    <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-blue-950">
                                        <div className="flex items-start gap-3">
                                            <Bell className="mt-1 h-5 w-5 text-blue-600" />
                                            <div>
                                                <p className="text-sm font-bold">{notificationDetail.title}</p>
                                                <p className="mt-1 text-sm leading-6 text-blue-800">{notificationDetail.message}</p>
                                                <p className="mt-2 text-xs font-semibold text-blue-500">
                                                    {notificationDetail.createdAt ? new Date(notificationDetail.createdAt).toLocaleString() : 'Notification details'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {bookings.length === 0 && packageTrips.length === 0 ? (
                                    <div className="text-center py-8 text-gray-500">
                                        No bookings found.
                                    </div>
                                ) : null}

                                {visiblePackageTrips.length === 0 && visibleBusBookings.length === 0 && (bookings.length > 0 || packageTrips.length > 0) ? (
                                    <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-gray-500">
                                        {bookingSection === 'history' ? 'No completed or cancelled bookings yet.' : 'No active bookings right now.'}
                                    </div>
                                ) : null}

                                <div className={visiblePackageTrips.length > 0 && visibleBusBookings.length > 0 ? "grid grid-cols-1 lg:grid-cols-2 gap-8 items-start" : "space-y-6"}>
                                    {visiblePackageTrips.length > 0 && (
                                        <div className="space-y-4">
                                            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Package Trips</h3>
                                            {visiblePackageTrips.map((trip) => (
                                                <div
                                                    key={trip.id}
                                                    id={`booking-card-package-${trip.bookingId || trip.id}`}
                                                    className={`border rounded-lg p-4 hover:shadow-md transition-shadow bg-blue-50/30 ${isHighlighted('package', trip) ? 'ring-4 ring-blue-300 border-blue-400 shadow-lg' : ''}`}
                                                >
                                                    <div className="flex flex-col md:flex-row justify-between md:items-center mb-4">
                                                        <div>
                                                            <p className="text-sm text-gray-500">Trip ID: {trip.bookingId}</p>
                                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                                <p className="text-lg font-bold text-blue-600">{trip.displayTitle || trip.packageTitle}</p>
                                                                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${trip.bookingType === 'custom-package' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}`}>
                                                                    {getPackageTypeLabel(trip)}
                                                                </span>
                                                            </div>
                                                            <p className="text-sm text-gray-600">
                                                                {trip.destination} • {trip.travelDate ? new Date(trip.travelDate).toLocaleDateString() : 'Travel date pending'}
                                                            </p>
                                                        </div>
                                                        <div className="mt-2 md:mt-0 text-right">
                                                            <div className="flex flex-wrap gap-1.5 justify-end mb-1">
                                                                <span className={`px-3 py-1 rounded-full text-sm font-medium ${trip.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                                                                    trip.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                                                                    trip.status === 'negotiation_pending' ? 'bg-violet-100 text-violet-800' :
                                                                        'bg-yellow-100 text-yellow-800'
                                                                    }`}>
                                                                    {String(trip.status || 'pending').replaceAll('_', ' ')}
                                                                </span>
                                                                {trip.refundStatus === 'Refund Pending' && Number(trip.refundAmount || 0) > 0 && (
                                                                    <span className="px-3 py-1 rounded-full text-sm font-semibold bg-amber-100 text-amber-800 animate-pulse">
                                                                        Refund Pending
                                                                    </span>
                                                                )}
                                                                {trip.refundStatus === 'Refunded' && (
                                                                    <span className="px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-800">
                                                                        Refunded
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="font-bold">Rs. {Number(trip.totalPrice || 0).toLocaleString()}</p>
                                                            {trip.refundStatus === 'Refund Pending' && Number(trip.refundAmount || 0) > 0 && (
                                                                <p className="text-xs font-bold text-rose-600 mt-1">Refundable: Rs. {Number(trip.refundAmount || 0).toLocaleString()}</p>
                                                            )}
                                                            {trip.refundStatus === 'Refunded' && (
                                                                <p className="text-xs font-bold mt-1 text-rose-600">
                                                                    {Number(trip.refundAmount || 0) > 0 ? (
                                                                        <span className="text-emerald-600 font-bold">Refunded: Rs. {Number(trip.refundAmount).toLocaleString()}</span>
                                                                    ) : (
                                                                        "Cancelled & Non-Refundable"
                                                                    )}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                                        <div className="flex items-center space-x-2">
                                                            <Bus className="w-4 h-4 text-gray-400" />
                                                            <span>{trip.transport} ({trip.hotelTier} / {trip.roomType})</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <MapPin className="w-4 h-4 text-gray-400" />
                                                            <span>{trip.destination}</span>
                                                        </div>
                                                    </div>
                                                    {trip.bookingType === 'custom-package' && trip.customPlan && (
                                                        <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-100 p-4 text-sm text-emerald-900">
                                                            <p className="font-semibold mb-1">Custom brief</p>
                                                            <p>Trip style: {trip.customPlan.travelType || 'Flexible'}</p>
                                                            <p>Days: {trip.customPlan.travelDays || 'Not set'}</p>
                                                            <p>Budget: Rs. {Number(trip.customPlan.budget || 0).toLocaleString()}</p>
                                                            <p>Suggested plan: {trip.customPlan.recommendedPlan || 'Travel team review pending'}</p>
                                                        </div>
                                                    )}
                                                    <div className="mt-4 flex flex-wrap justify-end gap-3 items-center">
                                                         {trip.status === 'completed' && (
                                                             <>
                                                                 {trip.packageReview ? (
                                                                     <span className="text-xs bg-green-50 text-green-700 px-3 py-1.5 rounded-full border border-green-200 font-semibold flex items-center gap-1">
                                                                         ★ Reviewed ({trip.packageReview.rating} Stars)
                                                                     </span>
                                                                 ) : (
                                                                     <button
                                                                         onClick={() => handleOpenReviewModal('package', trip)}
                                                                         className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors text-sm font-semibold animate-pulse"
                                                                     >
                                                                         Leave Review
                                                                     </button>
                                                                 )}
                                                             </>
                                                         )}
                                                         {!['preparing', 'ongoing', 'completed', 'at station', 'left', 'arrived', 'delayed', 'cancelled', 'rejected', 'refunded', 'cancellation requested', 'refund processing'].includes(trip.status.toLowerCase()) && (
                                                              <button
                                                                  onClick={() => handleCancelPackage(trip.id)}
                                                                  className="px-4 py-2 border border-red-500 text-red-600 rounded-lg hover:bg-red-50 transition-colors text-sm font-semibold"
                                                              >
                                                                  Cancel Trip
                                                              </button>
                                                          )}
                                                         <Link
                                                             to="/my-trips"
                                                             className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors text-sm font-semibold"
                                                         >
                                                             View Trip Details
                                                         </Link>
                                                     </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {visibleBusBookings.length > 0 && (
                                        <div className="space-y-4">
                                            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Bus Bookings</h3>
                                            {visibleBusBookings.map((booking) => (
                                                <div
                                                    key={booking.id}
                                                    id={`booking-card-bus-${booking.id}`}
                                                    className={`border rounded-lg p-4 hover:shadow-md transition-shadow ${isHighlighted('bus', booking) ? 'ring-4 ring-blue-300 border-blue-400 shadow-lg' : ''}`}
                                                >
                                                    <div className="flex flex-col md:flex-row justify-between md:items-center mb-4">
                                                        <div>
                                                            <p className="text-sm text-gray-500">Booking ID: #{booking.id}</p>
                                                            <p className="text-lg font-bold text-blue-600">
                                                                {booking.schedule.route.from} → {booking.schedule.route.to}
                                                            </p>
                                                            <p className="text-sm text-gray-600">
                                                                {new Date(booking.schedule.date).toLocaleDateString()} at {booking.schedule.departureTime}
                                                            </p>
                                                        </div>
                                                        <div className="mt-2 md:mt-0 text-right">
                                                            <div className="flex flex-wrap gap-1.5 justify-end mb-1">
                                                                <span className={`px-3 py-1 rounded-full text-sm font-medium ${booking.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                                                                    booking.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                                                                    booking.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                                                        'bg-yellow-100 text-yellow-800'
                                                                    }`}>
                                                                    {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                                                                </span>
                                                                {booking.paymentStatus === 'refund pending' && (
                                                                    <span className="px-3 py-1 rounded-full text-sm font-semibold bg-amber-100 text-amber-800 animate-pulse">
                                                                        Refund Pending
                                                                    </span>
                                                                )}
                                                                {booking.paymentStatus === 'refunded' && (
                                                                    <span className="px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-800">
                                                                        Refunded
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="font-bold">Rs. {booking.totalPrice}</p>
                                                            {booking.paymentStatus === 'refund pending' && (
                                                                <p className="text-xs font-bold text-rose-600 mt-1">Refundable: Rs. {Number(booking.refundAmount || 0).toLocaleString()} ({booking.refundPercent}%)</p>
                                                            )}
                                                            {booking.paymentStatus === 'refunded' && (
                                                                <p className="text-xs font-bold mt-1 text-rose-600">
                                                                    {Number(booking.refundAmount || 0) > 0 ? (
                                                                        <span className="text-emerald-600 font-bold">Refunded: Rs. {Number(booking.refundAmount).toLocaleString()}</span>
                                                                    ) : (
                                                                        "Cancelled & Non-Refundable"
                                                                    )}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                                        <div className="flex items-center space-x-2">
                                                            <Bus className="w-4 h-4 text-gray-400" />
                                                            <span>{booking.schedule.bus.busName} ({booking.schedule.bus.busType})</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <MapPin className="w-4 h-4 text-gray-400" />
                                                            <span>Seats: {booking.seatNumbers.join(', ')}</span>
                                                        </div>
                                                    </div>

                                                    {booking.tripReport && (
                                                        <div className="mt-4 rounded-lg bg-blue-50 border border-blue-100 p-4 text-sm text-blue-900">
                                                            <p className="font-semibold mb-1">Trip Report</p>
                                                            <p>Reached at: {new Date(booking.tripReport.actualArrivalTime).toLocaleString()}</p>
                                                            <p>Passengers on this trip: {booking.tripReport.passengerCount}</p>
                                                        </div>
                                                    )}

                                                    {booking.status === 'completed' && (
                                                        <div className="mt-4 flex flex-wrap justify-end gap-3 items-center">
                                                            <button
                                                                onClick={() => generateAndPrintTicket([booking], { total: booking.totalPrice })}
                                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-blue-500 text-blue-600 hover:bg-blue-50 transition-colors text-sm font-semibold"
                                                            >
                                                                <Ticket className="w-4 h-4" />
                                                                View Ticket
                                                            </button>
                                                            {booking.busReview ? (
                                                                <span className="text-xs bg-green-50 text-green-700 px-3 py-1.5 rounded-full border border-green-200 font-semibold flex items-center gap-1">
                                                                    ★ Reviewed ({booking.busReview.rating} Stars)
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    onClick={() => handleOpenReviewModal('bus', booking)}
                                                                    className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors text-sm font-semibold animate-pulse"
                                                                >
                                                                    Leave Review
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                    {booking.status !== 'cancelled' && booking.status !== 'completed' && (
                                                        <div className="mt-4 flex flex-wrap justify-end gap-3">
                                                            <button
                                                                onClick={() => generateAndPrintTicket([booking], { total: booking.totalPrice })}
                                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-blue-500 text-blue-600 hover:bg-blue-50 transition-colors text-sm font-semibold"
                                                            >
                                                                <Ticket className="w-4 h-4" />
                                                                View Ticket
                                                            </button>
                                                            <Link
                                                                to={`/tracking/trip/${booking.id}`}
                                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors text-sm font-semibold"
                                                            >
                                                                <LocateFixed className="w-4 h-4" />
                                                                Track Live
                                                            </Link>
                                                            <button
                                                                onClick={() => handleCancelBooking(booking.id)}
                                                                className="px-4 py-2 border border-red-500 text-red-600 rounded-lg hover:bg-red-50 transition-colors text-sm font-semibold"
                                                            >
                                                                Cancel Booking
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'security' && (
                            <form onSubmit={handlePasswordChange} className="max-w-md mx-auto space-y-4">
                                <h2 className="text-xl font-semibold mb-4">Change Password</h2>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Current Password</label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Lock className="text-gray-400 w-5 h-5" />
                                        </div>
                                        <input
                                            type="password"
                                            required
                                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            value={passwords.currentPassword}
                                            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">New Password</label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Lock className="text-gray-400 w-5 h-5" />
                                        </div>
                                        <input
                                            type="password"
                                            required
                                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            value={passwords.newPassword}
                                            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Lock className="text-gray-400 w-5 h-5" />
                                        </div>
                                        <input
                                            type="password"
                                            required
                                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            value={passwords.confirmPassword}
                                            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                >
                                    Update Password
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </div>
            <ReviewModal
                isOpen={isReviewModalOpen}
                onClose={() => setIsReviewModalOpen(false)}
                onSubmit={handleReviewSubmit}
                submitLoading={reviewSubmitLoading}
                title={reviewType === 'bus' ? "Review Bus Journey" : "Review Travel Package"}
            />
        </div>
    );
};

export default Profile;
