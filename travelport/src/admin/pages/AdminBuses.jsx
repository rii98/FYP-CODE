import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Search, Filter, ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "react-toastify";

export default function AdminBuses() {
    const [buses, setBuses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [busTypeFilter, setBusTypeFilter] = useState("all");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBus, setEditingBus] = useState(null);

    // Pagination state
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        pages: 0
    });

    // Form State
    const [formData, setFormData] = useState({
        busName: "",
        operator: "",
        busType: "AC Seater",
        totalSeats: 40,
        amenities: [],
        rating: 0,
        reviews: 0,
        image: "",
        routeId: ""
    });

    const [routes, setRoutes] = useState([]);

    const amenitiesList = ["AC", "WiFi", "Water", "Blanket", "Charging Point", "TV", "Reclining Seats", "Entertainment"];
    const busTypes = ["all", "AC Seater", "AC Sleeper", "Non-AC Seater", "Luxury Sofa"];

    useEffect(() => {
        fetchRoutes();
    }, []);

    useEffect(() => {
        fetchBuses();
    }, [pagination.page, searchTerm, busTypeFilter]);

    const fetchRoutes = async () => {
        try {
            const res = await fetch('https://fyp-code-backend.onrender.com/api/routes');
            const data = await res.json();
            if (data.success) {
                setRoutes(data.data);
            }
        } catch (error) {
            console.error("Failed to load routes");
        }
    };

    const fetchBuses = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const params = new URLSearchParams({
                page: pagination.page,
                limit: pagination.limit,
                ...(searchTerm && { search: searchTerm }),
                ...(busTypeFilter !== 'all' && { busType: busTypeFilter })
            });

            const res = await fetch(`https://fyp-code-backend.onrender.com/api/buses/list?${params}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();

            if (data.success) {
                setBuses(data.data);
                setPagination(data.pagination);
            } else {
                toast.error(data.message || "Failed to load buses");
            }
        } catch (error) {
            toast.error("Failed to load buses");
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (bus = null) => {
        if (bus) {
            setEditingBus(bus);
            setFormData({
                busName: bus.busName,
                operator: bus.operator,
                busType: bus.busType,
                totalSeats: bus.totalSeats,
                amenities: JSON.parse(bus.amenities || '[]'),
                rating: bus.rating || 0,
                reviews: bus.reviews || 0,
                image: bus.image || "",
                routeId: ""
            });
        } else {
            setEditingBus(null);
            setFormData({
                busName: "",
                operator: "",
                busType: "AC Seater",
                totalSeats: 40,
                amenities: [],
                rating: 0,
                reviews: 0,
                image: "",
                routeId: routes.length > 0 ? routes[0].id : ""
            });
        }
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const token = localStorage.getItem('token');

        // Sanitize rating
        const sanitizedData = {
            ...formData,
            rating: isNaN(formData.rating) ? 0 : formData.rating,
            reviews: isNaN(formData.reviews) ? 0 : formData.reviews,
            totalSeats: isNaN(formData.totalSeats) ? 40 : formData.totalSeats
        };

        try {
            const url = editingBus
                ? `https://fyp-code-backend.onrender.com/api/buses/${editingBus.id}`
                : 'https://fyp-code-backend.onrender.com/api/buses';

            const method = editingBus ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(sanitizedData)
            });

            const data = await res.json();

            if (data.success) {
                toast.success(editingBus ? "Bus updated successfully" : "Bus created successfully");
                setIsModalOpen(false);
                // Artificial delay to allow DB indexing (especially for MongoDB)
                setTimeout(() => {
                    fetchBuses();
                }, 500);
            } else {
                toast.error(data.message || "Operation failed");
            }
        } catch (error) {
            console.error("Submission error:", error);
            toast.error("Operation failed. Please check your connection.");
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure? This will delete all schedules associated with this bus.")) return;

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/buses/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = await res.json();
            if (data.success) {
                toast.success("Bus deleted successfully");
                fetchBuses();
            } else {
                toast.error(data.message || "Delete failed");
            }
        } catch (error) {
            toast.error("Delete failed");
        }
    };

    const toggleAmenity = (amenity) => {
        setFormData(prev => ({
            ...prev,
            amenities: prev.amenities.includes(amenity)
                ? prev.amenities.filter(a => a !== amenity)
                : [...prev.amenities, amenity]
        }));
    };

    const handlePageChange = (newPage) => {
        if (newPage >= 1 && newPage <= pagination.pages) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    return (
        <div>
            {/* Header with Search and Filters */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div className="flex flex-col md:flex-row gap-3 flex-1">
                    <div className="relative w-full md:w-64">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Search buses..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                        />
                    </div>
                    <div className="relative w-full md:w-48">
                        <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <select
                            value={busTypeFilter}
                            onChange={(e) => setBusTypeFilter(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:border-blue-500 appearance-none"
                        >
                            {busTypes.map(type => (
                                <option key={type} value={type}>
                                    {type === 'all' ? 'All Types' : type}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 whitespace-nowrap"
                >
                    <Plus className="w-5 h-5" />
                    Add Bus
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="text-2xl font-bold text-blue-600">{pagination.total}</div>
                    <div className="text-sm text-gray-600">Total Buses</div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="text-2xl font-bold text-green-600">
                        {buses.filter(b => b.busType.includes('AC')).length}
                    </div>
                    <div className="text-sm text-gray-600">AC Buses</div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="text-2xl font-bold text-purple-600">
                        {buses.reduce((sum, bus) => sum + bus.totalSeats, 0)}
                    </div>
                    <div className="text-sm text-gray-600">Total Seats</div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="text-2xl font-bold text-orange-600">
                        {buses.filter(b => b.rating >= 4.5).length}
                    </div>
                    <div className="text-sm text-gray-600">High Rated</div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 font-semibold text-gray-700">Bus Details</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Type</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Seats</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Rating</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Operator</th>
                                <th className="px-6 py-4 font-semibold text-gray-700 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                Array.from({ length: 5 }).map((_, index) => (
                                    <tr key={index} className="animate-pulse">
                                        <td className="px-6 py-4">
                                            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                                            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="h-8 bg-gray-200 rounded w-20 ml-auto"></div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                buses.map((bus) => (
                                    <tr key={bus.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-medium text-gray-900">{bus.busName}</div>
                                            <div className="text-xs text-gray-500">ID: {bus.id}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
                                                {bus.busType}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600">{bus.totalSeats}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-1">
                                                <span className="text-yellow-500">★</span>
                                                <span className="text-gray-600">{bus.rating || 0}</span>
                                                <span className="text-xs text-gray-400">({bus.reviews || 0})</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600">{bus.operator}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button
                                                onClick={() => handleOpenModal(bus)}
                                                className="text-blue-600 hover:text-blue-800 mr-3 transition-colors"
                                                title="Edit"
                                            >
                                                <Edit className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(bus.id)}
                                                className="text-red-500 hover:text-red-700 transition-colors"
                                                title="Delete"
                                            >
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {!loading && buses.length === 0 && (
                    <div className="text-center py-12">
                        <div className="text-gray-500 text-lg">No buses found</div>
                        <div className="text-gray-400 text-sm mt-2">Try adjusting your search or filters</div>
                    </div>
                )}
            </div>

            {/* Pagination */}
            {!loading && pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-6">
                    <div className="text-sm text-gray-600">
                        Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                        {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} buses
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => handlePageChange(pagination.page - 1)}
                            disabled={pagination.page === 1}
                            className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                            const pageNum = i + 1;
                            return (
                                <button
                                    key={pageNum}
                                    onClick={() => handlePageChange(pageNum)}
                                    className={`px-3 py-2 border rounded-lg transition-colors ${
                                        pagination.page === pageNum
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'hover:bg-gray-50'
                                    }`}
                                >
                                    {pageNum}
                                </button>
                            );
                        })}

                        <button
                            onClick={() => handlePageChange(pagination.page + 1)}
                            disabled={pagination.page === pagination.pages}
                            className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex justify-between items-center">
                            <h3 className="text-xl font-bold">{editingBus ? 'Edit Bus' : 'Add New Bus'}</h3>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            {!editingBus && (
                                <div className="space-y-1">
                                    <label className="block text-sm font-bold text-gray-700">Initial Route</label>
                                    <select
                                        required
                                        value={formData.routeId}
                                        onChange={e => setFormData({ ...formData, routeId: e.target.value })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500 bg-blue-50/30"
                                    >
                                        <option value="">Select a route (for auto-scheduling)</option>
                                        {routes.map(r => (
                                            <option key={r.id} value={r.id}>
                                                {r.from} to {r.to} (Rs. {r.basePrice})
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-[10px] text-gray-400 italic">Assigns this bus to 7 days of schedules to ensure it shows up in searches.</p>
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Bus Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.busName}
                                        onChange={e => setFormData({ ...formData, busName: e.target.value })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                        placeholder="e.g. Greenline Deluxe"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Operator</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.operator}
                                        onChange={e => setFormData({ ...formData, operator: e.target.value })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                        placeholder="e.g. Greenline Travels"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                                    <select
                                        value={formData.busType}
                                        onChange={e => setFormData({ ...formData, busType: e.target.value })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                    >
                                        <option>AC Seater</option>
                                        <option>AC Sleeper</option>
                                        <option>Non-AC Seater</option>
                                        <option>Luxury Sofa</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Total Seats</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={formData.totalSeats}
                                        onChange={e => setFormData({ ...formData, totalSeats: parseInt(e.target.value) })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        max="5"
                                        value={formData.rating}
                                        onChange={e => setFormData({ ...formData, rating: parseFloat(e.target.value) })}
                                        className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Amenities</label>
                                <div className="flex flex-wrap gap-2">
                                    {amenitiesList.map(amenity => (
                                        <button
                                            key={amenity}
                                            type="button"
                                            onClick={() => toggleAmenity(amenity)}
                                            className={`px-3 py-1 rounded-full text-sm border transition-colors ${
                                                formData.amenities.includes(amenity)
                                                    ? 'bg-blue-100 border-blue-200 text-blue-700'
                                                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                                            }`}
                                        >
                                            {amenity}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Image URL (optional)</label>
                                <input
                                    type="url"
                                    value={formData.image}
                                    onChange={e => setFormData({ ...formData, image: e.target.value })}
                                    className="w-full border p-2 rounded-lg focus:outline-none focus:border-blue-500"
                                    placeholder="https://example.com/bus-image.jpg"
                                />
                            </div>

                            <div className="pt-4">
                                <button
                                    type="submit"
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold transition-colors"
                                >
                                    {editingBus ? 'Update Bus' : 'Create Bus'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
