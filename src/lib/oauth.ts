// Google'dan dönüşte adres çubuğundaki tek kullanımlık kodu alır ve adresi temizler.
// Supabase istemcisinden önce çalışmalıdır; o da adresi okur.
function take() {
  const p = new URLSearchParams(location.search);
  const state = p.get("state");
  if (!state || !(p.get("code") || p.get("error"))) return null;
  history.replaceState(null, "", location.pathname + location.hash);
  return { state, code: p.get("code") ?? "", denied: !p.get("code") };
}
let pending = take();
export const takeGoogleReturn = () => { const x = pending; pending = null; return x; };
