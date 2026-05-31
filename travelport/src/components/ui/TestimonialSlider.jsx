import { Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { Quote, Star } from "lucide-react";
import "swiper/css";
import "swiper/css/pagination";

export default function TestimonialSlider({ testimonials = [] }) {
  return (
    <Swiper
      modules={[Autoplay, Pagination]}
      autoplay={{ delay: 4500, disableOnInteraction: false }}
      pagination={{ clickable: true }}
      spaceBetween={24}
      breakpoints={{
        0: { slidesPerView: 1 },
        1024: { slidesPerView: 2.2 },
      }}
      className="premium-swiper !pb-12"
    >
      {testimonials.map((item) => (
        <SwiperSlide key={item.name}>
          <div className="h-full rounded-[28px] border border-blue-100 bg-white p-8 shadow-[0_24px_80px_-40px_rgba(37,99,235,0.5)]">
            <div className="flex items-center justify-between">
              <Quote className="h-10 w-10 text-blue-200" />
              <div className="flex items-center gap-1 text-amber-400">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="h-4 w-4 fill-current" />
                ))}
              </div>
            </div>
            <p className="mt-6 text-lg leading-8 text-slate-700">{item.quote}</p>
            <div className="mt-8 flex items-center gap-4">
              <img
                src={item.avatar}
                alt={item.name}
                className="h-14 w-14 rounded-full object-cover"
              />
              <div>
                <div className="font-bold text-slate-900">{item.name}</div>
                <div className="text-sm text-slate-500">{item.role}</div>
              </div>
            </div>
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}
