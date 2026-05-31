export default function GlassPanel({ children, className = "" }) {
  return (
    <div
      className={`rounded-[28px] border border-white/15 bg-white/10 shadow-[0_24px_80px_-30px_rgba(15,23,42,0.8)] backdrop-blur-xl ${className}`}
    >
      {children}
    </div>
  );
}
