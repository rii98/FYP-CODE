import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  ArrowLeft, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Hotel, 
  MapPin, 
  Share2, 
  Star, 
  TrendingUp, 
  Wallet,
  Bus,
  ShieldCheck,
  ChevronRight,
  Phone,
  MessageSquare,
  Info,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Ticket
} from "lucide-react";
import { packagesAPI } from "../utils/api";
import { resolveAdvanceAmount } from "../utils/packagePricing";
import { CITY_IMAGE_MAP } from "../data/siteContent";
import Reveal from "../components/ui/Reveal";
import { toast } from "react-toastify";

const toDisplayText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    return value.title || value.description || value.name || "";
  }
  return "";
};

export default function PackageDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedDays, setExpandedDays] = useState({ 0: true }); // Expand first day by default
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);

  const REVIEWS_PER_PAGE = 3;
  const totalReviewPages = Math.ceil(reviews.length / REVIEWS_PER_PAGE);
  const paginatedReviews = useMemo(() => {
    return reviews.slice((reviewPage - 1) * REVIEWS_PER_PAGE, reviewPage * REVIEWS_PER_PAGE);
  }, [reviews, reviewPage]);
  
  // Optional Upgrades state
  const [upgrades, setUpgrades] = useState({
    hotel: false,
    activity: false
  });

  useEffect(() => {
    const fetchPackageAndReviews = async () => {
      try {
        const response = await packagesAPI.getById(id);
        if (response.success) {
          setPkg(response.data);
        } else {
          toast.error("Package not found");
          navigate("/packages");
          return;
        }

        const reviewsRes = await fetch(`https://fyp-code-backend.onrender.com/api/reviews/package/${id}`);
        const reviewsData = await reviewsRes.json();
        if (reviewsData.success) {
          setReviews(reviewsData.data?.reviews || []);
        }
      } catch (error) {
        console.error("Error fetching package details & reviews:", error);
        toast.error("Error loading package details");
      } finally {
        setLoading(false);
      }
    };
    fetchPackageAndReviews();
  }, [id, navigate]);

  // Structured Data Parsing
  const parsedData = useMemo(() => {
    if (!pkg) return null;
    const parse = (val) => {
      if (!val) return [];
      if (Array.isArray(val)) return val;
      try { return JSON.parse(val); } catch(e) { return []; }
    };

    const itinerary = parse(pkg.itinerary).map((day, index) => {
      if (typeof day === "string") return { title: `Day ${index + 1}`, description: day };
      return {
        title: toDisplayText(day?.title) || `Day ${index + 1}`,
        description: toDisplayText(day?.description)
      };
    });
    const includes = parse(pkg.includes).map(toDisplayText).filter(Boolean);
    const highlights = parse(pkg.highlights).map(toDisplayText).filter(Boolean);

    return {
      itinerary,
      hotels: parse(pkg.hotels),
      includes,
      highlights
    };
  }, [pkg]);

  // Price Calculation
  const priceMath = useMemo(() => {
    if (!pkg) return { total: 0, advance: 0, balance: 0 };
    let total = Number(pkg.price || 0);
    if (upgrades.hotel) total += 5000; // Mock upgrade price
    if (upgrades.activity) total += 2500; // Mock activity price
    
    const advance = resolveAdvanceAmount(pkg, total);
    return {
      total,
      advance,
      balance: total - advance
    };
  }, [pkg, upgrades]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  const toggleDay = (idx) => {
    setExpandedDays(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleBooking = (mode = "direct") => {
    navigate("/package-plan", {
      state: {
        packageData: {
          ...pkg,
          ...parsedData,
          price: priceMath.total // Pass updated price if upgrades chosen
        },
        mode
      }
    });
  };

  const bannerImage = pkg.image?.startsWith("http") 
    ? pkg.image 
    : pkg.image 
    ? `http://localhost:5001${pkg.image}` 
    : CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
  const safeDescription = toDisplayText(pkg.description);

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900">
      {/* Hero Header */}
      <section className="relative h-[60vh] w-full overflow-hidden">
        <img 
          src={bannerImage} 
          alt={pkg.title} 
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-transparent" />
        
        <div className="absolute top-8 left-8">
           <Link 
             to="/packages"
             className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
           >
             <ArrowLeft className="h-5 w-5" />
           </Link>
        </div>

        <div className="absolute bottom-12 left-0 w-full px-6 md:px-16">
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-600/90 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white backdrop-blur-sm shadow-xl shadow-blue-900/20">
                <MapPin className="h-3 w-3" />
                {pkg.location} Journey
              </div>
              <h1 className="mt-4 text-4xl font-black text-white md:text-7xl tracking-tight">{pkg.title}</h1>
              <div className="mt-8 flex flex-wrap items-center gap-8 text-white/90">
                <div className="flex items-center gap-2.5"><Clock className="h-5 w-5 text-blue-400" /> <span className="font-bold text-lg">{pkg.duration}</span></div>
                <div className="flex items-center gap-2.5"><Star className="h-5 w-5 fill-amber-400 text-amber-400" /> <span className="font-bold text-lg">{pkg.rating} <span className="text-white/50 text-sm font-medium">({pkg.reviews} Reviews)</span></span></div>
                <div className="flex items-center gap-2.5"><TrendingUp className="h-5 w-5 text-emerald-400" /> <span className="font-bold text-lg uppercase tracking-tight">Highly Recommended</span></div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section className="mx-auto -mt-12 max-w-7xl px-4 md:px-12 pb-24 relative z-10">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          
          <div className="space-y-12">
            {/* Overview Section */}
            <div className="rounded-[44px] bg-white p-10 shadow-xl shadow-slate-200/40 border border-slate-100">
              <h2 className="text-3xl font-black text-slate-950 tracking-tight">Package Overview</h2>
              <p className="mt-6 text-lg leading-relaxed text-slate-600 font-medium">
                {safeDescription}
              </p>

              <div className="mt-12 space-y-10">
                <div className="space-y-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Inclusive Amenities
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {parsedData.includes.map((item, i) => (
                      <span key={i} className="bg-emerald-50 text-emerald-700 px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-tight border border-emerald-100/50">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-500" /> Trip Highlights
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {parsedData.highlights.map((item, i) => (
                      <span key={i} className="bg-violet-50 text-violet-700 px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-tight border border-violet-100/50">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Itinerary Timeline */}
            <div className="rounded-[44px] bg-white p-10 shadow-xl shadow-slate-200/40 border border-slate-100">
               <div className="flex items-center justify-between mb-12">
                 <h2 className="text-3xl font-black text-slate-950 tracking-tight">Expedition Itinerary</h2>
                 <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-widest">
                   <Calendar className="h-4 w-4" /> Planned Journey
                 </div>
               </div>
               
               <div className="space-y-4 relative before:absolute before:left-[21px] before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-100">
                 {parsedData.itinerary.map((day, idx) => (
                   <div key={idx} className="relative pl-14">
                      {/* Timeline Node */}
                      <div className={`absolute left-0 top-1 h-[44px] w-[44px] rounded-full border-4 border-white shadow-lg flex items-center justify-center text-white transition-all ${expandedDays[idx] ? 'bg-blue-600 scale-110' : 'bg-slate-200'}`}>
                        <span className="text-[10px] font-black uppercase">D{idx+1}</span>
                      </div>
                      
                      <div className={`rounded-3xl transition-all border ${expandedDays[idx] ? 'bg-white border-blue-100 shadow-lg shadow-blue-500/5 p-6' : 'bg-slate-50 border-transparent p-4 cursor-pointer hover:bg-slate-100'}`}
                           onClick={() => !expandedDays[idx] && toggleDay(idx)}>
                        <div className="flex justify-between items-center" onClick={(e) => { e.stopPropagation(); toggleDay(idx); }}>
                          <h3 className={`text-xl font-black transition-colors ${expandedDays[idx] ? 'text-blue-600' : 'text-slate-900'}`}>{day.title}</h3>
                          <button className="text-slate-400">
                            {expandedDays[idx] ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                          </button>
                        </div>
                        
                        {expandedDays[idx] && (
                          <p className="mt-4 text-base leading-relaxed text-slate-600 font-medium animate-in fade-in slide-in-from-top-2 duration-300">
                            {day.description}
                          </p>
                        )}
                      </div>
                   </div>
                 ))}
               </div>
            </div>

            {/* Accommodation Setup */}
            <div className="rounded-[44px] bg-white p-10 shadow-xl shadow-slate-200/40 border border-slate-100">
               <h2 className="text-3xl font-black text-slate-950 tracking-tight flex items-center gap-4">
                 Stay Arrangements
               </h2>
               <div className="mt-10 grid gap-6">
                  {parsedData.hotels.map((hotel, i) => (
                    <div key={i} className="group overflow-hidden rounded-[32px] border border-slate-100 bg-slate-50 transition-all hover:bg-white hover:shadow-xl hover:border-blue-100 p-8 flex flex-col md:flex-row gap-8">
                       <div className="h-20 w-20 rounded-2xl bg-blue-600 text-white flex flex-col items-center justify-center shrink-0 shadow-lg shadow-blue-200">
                          <span className="text-[10px] font-black uppercase text-blue-100">Stay</span>
                          <span className="text-xs font-black">{hotel.dayRange}</span>
                       </div>
                       <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                               <div className="flex items-center gap-2 mb-2">
                                 <h4 className="text-2xl font-black text-slate-950 group-hover:text-blue-600 transition-colors uppercase tracking-tight">{hotel.hotelName}</h4>
                                 <span className="bg-slate-200 text-slate-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight">{hotel.roomType}</span>
                               </div>
                               <p className="text-sm font-bold text-slate-400 flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {hotel.location}</p>
                            </div>
                          </div>
                          <div className="mt-6 flex flex-wrap gap-2">
                             {hotel.facilities?.split(',').map((tag, idx) => (
                               <span key={idx} className="bg-white px-4 py-2 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-tight border border-slate-200/50 shadow-sm">
                                 {tag.trim()}
                               </span>
                             ))}
                          </div>
                          {hotel.notes && (
                            <p className="mt-6 text-sm italic font-medium text-slate-500 border-l-2 border-blue-200 pl-4">
                              "{hotel.notes}"
                            </p>
                          )}
                       </div>
                    </div>
                  ))}
               </div>
            </div>

            {/* Optional Upgrades */}
            {(pkg.allowHotelUpgrade || pkg.allowActivitySelection) && (
              <div className="rounded-[44px] bg-slate-900 p-10 shadow-2xl text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 h-64 w-64 bg-blue-600 opacity-20 blur-[100px] -mr-32 -mt-32" />
                <h2 className="text-3xl font-black tracking-tight flex items-center gap-3">
                  <Sparkles className="h-8 w-8 text-blue-400" />
                  Elevate Your Experience
                </h2>
                <p className="mt-3 text-slate-400 font-bold uppercase tracking-widest text-xs">Optional add-ons for your predefined journey</p>
                
                <div className="mt-10 grid gap-4 sm:grid-cols-2">
                  {pkg.allowHotelUpgrade && (
                    <button 
                      onClick={() => setUpgrades(p => ({ ...p, hotel: !p.hotel }))}
                      className={`flex items-center justify-between p-6 rounded-[28px] border-2 transition-all text-left ${upgrades.hotel ? 'bg-blue-600 border-blue-500 shadow-lg shadow-blue-500/20' : 'bg-white/10 border-white/5 hover:bg-white/15'}`}>
                      <div className="flex items-center gap-4">
                        <Hotel className="h-6 w-6 text-blue-400" />
                        <div>
                          <p className="text-sm font-black uppercase tracking-tighter">Premium Stay</p>
                          <p className="text-[11px] font-bold text-slate-300">Upgrade to 4-Star Suites</p>
                        </div>
                      </div>
                      <span className="text-xs font-black">+Rs. 5,000</span>
                    </button>
                  )}
                  {pkg.allowActivitySelection && (
                    <button 
                      onClick={() => setUpgrades(p => ({ ...p, activity: !p.activity }))}
                      className={`flex items-center justify-between p-6 rounded-[28px] border-2 transition-all text-left ${upgrades.activity ? 'bg-blue-600 border-blue-500 shadow-lg shadow-blue-500/20' : 'bg-white/10 border-white/5 hover:bg-white/15'}`}>
                      <div className="flex items-center gap-4">
                        <Ticket className="h-6 w-6 text-emerald-400" />
                        <div>
                          <p className="text-sm font-black uppercase tracking-tighter">Extra Events</p>
                          <p className="text-[11px] font-bold text-slate-300">Entrance & Special Guide</p>
                        </div>
                      </div>
                      <span className="text-xs font-black">+Rs. 2,500</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Traveler Reviews Section */}
            <div className="rounded-[44px] bg-white p-10 shadow-xl shadow-slate-200/40 border border-slate-100">
               <div className="flex items-center justify-between mb-10">
                  <h2 className="text-3xl font-black text-slate-950 tracking-tight">Traveler Reviews</h2>
                  <div className="flex items-center gap-2 bg-amber-50 text-amber-700 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-widest">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {pkg.rating} ({pkg.reviews} Reviews)
                  </div>
               </div>

                {reviews.length === 0 ? (
                  <div className="text-center py-10 rounded-[32px] bg-slate-50 border border-dashed border-slate-200">
                    <MessageSquare className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-500">No reviews yet for this package.</p>
                    <p className="text-xs text-slate-400 mt-1 font-medium">Only verified travelers who completed this package can submit reviews.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {paginatedReviews.map((review) => (
                      <div key={review.id} className="p-6 rounded-[28px] bg-slate-50 border border-slate-100 hover:shadow-md transition animate-fadeIn">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                              {review.user?.name ? review.user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2) : 'U'}
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{review.user?.name || 'Verified Traveler'}</h4>
                              <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{new Date(review.createdAt).toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star key={star} className={`h-4 w-4 ${star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                            ))}
                          </div>
                        </div>
                        <p className="mt-4 text-sm font-semibold text-slate-600 leading-relaxed italic pl-2 border-l-2 border-slate-200">
                          "{review.reviewText}"
                        </p>
                      </div>
                    ))}

                    {/* Reviews Pagination Controls */}
                    {totalReviewPages > 1 && (
                      <div className="flex justify-center items-center gap-2 mt-8">
                        <button
                          onClick={() => setReviewPage(p => Math.max(1, p - 1))}
                          disabled={reviewPage === 1}
                          className={`h-9 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center border cursor-pointer ${
                            reviewPage === 1
                              ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                              : 'bg-white text-slate-700 hover:bg-blue-50 border-slate-200 hover:text-blue-600 shadow-sm'
                          }`}
                        >
                          Prev
                        </button>
                        {Array.from({ length: totalReviewPages }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            onClick={() => setReviewPage(page)}
                            className={`h-9 w-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                              reviewPage === page
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 hover:text-blue-600 shadow-sm'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          onClick={() => setReviewPage(p => Math.min(totalReviewPages, p + 1))}
                          disabled={reviewPage === totalReviewPages}
                          className={`h-9 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center border cursor-pointer ${
                            reviewPage === totalReviewPages
                              ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                              : 'bg-white text-slate-700 hover:bg-blue-50 border-slate-200 hover:text-blue-600 shadow-sm'
                          }`}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>

          {/* Booking Sidebar - Sticky */}
          <aside className="lg:sticky lg:top-24 h-fit">
             <div className="rounded-[48px] border border-blue-100 bg-white p-10 shadow-2xl shadow-blue-200/50 overflow-hidden relative group">
                <div className="absolute top-0 right-0 h-40 w-40 bg-blue-600/5 rounded-full -mr-20 -mt-20 group-hover:bg-blue-600/10 transition-colors" />
                
                <div className="flex justify-between items-center mb-10">
                  <p className="text-xs font-black uppercase tracking-[0.24em] text-slate-400 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-blue-600" /> Secure Booking
                  </p>
                  <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${pkg.packageType === 'CUSTOMIZABLE' ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'}`}>
                    {pkg.packageType}
                  </span>
                </div>

                <div className="space-y-2">
                   <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Reserved Package Price</div>
                   <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-black text-slate-950 tracking-tighter">Rs. {priceMath.total.toLocaleString()}</span>
                      <span className="text-sm font-medium text-slate-400">/ travelers</span>
                   </div>
                   {pkg.originalPrice && pkg.originalPrice > priceMath.total && (
                     <div className="text-lg text-slate-400 line-through font-bold">Rs. {pkg.originalPrice.toLocaleString()}</div>
                   )}
                </div>

                {/* Pricing Breakdown */}
                <div className="mt-10 p-6 rounded-[32px] bg-slate-50 border border-slate-100 space-y-4">
                   <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-tight">Advance Payment</span>
                      <span className="text-lg font-black text-blue-600">Rs. {priceMath.advance.toLocaleString()}</span>
                   </div>
                   <div className="flex justify-between items-center border-t border-slate-200/60 pt-4">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-tight">Balance Due at Arrival</span>
                      <span className="text-sm font-black text-slate-900">Rs. {priceMath.balance.toLocaleString()}</span>
                   </div>
                </div>

                <div className="mt-10 space-y-4">
                   <div className="flex items-start gap-4 p-5 rounded-3xl bg-blue-50/50 border border-blue-100/40">
                      <Wallet className="h-6 w-6 text-blue-600 shrink-0" />
                      <div>
                        <p className="text-xs font-black uppercase text-blue-800 tracking-tight">Flexible Payment</p>
                        <p className="text-[11px] font-bold text-slate-500 leading-relaxed mt-1">Due to package variability, only advance payment is required to confirm booking.</p>
                      </div>
                   </div>
                </div>

                <div className="mt-10 space-y-4">
                   <button 
                     onClick={() => handleBooking("direct")}
                     className="flex w-full items-center justify-center gap-3 rounded-[28px] bg-blue-600 py-6 text-lg font-black text-white shadow-xl shadow-blue-200 transition-all hover:bg-blue-700 hover:-translate-y-1 active:scale-95"
                   >
                     Book Now
                     <ChevronRight className="h-5 w-5" />
                   </button>
                   
                   {pkg.packageType === "CUSTOMIZABLE" && (
                     <button 
                       onClick={() => handleBooking("customize")}
                       className="flex w-full items-center justify-center gap-3 rounded-[28px] border-2 border-slate-100 bg-white py-6 text-lg font-black text-slate-900 transition-all hover:bg-slate-50 hover:border-slate-200 active:scale-95"
                     >
                       Customize Package
                     </button>
                   )}
                </div>

                <p className="mt-8 text-center text-[10px] font-bold text-slate-400 leading-relaxed uppercase tracking-widest">
                  Instant confirmation after advance payment <br/>
                  Cancellation protection included
                </p>
             </div>

             {/* Support Card */}
             <div className="mt-8 rounded-[40px] bg-slate-900 p-8 text-white relative overflow-hidden group">
                <div className="absolute bottom-0 right-0 h-32 w-32 bg-blue-600 opacity-10 rounded-full blur-2xl group-hover:opacity-20 transition-opacity" />
                <h4 className="font-extrabold text-xl tracking-tight mb-2">Expert Consultation</h4>
                <p className="text-sm text-slate-400 mb-8 leading-relaxed font-medium">Need clarifications on this route? Our planners are available 24/7 for you.</p>
                <div className="space-y-3">
                  <a href="tel:+9779876543210" className="flex items-center gap-3 w-full bg-white/10 hover:bg-white/20 p-4 rounded-2xl transition-all border border-white/5">
                    <Phone className="h-4 w-4 text-blue-400" />
                    <span className="text-sm font-bold">+977 9876543210</span>
                  </a>
                  <button onClick={() => navigate('/contact')} className="flex items-center justify-between w-full bg-blue-600 hover:bg-blue-700 p-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40">
                    <span className="flex items-center gap-3 text-sm font-bold">
                       <MessageSquare className="h-4 w-4" /> Chat with Planner
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
             </div>
          </aside>
        </div>
      </section>

      {/* Trust Badges */}
      <section className="mx-auto max-w-7xl px-6 pb-24 text-center">
          <div className="inline-flex items-center gap-12 p-8 bg-white rounded-[40px] shadow-sm border border-slate-100 grayscale opacity-40 hover:grayscale-0 hover:opacity-100 transition-all">
             <span className="text-lg font-black tracking-tighter">eSewa Verified</span>
             <span className="text-lg font-black tracking-tighter">TravelPort Secure</span>
          </div>
      </section>
    </div>
  );
}
