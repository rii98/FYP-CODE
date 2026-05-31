import { Link } from "react-router-dom";
import { Navigation, Pagination, Autoplay } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { MapPin, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

export default function DestinationSlider({ items = [] }) {
  return (
    <Swiper
      modules={[Navigation, Pagination, Autoplay]}
      navigation
      pagination={{ clickable: true }}
      autoplay={{ delay: 4200, disableOnInteraction: false }}
      spaceBetween={24}
      breakpoints={{
        0: { slidesPerView: 1.08 },
        768: { slidesPerView: 2.2 },
        1200: { slidesPerView: 3.2 },
      }}
      className="premium-swiper !pb-12"
    >
      {items.map((item, index) => (
        <SwiperSlide key={`${item.name}-${index}`}>
          <motion.div
            whileHover={{ y: -8 }}
            transition={{ duration: 0.25 }}
            className="group overflow-hidden rounded-[30px] border border-white/10 bg-slate-950 shadow-[0_30px_80px_-30px_rgba(15,23,42,0.85)]"
          >
            <div className="relative h-[420px] overflow-hidden">
              <img
                src={item.image}
                alt={item.name}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/30 to-transparent" />
              <div className="absolute inset-x-6 bottom-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                  <MapPin className="h-3.5 w-3.5" />
                  Featured Destination
                </div>
                <h3 className="mt-4 text-3xl font-black text-white">{item.name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-200">{item.description}</p>
                <div className="mt-5 flex items-center justify-between gap-4">
                  <span className="text-sm font-bold uppercase tracking-[0.18em] text-cyan-200">
                    {item.price}
                  </span>
                  <Link
                    to="/packages"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                  >
                    Explore
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}
