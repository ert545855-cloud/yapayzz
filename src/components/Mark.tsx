import { useId } from "react";

// Consilia sembolü: birbirine eğilen iki hilal. Soran ve danışılan.
// Kendi logonuzu kullanmak isterseniz yalnızca bu dosyayı ve public/favicon.svg'yi değiştirin.
const OUTER = "M83.5 21.6A44 44 0 1 0 83.5 78.4A36 36 0 1 1 83.5 21.6Z";
const INNER = "M80.4 39.2A23 23 0 1 0 80.4 64.8A16.5 16.5 0 1 1 80.4 39.2Z";

type State = "still" | "enter" | "thinking" | "idle" | "listening";

/** lit: ışık alan büyük sürüm. Küçük boylarda düz renk kullanılır. */
export function Mark({ size, state = "still", lit }: { size?: number; state?: State; lit?: boolean }) {
  const id = useId();
  return (
    <svg className={`mark mark-${state} ${lit ? "mark-lit" : ""}`} viewBox="-4 -4 108 108" width={size} height={size} aria-hidden="true">
      {lit && (
        <defs>
          <linearGradient id={`${id}a`} gradientUnits="userSpaceOnUse" x1="14" y1="10" x2="72" y2="96">
            <stop offset="0" stopColor="#ffffff" /><stop offset=".38" stopColor="#bfe3df" />
            <stop offset=".75" stopColor="#3f7f86" /><stop offset="1" stopColor="#1c4d56" />
          </linearGradient>
          <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="44" y1="30" x2="76" y2="78">
            <stop offset="0" stopColor="#fbffd6" /><stop offset=".45" stopColor="#e3ee86" /><stop offset="1" stopColor="#8fa545" />
          </linearGradient>
        </defs>
      )}
      <g className="mark-outer"><path d={OUTER} {...(lit && { fill: `url(#${id}a)`, stroke: `url(#${id}a)` })} /></g>
      <g className="mark-inner"><path d={INNER} {...(lit && { fill: `url(#${id}b)`, stroke: `url(#${id}b)` })} /></g>
    </svg>
  );
}

export function Logo() {
  return <span className="logo"><Mark size={30} /><span>Consilia</span></span>;
}
