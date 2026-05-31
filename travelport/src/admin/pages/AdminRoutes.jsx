import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Search, X } from "lucide-react";
import { toast } from "react-toastify";

export default function AdminRoutes() {
    const [routes, setRoutes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRoute, setEditingRoute] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        from: "",
        to: "",
        distance: "",
        duration: "",
        basePrice: "",
        isPopular: false
    });

    useEffect(() => {
        fetchRoutes();
    }, []);

    const fetchRoutes = async () => {
        try {
            const res = await fetch('https://fyp-code-backend.onrender.com/api/routes');
            const data = await res.json();
            if (data.success) {
                setRoutes(data.data);
            }
        } catch (error) {
            toast.error("Failed to load routes");
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (route = null) => {
        if (route) {
            setEditingRoute(route);
            setFormData({
                from: route.from,
                to: route.to,
                distance: route.distance,
                duration: route.duration,
                basePrice: route.basePrice,
                isPopular: route.isPopular
            });
        } else {
            setEditingRoute(null);
            setFormData({
                from: "",
                to: "",
                distance: "",
                duration: "",
                basePrice: "",
                isPopular: false
            });
        }
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        try {
            const url = editingRoute
                ? `https://fyp-code-backend.onrender.com/api/routes/${editingRoute.id}`
                : 'https://fyp-code-backend.onrender.com/api/routes';

            const method = editingRoute ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await res.json();

            if (data.success) {
                toast.success(editingRoute ? "Route updated" : "Route created");
                setIsModalOpen(false);
                fetchRoutes();
            } else {
                toast.error(data.message);
            }
        } catch (error) {
            toast.error("Operation failed");
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure? This will delete all schedules associated with this route.")) return;

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/routes/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                toast.success("Route deleted");
                fetchRoutes();
            }
        } catch (error) {
            toast.error("Delete failed");
        }
    };

    const filteredRoutes = routes.filter(route =>
        route.from.toLowerCase().includes(searchTerm.toLowerCase()) ||
        route.to.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                        type="text"
                        placeholder="Search routes..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                    />
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    Add Route
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                            <th className="px-6 py-4 font-semibold text-gray-700">From</th>
                            <th className="px-6 py-4 font-semibold text-gray-700">To</th>
                            <th className="px-6 py-4 font-semibold text-gray-700">Distance (km)</th>
                            <th className="px-6 py-4 font-semibold text-gray-700">Duration</th>
                            <th className="px-6 py-4 font-semibold text-gray-700">Base Price</th>
                            <th className="px-6 py-4 font-semibold text-gray-700">Popular</th>
                            <th className="px-6 py-4 font-semibold text-gray-700 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {filteredRoutes.map((route) => (
                            <tr key={route.id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 font-medium text-gray-900">{route.from}</td>
                                <td className="px-6 py-4 font-medium text-gray-900">{route.to}</td>
                                <td className="px-6 py-4 text-gray-600">{route.distance}</td>
                                <td className="px-6 py-4 text-gray-600">{route.duration}</td>
                                <td className="px-6 py-4 text-gray-600">Rs. {route.basePrice}</td>
                                <td className="px-6 py-4 text-gray-600">
                                    {route.isPopular ? <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs">Yes</span> : 'No'}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button onClick={() => handleOpenModal(route)} className="text-blue-600 hover:text-blue-800 mr-3">
                                        <Edit className="w-5 h-5" />
                                    </button>
                                    <button onClick={() => handleDelete(route.id)} className="text-red-500 hover:text-red-700">
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {filteredRoutes.length === 0 && (
                            <tr>
                                <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                                    No routes found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 m-4">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold">{editingRoute ? 'Edit Route' : 'Add New Route'}</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.from}
                                        onChange={e => setFormData({ ...formData, from: e.target.value })}
                                        className="w-full border p-2 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.to}
                                        onChange={e => setFormData({ ...formData, to: e.target.value })}
                                        className="w-full border p-2 rounded-lg"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Distance (km)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        required
                                        value={formData.distance}
                                        onChange={e => setFormData({ ...formData, distance: e.target.value })}
                                        className="w-full border p-2 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Duration</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.duration}
                                        onChange={e => setFormData({ ...formData, duration: e.target.value })}
                                        className="w-full border p-2 rounded-lg"
                                        placeholder="e.g. 6 hours"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Base Price</label>
                                <input
                                    type="number"
                                    required
                                    value={formData.basePrice}
                                    onChange={e => setFormData({ ...formData, basePrice: e.target.value })}
                                    className="w-full border p-2 rounded-lg"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={formData.isPopular}
                                    onChange={e => setFormData({ ...formData, isPopular: e.target.checked })}
                                    className="w-4 h-4 text-blue-600 rounded"
                                />
                                <label className="text-sm font-medium text-gray-700">Mark as Popular Route</label>
                            </div>

                            <div className="pt-4">
                                <button
                                    type="submit"
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold"
                                >
                                    {editingRoute ? 'Update Route' : 'Create Route'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
