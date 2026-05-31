import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Sparkles } from 'lucide-react';
import logoImage from '../../assets/logo.png';

const defaultStats = [
  { label: 'Routes', value: '100+' },
  { label: 'Operators', value: 'Verified' },
  { label: 'Support', value: '24/7' }
];

export default function AuthScene({
  title,
  subtitle,
  children,
  footer,
  heroImage,
  heroEyebrow = 'TravelPort Nepal',
  heroTitle = 'Travel with confidence across Nepal',
  heroCopy = 'Book buses, shape itineraries, and manage every travel detail from one polished account flow.',
  heroQuote = 'The whole journey feels smoother when account access is fast, clear, and trustworthy.',
  heroAuthor,
  heroRole,
  heroStats = defaultStats,
  backTo = '/',
  backLabel = 'Back to home'
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(96,165,250,0.22),_transparent_26%),linear-gradient(135deg,#eaf3ff_0%,#f7fbff_50%,#ffffff_100%)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 top-16 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl" />
        <div className="absolute right-0 top-0 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-sky-200/30 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col lg:flex-row">
        <motion.aside
          initial={{ opacity: 0, x: -28 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="relative hidden lg:flex lg:w-[50%] lg:flex-col lg:justify-between"
        >
          <img src={heroImage} alt={heroTitle} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,0.16)_0%,rgba(2,6,23,0.42)_38%,rgba(2,6,23,0.84)_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.16),transparent_28%)]" />

          <div className="relative z-10 px-8 pt-8">
            <Link to={backTo} className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/15">
              <img src={logoImage} alt="TravelPort Logo" className="h-8 w-8 rounded-full bg-white object-contain p-1" />
              TravelPort Nepal
            </Link>
          </div>

          <div className="relative z-10 flex-1 px-8 py-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.65 }}
              className="max-w-2xl"
            >
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-100 drop-shadow-[0_2px_10px_rgba(15,23,42,0.55)]">
                <Sparkles className="h-3.5 w-3.5" />
                {heroEyebrow}
              </p>
              <h1 className="mt-6 max-w-[12ch] font-serif text-5xl font-semibold leading-[0.98] text-white drop-shadow-[0_10px_30px_rgba(2,6,23,0.7)] xl:text-6xl">
                {heroTitle}
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-slate-100 drop-shadow-[0_4px_16px_rgba(2,6,23,0.75)] xl:text-lg">
                {heroCopy}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.7 }}
              className="mt-10 grid max-w-2xl gap-4 md:grid-cols-3"
            >
              {heroStats.map((stat) => (
                <div key={stat.label} className="text-white">
                  <div className="text-3xl font-black drop-shadow-[0_8px_22px_rgba(15,23,42,0.7)]">{stat.value}</div>
                  <div className="mt-2 text-xs uppercase tracking-[0.18em] text-blue-100/95 drop-shadow-[0_2px_10px_rgba(15,23,42,0.6)]">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.75 }}
            className="relative z-10 px-8 pb-8"
          >
            <div className="max-w-xl text-white">
              <p className="text-3xl font-semibold leading-tight text-white drop-shadow-[0_10px_30px_rgba(2,6,23,0.7)]">&ldquo;{heroQuote}&rdquo;</p>
              {heroAuthor ? <p className="mt-5 text-lg font-semibold text-white">{heroAuthor}</p> : null}
              {heroRole ? <p className="text-sm text-blue-100/90">{heroRole}</p> : null}
            </div>
          </motion.div>
        </motion.aside>

        <section className="relative flex min-h-screen flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:px-12 xl:px-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="w-full max-w-[680px]"
          >
            <div className="rounded-[40px] border border-white/90 bg-white/96 p-6 shadow-[0_36px_90px_-42px_rgba(37,99,235,0.28)] backdrop-blur-2xl sm:p-8 md:p-10 lg:p-12">
              <div className="mb-8 flex items-center justify-start gap-4">
                <Link to={backTo} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-white hover:text-blue-700">
                  <ArrowLeft className="h-4 w-4" />
                  {backLabel}
                </Link>
              </div>

              <div className="mb-8 max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.26em] text-blue-700">Secure account access</p>
                <h2 className="mt-4 font-serif text-4xl font-semibold leading-[0.98] text-slate-950 sm:text-5xl">{title}</h2>
                {subtitle ? <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600">{subtitle}</p> : null}
              </div>

              <div className="rounded-[30px] bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-1">
                <div className="rounded-[28px] border border-slate-100 bg-white px-4 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] sm:px-5 sm:py-6">
                  {children}
                </div>
              </div>

              {footer ? <div className="mt-8 text-center text-sm text-slate-600">{footer}</div> : null}
            </div>
          </motion.div>
        </section>
      </div>
    </div>
  );
}
