// Consilia sembolü: birbirine eğilen iki hilal. Soran ve danışılan.
// Kendi logonuzu kullanmak isterseniz yalnızca bu dosyayı ve public/favicon.svg'yi değiştirin.
const OUTER = "M83.5 21.6A44 44 0 1 0 83.5 78.4A36 36 0 1 1 83.5 21.6Z";
const INNER = "M80.4 39.2A23 23 0 1 0 80.4 64.8A16.5 16.5 0 1 1 80.4 39.2Z";

export function Mark({ size, state = "still" }: { size?: number; state?: "still" | "enter" | "thinking" }) {
  return (
    <svg className={`mark mark-${state}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <g className="mark-outer"><path d={OUTER} /></g>
      <g className="mark-inner"><path d={INNER} /></g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <Mark size={30} />
      <span>Consilia</span>
    </span>
  );
}
