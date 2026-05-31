import Reveal from "./Reveal";

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  theme = "dark",
}) {
  const alignment =
    align === "center" ? "mx-auto text-center items-center" : "text-left items-start";
  const titleClass = theme === "light" ? "text-white" : "text-slate-950";
  const descClass = theme === "light" ? "text-slate-200" : "text-slate-600";
  const eyebrowClass =
    theme === "light"
      ? "border-white/15 bg-white/10 text-cyan-100"
      : "border-blue-200 bg-blue-50 text-blue-700";

  return (
    <Reveal className={`flex max-w-3xl flex-col gap-4 ${alignment}`}>
      {eyebrow ? (
        <span className={`inline-flex w-fit rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.28em] ${eyebrowClass}`}>
          {eyebrow}
        </span>
      ) : null}
      <h2 className={`text-4xl font-black tracking-tight md:text-5xl ${titleClass}`}>
        {title}
      </h2>
      {description ? (
        <p className={`text-base leading-8 md:text-lg ${descClass}`}>{description}</p>
      ) : null}
    </Reveal>
  );
}
