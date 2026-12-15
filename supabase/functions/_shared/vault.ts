// Bağlantı anahtarlarını veritabanına yazmadan önce şifreler (AES-GCM).
// Şifreleme anahtarı sunucunun gizli anahtarından türetilir, hiçbir yerde saklanmaz.

async function aes() {
  const root = Deno.env.get("TOKEN_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(root), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(16), info: new TextEncoder().encode("consilia-connections") },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}
export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** owner: "kullanıcı:sağlayıcı". Başka bir satıra kopyalanan şifre açılamaz. */
export async function seal(value: unknown, owner: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(owner) }, await aes(), data);
  return `${b64(iv)}.${b64(new Uint8Array(box))}`;
}
export async function unseal<T>(text: string, owner: string): Promise<T> {
  const [iv, box] = text.split(".").map(unb64);
  const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(owner) }, await aes(), box);
  return JSON.parse(new TextDecoder().decode(data));
}
