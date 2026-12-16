// Eklentilerin gerçek logoları (simple-icons). Yalnızca ilgili hizmeti belirtmek için kullanılır.
import { siAirtable, siArxiv, siBitcoin, siGithub, siGmail, siGooglecalendar, siGoogledrive, siLinear, siNotion, siStackoverflow, siTodoist, siWikipedia } from "simple-icons";
import { Icon, type IconName } from "./Icon.tsx";

const LOGOS: Record<string, { path: string; hex: string }> = {
  gmail: siGmail, google: siGmail, takvim: siGooglecalendar, drive: siGoogledrive, notion: siNotion, github: siGithub, todoist: siTodoist,
  airtable: siAirtable, linear: siLinear, vikipedi: siWikipedia, makale: siArxiv, stackoverflow: siStackoverflow, kripto: siBitcoin,
};
const PLAIN: Record<string, IconName> = { web: "globe", haber: "news", hava: "cloud", doviz: "coins", baglanti: "link" };

export function Brand({ id, size = 22 }: { id: string; size?: number }) {
  const logo = LOGOS[id];
  return (
    <span className="brand" style={{ width: size + 12, height: size + 12 }} aria-hidden="true">
      {logo ? <svg viewBox="0 0 24 24" width={size} height={size} fill={`#${logo.hex}`}><path d={logo.path} /></svg> : <Icon name={PLAIN[id] ?? "plug"} size={size} />}
    </span>
  );
}
