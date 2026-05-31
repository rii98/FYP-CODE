import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

export default function PremiumCTA({
  eyebrow,
  title,
  description,
  primaryLabel,
  primaryTo,
  secondaryLabel,
  secondaryTo,
}) {
  return (
    <Reveal className="relative overflow-hidden rounded-[36px] bg-[linear-gradient(135deg,#082f49_0%,#1d4ed8_45%,#0f172a_100%)] px-8 py-12 text-white shadow-[0_30px_100px_-30px_rgba(30,64,175,0.65)] md:px-14 md:py-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.18),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(34,211,238,0.24),_transparent_24%)]" />
      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          {eyebrow ? (
            <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.26em] text-cyan-100">
              {eyebrow}
            </div>
          ) : null}
          <h3 className="mt-5 text-4xl font-black tracking-tight md:text-5xl">{title}</h3>
          <p className="mt-5 max-w-2xl text-base leading-8 text-blue-100 md:text-lg">{description}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          {primaryTo ? (
            <Link
              to={primaryTo}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-4 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:bg-blue-50"
            >
              {primaryLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
          {secondaryTo ? (
            <Link
              to={secondaryTo}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-4 text-sm font-bold text-white transition hover:bg-white/15"
            >
              {secondaryLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </Reveal>
  );
}
