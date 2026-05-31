import { useState, useEffect, useMemo } from "react";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  MapPin, 
  Tag, 
  Star, 
  Clock, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Info, 
  Layers, 
  Calendar, 
  Hotel, 
  Bus, 
  CreditCard, 
  Settings,
  Eye,
  CheckCircle2,
  Circle
} from "lucide-react";
import { toast } from "react-toastify";

export default function AdminPackages() {
    const [packages, setPackages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPackage, setEditingPackage] = useState(null);
    const [activeSection, setActiveSection] = useState("basic");
    const [packageView, setPackageView] = useState("published");

    const initialFormState = {
        title: "",
        description: "",
        location: "Pokhara",
        numDays: 3, // New numeric field
        duration: "3 Days, 2 Nights",
        price: 0,
        originalPrice: "",
        rating: 4.5,
        reviews: 0,
        image: "",
        includes: [],
        highlights: [],
        itinerary: [], // Array of { title, description }
        hotels: [],    // Array of { dayRange, hotelName, location, roomType, facilities, notes }
        transportDetails: {
            type: "Tourist Bus",
            pickup: "",
            drop: "",
            notes: ""
        },
        packageType: "PREDEFINED",
        isPublished: false,
        allowHotelUpgrade: false,
        allowActivitySelection: false,
        allowTransportChange: false,
        activitiesCost: 0,
        transportCost: 0,
        hotelCost: 0,
        extraCharges: 0,
        advanceAmount: 2000
    };

    const [formData, setFormData] = useState(initialFormState);
    const [newInclude, setNewInclude] = useState("");
    const [newHighlight, setNewHighlight] = useState("");
    const [newItineraryStep, setNewItineraryStep] = useState("");

    // Auto-calculate Duration String
    useEffect(() => {
        const days = Number(formData.numDays || 1);
        const nights = days > 1 ? days - 1 : 0;
        const durationStr = `${days} Day${days > 1 ? 's' : ''}${nights > 0 ? `, ${nights} Night${nights > 1 ? 's' : ''}` : ''}`;
        if (formData.duration !== durationStr) {
            setFormData(prev => ({ ...prev, duration: durationStr }));
        }
    }, [formData.numDays]);

    useEffect(() => {
        fetchPackages();
    }, []);

    // Auto-calculate Total Price
    useEffect(() => {
        const total = 
            Number(formData.activitiesCost || 0) + 
            Number(formData.transportCost || 0) + 
            Number(formData.hotelCost || 0) + 
            Number(formData.extraCharges || 0);
        
        if (total > 0 && formData.price !== total) {
            setFormData(prev => ({ ...prev, price: total }));
        }
    }, [formData.activitiesCost, formData.transportCost, formData.hotelCost, formData.extraCharges]);

    const fetchPackages = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const res = await fetch('https://fyp-code-backend.onrender.com/api/packages/admin/all', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                setPackages(data.data);
            } else {
                toast.error(data.message || "Failed to load packages");
            }
        } catch (error) {
            toast.error("Failed to load packages");
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (pkg = null) => {
        if (pkg) {
            setEditingPackage(pkg);
            // Parse JSON fields if they are strings
            const parse = (val) => {
                if (!val) return [];
                if (Array.isArray(val)) return val;
                try { return JSON.parse(val); } catch(e) { return []; }
            };
            const parseObj = (val) => {
                if (!val) return {};
                if (typeof val === 'object' && !Array.isArray(val)) return val;
                try { return JSON.parse(val); } catch(e) { return {}; }
            };

            // Extract numDays from duration string (e.g. "5 Days, 4 Nights" -> 5)
            const numDaysMatch = pkg.duration?.match(/^(\d+)/);
            const numDays = numDaysMatch ? parseInt(numDaysMatch[1]) : 3;

            setFormData({
                ...initialFormState,
                ...pkg,
                numDays,
                includes: parse(pkg.includes),
                highlights: parse(pkg.highlights),
                itinerary: parse(pkg.itinerary),
                hotels: parse(pkg.hotels),
                transportDetails: {
                    ...initialFormState.transportDetails,
                    ...parseObj(pkg.transportDetails)
                }
            });
        } else {
            setEditingPackage(null);
            setFormData(initialFormState);
        }
        setActiveSection("basic");
        setIsModalOpen(true);
    };

    const validateForm = () => {
        if (!formData.title || !formData.location || !formData.description) {
            toast.error("Basic info is incomplete");
            return false;
        }
        if (formData.itinerary.length === 0) {
            toast.error("At least one itinerary day is required");
            return false;
        }
        if (formData.hotels.length === 0) {
            toast.error("At least one hotel entry is required");
            return false;
        }
        if (formData.price <= 0) {
            toast.error("Price must be greater than 0");
            return false;
        }
        return true;
    };

    const handleSubmit = async (publish = false) => {
        if (!validateForm()) return;

        const token = localStorage.getItem('token');
        const finalData = { ...formData, isPublished: publish };

        try {
            const url = editingPackage
                ? `https://fyp-code-backend.onrender.com/api/packages/${editingPackage.id}`
                : 'https://fyp-code-backend.onrender.com/api/packages';
            const method = editingPackage ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(finalData)
            });

            const data = await res.json();
            if (data.success) {
                toast.success(publish ? "Package published!" : "Draft saved!");
                setIsModalOpen(false);
                fetchPackages();
            } else {
                toast.error(data.message || "Operation failed");
            }
        } catch (error) {
            toast.error("Operation failed");
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this package permanently?")) return;
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/packages/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });
            if ((await res.json()).success) {
                toast.success("Package deleted");
                fetchPackages();
            }
        } catch (e) { toast.error("Delete failed"); }
    };

    // Helper to update dynamic fields
    const updateListItem = (field, index, subfield, value) => {
        const newList = [...formData[field]];
        newList[index] = { ...newList[index], [subfield]: value };
        setFormData({ ...formData, [field]: newList });
    };

    const removeListItem = (field, index) => {
        setFormData({ ...formData, [field]: formData[field].filter((_, i) => i !== index) });
    };

    const addItineraryDay = () => {
        if (formData.itinerary.length >= formData.numDays) {
            toast.warning(`This package is set for ${formData.numDays} days. Increase "Number of Days" in Basic Info if you want to add more itinerary steps.`);
            setActiveSection("basic");
            return;
        }
        setFormData({
            ...formData,
            itinerary: [...formData.itinerary, { title: "", description: "" }]
        });
    };

    const addHotelEntry = () => {
        setFormData({
            ...formData,
            hotels: [...formData.hotels, { dayRange: "", hotelName: "", location: "", roomType: "Standard", facilities: "", notes: "" }]
        });
    };

    const filteredPackages = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        if (!query) return packages;

        return packages.filter((pkg) => {
            const title = String(pkg.title || "").toLowerCase();
            const location = String(pkg.location || "").toLowerCase();
            const type = String(pkg.packageType || "").toLowerCase();
            return title.includes(query) || location.includes(query) || type.includes(query);
        });
    }, [packages, searchTerm]);

    const publishedPackages = useMemo(
        () => filteredPackages.filter((pkg) => pkg.isPublished),
        [filteredPackages]
    );

    const draftPackages = useMemo(
        () => filteredPackages.filter((pkg) => !pkg.isPublished),
        [filteredPackages]
    );

    const visiblePackageConfig = packageView === "draft"
        ? {
            title: "Draft Packages",
            description: "Unpublished package drafts kept separate until they are ready.",
            count: draftPackages.length,
            packages: draftPackages,
            accentClass: "text-amber-600"
        }
        : {
            title: "Published Packages",
            description: "Live packages that passengers can discover and book.",
            count: publishedPackages.length,
            packages: publishedPackages,
            accentClass: "text-emerald-600"
        };

    const renderPackageCard = (pkg) => (
        <div key={pkg.id} className="bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 group">
            <div className="relative h-56">
                <img
                    src={pkg.image || 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957'}
                    alt={pkg.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-4 left-4 flex gap-2">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider backdrop-blur-md ${pkg.isPublished ? 'bg-emerald-500/90 text-white' : 'bg-slate-900/90 text-amber-400'}`}>
                        {pkg.isPublished ? 'Published' : 'Draft'}
                    </span>
                    <span className="bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-blue-700 uppercase tracking-wider">
                        {pkg.packageType}
                    </span>
                </div>
                <div className="absolute bottom-4 right-4 flex gap-2">
                    <button onClick={() => handleOpenModal(pkg)} className="bg-white/90 backdrop-blur-md p-2.5 rounded-xl text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-lg">
                        <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(pkg.id)} className="bg-white/90 backdrop-blur-md p-2.5 rounded-xl text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-lg">
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>
            <div className="p-6">
                <div className="flex items-center gap-1 text-[10px] font-black text-blue-600 uppercase tracking-widest mb-2">
                    <MapPin className="w-3.5 h-3.5" />
                    {pkg.location}
                </div>
                <h3 className="text-xl font-black text-slate-950 mb-3 truncate">{pkg.title}</h3>
                <div className="flex items-center justify-between py-4 border-y border-slate-50 mb-4">
                    <div className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Duration</div>
                        <div className="text-sm font-bold text-slate-700 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-blue-500" /> {pkg.duration}</div>
                    </div>
                    <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Starting from</div>
                        <div className="text-lg font-black text-slate-950">Rs. {Number(pkg.price || 0).toLocaleString()}</div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-black text-slate-900">{pkg.rating}</span>
                    <span className="text-sm text-slate-400">({pkg.reviews} reviews)</span>
                </div>
            </div>
        </div>
    );

    const renderPackageSection = ({ title, description, count, packages: sectionPackages, accentClass }) => (
        <section className="space-y-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                    <p className={`text-xs font-black uppercase tracking-[0.24em] ${accentClass}`}>{count} packages</p>
                    <h2 className="mt-1 text-2xl font-black text-slate-950">{title}</h2>
                    <p className="text-sm font-medium text-slate-500">{description}</p>
                </div>
            </div>

            {sectionPackages.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {sectionPackages.map(renderPackageCard)}
                </div>
            ) : (
                <div className="rounded-[32px] border-2 border-dashed border-slate-200 bg-white px-6 py-12 text-center">
                    <Layers className="mx-auto h-10 w-10 text-slate-300" />
                    <h3 className="mt-4 text-lg font-black text-slate-900">No packages here</h3>
                    <p className="mt-2 text-sm font-medium text-slate-500">
                        {searchTerm ? "No matching packages found in this section." : "Packages will appear here when their publish status matches this section."}
                    </p>
                </div>
            )}
        </section>
    );

    return (
        <div className="space-y-6 text-slate-900 bg-slate-50/50 min-h-screen p-4 md:p-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h1 className="text-3xl font-black tracking-tight">Package Management</h1>
                  <p className="text-slate-500 font-medium">Create and manage curated travel journeys</p>
                </div>
                <div className="flex gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Search packages..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-2xl focus:outline-none focus:border-blue-500 shadow-sm transition-all"
                        />
                    </div>
                    <button
                        onClick={() => handleOpenModal()}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl flex items-center gap-2 font-bold transition-all shadow-lg shadow-blue-200 whitespace-nowrap"
                    >
                        <Plus className="w-5 h-5" />
                        New Package
                    </button>
                </div>
            </div>

            {/* Package Summary Stats */}
            {!loading && packages.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center">
                                <Layers className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                                <div className="text-2xl font-black text-slate-900">{packages.length}</div>
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Packages</div>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            </div>
                            <div>
                                <div className="text-2xl font-black text-slate-900">{packages.filter(p => p.isPublished).length}</div>
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Published</div>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center">
                                <Circle className="w-5 h-5 text-amber-600" />
                            </div>
                            <div>
                                <div className="text-2xl font-black text-slate-900">{packages.filter(p => !p.isPublished).length}</div>
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Drafts</div>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-violet-50 flex items-center justify-center">
                                <MapPin className="w-5 h-5 text-violet-600" />
                            </div>
                            <div>
                                <div className="text-2xl font-black text-slate-900">{[...new Set(packages.map(p => p.location))].length}</div>
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Destinations</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {!loading && (
                <div className="flex flex-col gap-3 rounded-[28px] border border-slate-100 bg-white p-3 shadow-sm md:flex-row md:items-center md:justify-between">
                    <div className="flex rounded-2xl bg-slate-100 p-1">
                        {[
                            { id: "published", label: "Published", count: packages.filter(p => p.isPublished).length },
                            { id: "draft", label: "Drafts", count: packages.filter(p => !p.isPublished).length }
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setPackageView(tab.id)}
                                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black transition ${
                                    packageView === tab.id
                                        ? "bg-white text-blue-700 shadow-sm"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                {tab.label}
                                <span className={`rounded-full px-2 py-0.5 text-xs ${
                                    packageView === tab.id ? "bg-blue-50 text-blue-700" : "bg-white text-slate-500"
                                }`}>
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>
                    <p className="px-2 text-sm font-semibold text-slate-500">
                        Switch views here instead of scrolling through every package.
                    </p>
                </div>
            )}

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="bg-white rounded-[32px] h-[400px] animate-pulse border border-slate-100 shadow-sm"></div>
                    ))}
                </div>
            ) : (
                renderPackageSection(visiblePackageConfig)
            )}

            {/* Redesigned Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-0 md:p-4 overflow-hidden">
                    <div className="bg-white w-full max-w-6xl h-full md:h-[95vh] md:rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in duration-300">
                        {/* Modal Header */}
                        <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-white shrink-0">
                            <div className="flex items-center gap-4">
                                <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                                  {editingPackage ? <Edit className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-950">{editingPackage ? 'Refine Package' : 'Design New Journey'}</h3>
                                    <p className="text-slate-400 text-sm font-medium">Craft a structured travel experience for your customers.</p>
                                </div>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="bg-slate-50 h-10 w-10 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <div className="flex flex-1 overflow-hidden">
                            {/* Navigation Sidebar */}
                            <div className="w-64 border-r border-slate-100 bg-slate-50/50 p-6 space-y-2 shrink-0 hidden lg:block">
                                {[
                                    { id: 'basic', label: 'Basic Info', icon: Info },
                                    { id: 'highlights', label: 'Highlights & Includes', icon: Layers },
                                    { id: 'itinerary', label: 'Day-by-Day Itinerary', icon: Calendar },
                                    { id: 'hotel', label: 'Accommodation', icon: Hotel },
                                    { id: 'transport', label: 'Transport', icon: Bus },
                                    { id: 'pricing', label: 'Pricing Breakdown', icon: CreditCard },
                                    { id: 'settings', label: 'Type & Flags', icon: Settings },
                                ].map(section => (
                                    <button
                                        key={section.id}
                                        onClick={() => setActiveSection(section.id)}
                                        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all ${activeSection === section.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 translate-x-2' : 'text-slate-500 hover:bg-white hover:text-blue-600'}`}
                                    >
                                        <section.icon className="w-4 h-4" />
                                        {section.label}
                                    </button>
                                ))}
                            </div>

                            {/* Content Area */}
                            <div className="flex-1 overflow-y-auto p-8 bg-white">
                                {activeSection === 'basic' && (
                                    <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Package Title</label>
                                                <input
                                                    type="text"
                                                    value={formData.title}
                                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl focus:ring-2 focus:ring-blue-600/20 text-slate-900 font-bold placeholder:text-slate-300"
                                                    placeholder="e.g. Annapurna Base Camp Trek"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Location</label>
                                                <input
                                                    type="text"
                                                    value={formData.location}
                                                    onChange={e => setFormData({ ...formData, location: e.target.value })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl focus:ring-2 focus:ring-blue-600/20 text-slate-900 font-bold"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Description</label>
                                            <textarea
                                                rows="4"
                                                value={formData.description}
                                                onChange={e => setFormData({ ...formData, description: e.target.value })}
                                                className="w-full bg-slate-50 border-none p-4 rounded-2xl focus:ring-2 focus:ring-blue-600/20 text-slate-900 font-medium font-inter"
                                                placeholder="Describe the essence of this journey..."
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Number of Days</label>
                                                <div className="relative">
                                                  <input
                                                      type="number"
                                                      min="1"
                                                      value={formData.numDays}
                                                      onChange={e => setFormData({ ...formData, numDays: parseInt(e.target.value) || 1 })}
                                                      className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-blue-600 focus:ring-2 focus:ring-blue-600/20"
                                                  />
                                                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase">Days Journey</div>
                                                </div>
                                                <p className="text-[10px] font-bold text-slate-400 mt-1 italic">Will be saved as: "{formData.duration}"</p>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Image URL</label>
                                                <input
                                                    type="text"
                                                    value={formData.image}
                                                    onChange={e => setFormData({ ...formData, image: e.target.value })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl font-medium placeholder:text-slate-200"
                                                    placeholder="https://images.unsplash.com/..."
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Rating (0-5)</label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max="5"
                                                    value={formData.rating}
                                                    onChange={e => setFormData({ ...formData, rating: e.target.value })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'highlights' && (
                                    <div className="space-y-12 animate-in slide-in-from-right-4 duration-300">
                                        <div className="space-y-6">
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">Package Includes</label>
                                            <div className="flex gap-3">
                                                <input
                                                    type="text"
                                                    value={newInclude}
                                                    onChange={e => setNewInclude(e.target.value)}
                                                    onKeyDown={e => e.key === 'Enter' && (setFormData(prev => ({ ...prev, includes: [...prev.includes, newInclude] })), setNewInclude(""))}
                                                    className="flex-1 bg-slate-50 border-none p-4 rounded-2xl font-bold"
                                                    placeholder="e.g. Breakfast & Dinner"
                                                />
                                                <button onClick={() => (setFormData(prev => ({ ...prev, includes: [...prev.includes, newInclude] })), setNewInclude(""))} className="bg-slate-900 text-white w-14 h-14 rounded-2xl flex items-center justify-center hover:bg-slate-800 transition-all">
                                                    <Plus className="w-6 h-6" />
                                                </button>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {formData.includes.map((item, i) => (
                                                    <span key={i} className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-2">
                                                        {item}
                                                        <button onClick={() => setFormData(prev => ({ ...prev, includes: prev.includes.filter((_, idx) => idx !== i) }))}><X className="w-3 h-3" /></button>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">Trip Highlights</label>
                                            <div className="flex gap-3">
                                                <input
                                                    type="text"
                                                    value={newHighlight}
                                                    onChange={e => setNewHighlight(e.target.value)}
                                                    onKeyDown={e => e.key === 'Enter' && (setFormData(prev => ({ ...prev, highlights: [...prev.highlights, newHighlight] })), setNewHighlight(""))}
                                                    className="flex-1 bg-slate-50 border-none p-4 rounded-2xl font-bold"
                                                    placeholder="e.g. Sunrise view at Nagarkot"
                                                />
                                                <button onClick={() => (setFormData(prev => ({ ...prev, highlights: [...prev.highlights, newHighlight] })), setNewHighlight(""))} className="bg-slate-900 text-white w-14 h-14 rounded-2xl flex items-center justify-center hover:bg-slate-800 transition-all">
                                                    <Plus className="w-6 h-6" />
                                                </button>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {formData.highlights.map((item, i) => (
                                                    <span key={i} className="bg-violet-50 text-violet-700 border border-violet-100 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-2">
                                                        {item}
                                                        <button onClick={() => setFormData(prev => ({ ...prev, highlights: prev.highlights.filter((_, idx) => idx !== i) }))}><X className="w-3 h-3" /></button>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'itinerary' && (
                                    <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                                        <div className="flex justify-between items-center bg-blue-50/50 p-6 rounded-[32px] border border-blue-100/50">
                                          <div>
                                            <h4 className="text-sm font-black text-slate-900 uppercase">Construct Journey Timeline</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tighter">Current: {formData.itinerary.length} / {formData.numDays} Days</p>
                                          </div>
                                          <button onClick={addItineraryDay} className="flex items-center gap-2 text-white font-black text-sm bg-blue-600 px-8 py-4 rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 uppercase tracking-widest">
                                            <Plus className="w-5 h-5" /> Add Day {formData.itinerary.length + 1}
                                          </button>
                                        </div>
                                        <div className="space-y-4">
                                            {formData.itinerary.map((day, i) => (
                                                <div key={i} className="bg-slate-50 rounded-3xl p-6 relative group overflow-hidden border border-slate-100">
                                                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
                                                    <div className="flex justify-between items-center mb-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-black">D{i+1}</div>
                                                            <input
                                                                type="text"
                                                                value={day.title}
                                                                onChange={e => updateListItem('itinerary', i, 'title', e.target.value)}
                                                                className="bg-transparent border-none text-lg font-black text-slate-900 focus:ring-0 p-0 placeholder:text-slate-300"
                                                                placeholder="Headline (e.g. Arrival & Discovery)"
                                                            />
                                                        </div>
                                                        <button onClick={() => removeListItem('itinerary', i)} className="text-slate-300 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    <textarea
                                                        rows="3"
                                                        value={day.description}
                                                        onChange={e => updateListItem('itinerary', i, 'description', e.target.value)}
                                                        className="w-full bg-white/50 border-none rounded-2xl p-4 text-sm font-medium text-slate-600 focus:ring-2 focus:ring-blue-100"
                                                        placeholder="What happens on this day? Describe activities, sightseeing, and stays..."
                                                    />
                                                </div>
                                            ))}
                                            {formData.itinerary.length === 0 && (
                                              <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[40px]">
                                                <Calendar className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                                <p className="text-slate-400 font-bold">No days added to the journey yet.</p>
                                              </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'hotel' && (
                                    <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                                        <div className="flex justify-between items-center bg-blue-50/50 p-6 rounded-[32px] border border-blue-100/50">
                                          <div>
                                            <h4 className="text-sm font-black text-slate-900 uppercase">Manage Accommodations</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tighter">Define stays for the journey duration</p>
                                          </div>
                                          <button onClick={addHotelEntry} className="flex items-center gap-2 text-white font-black text-sm bg-blue-600 px-8 py-4 rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 uppercase tracking-widest">
                                            <Plus className="w-5 h-5" /> Add Stay Entry
                                          </button>
                                        </div>
                                        <div className="space-y-6">
                                            {formData.hotels.map((hotel, i) => (
                                                <div key={i} className="bg-slate-50 rounded-[32px] p-8 border border-slate-100 relative group">
                                                    <button onClick={() => removeListItem('hotels', i)} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Day Range</label>
                                                            <input
                                                                type="text"
                                                                value={hotel.dayRange}
                                                                onChange={e => updateListItem('hotels', i, 'dayRange', e.target.value)}
                                                                className="w-full bg-white border-none rounded-2xl p-3 text-sm font-bold shadow-sm"
                                                                placeholder="e.g. Day 1 - 2"
                                                            />
                                                        </div>
                                                        <div className="space-y-2 lg:col-span-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Hotel Name</label>
                                                            <input
                                                                type="text"
                                                                value={hotel.hotelName}
                                                                onChange={e => updateListItem('hotels', i, 'hotelName', e.target.value)}
                                                                className="w-full bg-white border-none rounded-2xl p-3 text-sm font-bold shadow-sm"
                                                            />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Location</label>
                                                            <input
                                                                type="text"
                                                                value={hotel.location}
                                                                onChange={e => updateListItem('hotels', i, 'location', e.target.value)}
                                                                className="w-full bg-white border-none rounded-2xl p-3 text-sm font-bold shadow-sm"
                                                            />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Room Type</label>
                                                            <select
                                                                value={hotel.roomType}
                                                                onChange={e => updateListItem('hotels', i, 'roomType', e.target.value)}
                                                                className="w-full bg-white border-none rounded-2xl p-3 text-sm font-bold shadow-sm appearance-none cursor-pointer"
                                                            >
                                                                <option>Standard</option>
                                                                <option>Deluxe</option>
                                                                <option>Premium Suite</option>
                                                                <option>Himalayan View</option>
                                                            </select>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Facilities (tags)</label>
                                                            <input
                                                                type="text"
                                                                value={hotel.facilities}
                                                                onChange={e => updateListItem('hotels', i, 'facilities', e.target.value)}
                                                                className="w-full bg-white border-none rounded-2xl p-3 text-sm font-medium shadow-sm"
                                                                placeholder="e.g. WiFi, AC, Breakfast"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="mt-6 space-y-2">
                                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Internal Notes</label>
                                                        <textarea
                                                            rows="2"
                                                            value={hotel.notes}
                                                            onChange={e => updateListItem('hotels', i, 'notes', e.target.value)}
                                                            className="w-full bg-white border-none rounded-2xl p-4 text-sm font-medium shadow-sm"
                                                            placeholder="Add specific details about the stay..."
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                            {formData.hotels.length === 0 && (
                                              <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[40px]">
                                                <Hotel className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                                <p className="text-slate-400 font-bold">No stay details added. Travelers need to know where they stay!</p>
                                              </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'transport' && (
                                    <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Main Transport Type</label>
                                                <select
                                                    value={formData.transportDetails.type}
                                                    onChange={e => setFormData({ ...formData, transportDetails: { ...formData.transportDetails, type: e.target.value } })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold cursor-pointer"
                                                >
                                                    <option>Tourist Bus</option>
                                                    <option>Private Jeep (4x4)</option>
                                                    <option>Cable Car</option>
                                                    <option>Mixed (Multiple)</option>
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Pickup Location</label>
                                                <input
                                                    type="text"
                                                    value={formData.transportDetails.pickup}
                                                    onChange={e => setFormData({ ...formData, transportDetails: { ...formData.transportDetails, pickup: e.target.value } })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold"
                                                    placeholder="e.g. Kathmandu (Gongabu Bus Park)"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Drop Location</label>
                                                <input
                                                    type="text"
                                                    value={formData.transportDetails.drop}
                                                    onChange={e => setFormData({ ...formData, transportDetails: { ...formData.transportDetails, drop: e.target.value } })}
                                                    className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold"
                                                    placeholder="e.g. Pokhara Lakeside"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Transport Notes</label>
                                            <textarea
                                                rows="3"
                                                value={formData.transportDetails.notes}
                                                onChange={e => setFormData({ ...formData, transportDetails: { ...formData.transportDetails, notes: e.target.value } })}
                                                className="w-full bg-slate-50 border-none p-4 rounded-2xl font-medium"
                                                placeholder="Vehicle details, seats, or departure times..."
                                            />
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'pricing' && (
                                    <div className="space-y-12 animate-in slide-in-from-right-4 duration-300 mt-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                            <div className="space-y-6">
                                                <div className="flex items-center gap-3 mb-4">
                                                  <CreditCard className="w-5 h-5 text-blue-600" />
                                                  <h4 className="text-sm font-black text-slate-900 uppercase">Calculate Base Price</h4>
                                                </div>
                                                <div className="grid grid-cols-1 gap-6">
                                                    {[
                                                        { id: 'transportCost', label: 'Transport Component', icon: Bus },
                                                        { id: 'hotelCost', label: 'Accommodation Component', icon: Hotel },
                                                        { id: 'activitiesCost', label: 'Activities Component', icon: Star },
                                                        { id: 'extraCharges', label: 'Operational Charges', icon: Tag },
                                                    ].map(item => (
                                                        <div key={item.id} className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                                              {item.label}
                                                            </label>
                                                            <div className="relative">
                                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-300">Rs.</span>
                                                                <input
                                                                    type="number"
                                                                    value={formData[item.id]}
                                                                    onChange={e => setFormData({ ...formData, [item.id]: e.target.value })}
                                                                    className="w-full bg-slate-50 border-none pl-12 pr-4 py-4 rounded-2xl font-black text-slate-950 transition-all focus:ring-2 focus:ring-blue-600/10"
                                                                />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-8">
                                                <div className="bg-slate-900 rounded-[40px] p-10 text-white shadow-2xl shadow-slate-200 relative overflow-hidden">
                                                    <div className="absolute top-0 right-0 h-40 w-40 bg-blue-600/20 rounded-full blur-3xl -mr-20 -mt-20" />
                                                    <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 mb-6">Aggregate Totals</h4>
                                                    <div className="space-y-6">
                                                        <div className="flex justify-between items-baseline border-b border-white/10 pb-4">
                                                            <span className="text-slate-400 font-bold text-sm">Selling Price</span>
                                                            <span className="text-4xl font-black">Rs. {formData.price.toLocaleString()}</span>
                                                        </div>
                                                        <div className="space-y-2">
                                                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Advance Booking Fee</label>
                                                          <div className="relative">
                                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-white/50">Rs.</span>
                                                            <input
                                                                type="number"
                                                                value={formData.advanceAmount}
                                                                onChange={e => setFormData({ ...formData, advanceAmount: e.target.value })}
                                                                className="w-full bg-white/10 border-none pl-12 pr-4 py-4 rounded-2xl font-black text-white focus:ring-2 focus:ring-blue-500"
                                                            />
                                                          </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="p-6 border border-slate-100 rounded-3xl bg-blue-50/50 flex gap-4">
                                                  <Info className="w-6 h-6 text-blue-600 shrink-0" />
                                                  <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                                                    The selling price is auto-calculated from components to ensure operational margins are maintained. You can manually adjust the advance amount.
                                                  </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeSection === 'settings' && (
                                    <div className="space-y-10 animate-in slide-in-from-right-4 duration-300">
                                        <div className="space-y-4">
                                          <h4 className="text-sm font-black text-slate-950 uppercase tracking-wider">Package Strategy</h4>
                                          <div className="flex gap-4 p-2 bg-slate-50 rounded-3xl w-fit">
                                            {['PREDEFINED', 'CUSTOMIZABLE'].map(type => (
                                              <button 
                                                key={type}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, packageType: type })}
                                                className={`px-6 py-3.5 rounded-2xl text-xs font-black tracking-widest uppercase transition-all ${formData.packageType === type ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                                              >
                                                {type}
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        <div className={`space-y-6 transition-all duration-500 ${formData.packageType === 'CUSTOMIZABLE' ? 'opacity-100' : 'opacity-30 pointer-events-none grayscale'}`}>
                                          <h4 className="text-sm font-black text-slate-950 uppercase tracking-wider flex items-center gap-2">
                                            <Settings className="w-4 h-4" /> Guest Flexibility Flags
                                          </h4>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {[
                                              { id: 'allowHotelUpgrade', label: 'Allow Hotel Upgrades', desc: 'Guests can choose Deluxe/Premium tiers' },
                                              { id: 'allowActivitySelection', label: 'Allow Activity Selection', desc: 'Guests can pick and pay for extra events' },
                                              { id: 'allowTransportChange', label: 'Allow Transport Changes', desc: 'Guests can switch to private vehicles' },
                                            ].map(opt => (
                                              <button 
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, [opt.id]: !formData[opt.id] })}
                                                className={`flex items-center gap-4 p-5 rounded-[24px] border-2 transition-all text-left ${formData[opt.id] ? 'border-blue-600 bg-blue-50/50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
                                              >
                                                <div className={`h-6 w-6 rounded-md flex items-center justify-center transition-all ${formData[opt.id] ? 'bg-blue-600 text-white' : 'bg-slate-100 text-transparent'}`}>
                                                  <CheckCircle2 className="w-4 h-4" />
                                                </div>
                                                <div>
                                                  <p className="text-xs font-black text-slate-900 uppercase tracking-tighter">{opt.label}</p>
                                                  <p className="text-[10px] font-medium text-slate-400">{opt.desc}</p>
                                                </div>
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="px-8 py-6 border-t border-slate-100 bg-slate-50 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0 shadow-[0_-10px_20px_rgba(0,0,0,0.02)]">
                            <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-full border border-slate-200">
                                <div className={`h-2 w-2 rounded-full ${formData.isPublished ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{formData.isPublished ? 'Live on Marketplace' : 'Draft Mode'}</span>
                            </div>
                            <div className="flex gap-4 w-full md:w-auto">
                                <button
                                    onClick={() => handleSubmit(false)}
                                    className="flex-1 md:flex-none px-8 py-4 rounded-2xl font-black text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all border border-slate-200 text-sm tracking-tight"
                                >
                                    Save Draft
                                </button>
                                <button
                                    onClick={() => handleSubmit(true)}
                                    className="flex-1 md:flex-none bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-2xl font-black text-sm tracking-tight transition-all shadow-xl shadow-blue-200 flex items-center justify-center gap-2 group"
                                >
                                    <Eye className="w-4 h-4" />
                                    Publish Package
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
