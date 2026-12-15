import { takeGoogleReturn } from "./oauth.ts"; // ilk sırada kalmalı
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_ONLY, SUPABASE_KEY, SUPABASE_URL } from "../config.ts";
import { pickSkill, SKILLS } from "../../supabase/functions/_shared/skills.ts";
import { demoReply } from "./demo.ts";
export { takeGoogleReturn };

export type Mode = "hizli" | "derin";
export interface Conversation { id: string; title: string; updated_at: string }
export interface Meta { skill?: string; sources?: { id: string; name: string; ok: boolean; note?: string }[] }
export interface Message { id: string; role: "user" | "assistant"; content: string; meta?: Meta }
export interface OwnSkill { id: string; name: string; description: string; instructions: string }
export interface Settings { look?: unknown; about?: string; style?: string; skillsOff?: string[] }
export interface Profile { name: string; email: string; settings: Settings }
export interface Connections { ready: { google: boolean; notion: boolean }; connected: { provider: string; account: string }[] }
export interface SendOptions { mode: Mode; skill?: string; sources: string[]; regenerate?: boolean }

/** Ekranların ihtiyaç duyduğu her şey. Gerçek ve demo sürümü aynı arayüzü uygular. */
export interface Backend {
  demo: boolean;
  profile(): Promise<Profile>;
  saveProfile(change: { name?: string; settings?: Settings }): Promise<void>;
  usedToday(): Promise<number>;
  conversations(): Promise<Conversation[]>;
  messages(conversationId: string): Promise<Message[]>;
  create(title: string): Promise<Conversation>;
  retitle(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  removeAll(): Promise<void>;
  skills(): Promise<OwnSkill[]>;
  saveSkill(skill: Omit<OwnSkill, "id"> & { id?: string }): Promise<OwnSkill>;
  removeSkill(id: string): Promise<void>;
  connections(): Promise<Connections>;
  /** action: google_start, google_finish, notion_connect, disconnect */
  connect(action: string, data?: Record<string, string>): Promise<{ url?: string }>;
  send(id: string, content: string, options: SendOptions, onText: (full: string) => void, signal: AbortSignal): Promise<Meta>;
}

export const supabase: SupabaseClient | null = DEMO_ONLY ? null : createClient(SUPABASE_URL, SUPABASE_KEY);

const check = (error: { message: string } | null, message: string) => {
  if (error) {
    console.error(error.message);
    throw new Error(message);
  }
};

export function supabaseBackend(db: SupabaseClient, user: { id: string; email?: string }): Backend {
  const call = async (name: string, body: unknown, signal?: AbortSignal) => {
    const { data } = await db.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify(body),
      signal,
    }).catch((e) => {
      if (signal?.aborted) throw e;
      throw new Error("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
    });
    if (!res.ok) {
      const error = await res.json().catch(() => null);
      throw new Error(error?.error ?? "İşlem tamamlanamadı. Yeniden deneyin.");
    }
    return res;
  };
  return {
    demo: false,
    async profile() {
      const { data, error } = await db.from("profiles").select("full_name, settings").eq("id", user.id).maybeSingle();
      check(error, "Ayarlar yüklenemedi. Sayfayı yenileyin.");
      return { name: data?.full_name ?? "", email: user.email ?? "", settings: data?.settings ?? {} };
    },
    async saveProfile({ name, settings }) {
      const change = { ...(name !== undefined && { full_name: name }), ...(settings && { settings }) };
      const { error } = await db.from("profiles").update(change).eq("id", user.id);
      check(error, "Ayarlar kaydedilemedi. Yeniden deneyin.");
    },
    async usedToday() {
      const { data } = await db.from("usage_daily").select("count").eq("user_id", user.id).eq("day", new Date().toISOString().slice(0, 10)).maybeSingle();
      return data?.count ?? 0;
    },
    async conversations() {
      const { data, error } = await db.from("conversations").select("id, title, updated_at")
        .order("updated_at", { ascending: false }).limit(200);
      check(error, "Sohbetler yüklenemedi. Sayfayı yenileyin.");
      return data ?? [];
    },
    async messages(id) {
      const { data, error } = await db.from("messages").select("id, role, content, meta")
        .eq("conversation_id", id).order("created_at").limit(500);
      check(error, "Mesajlar yüklenemedi. Sohbeti yeniden açın.");
      return (data ?? []) as Message[];
    },
    async create(title) {
      const { data, error } = await db.from("conversations").insert({ title }).select("id, title, updated_at").single();
      check(error, "Sohbet açılamadı. Bağlantınızı kontrol edip yeniden deneyin.");
      return data as Conversation;
    },
    async retitle(id, title) {
      const { error } = await db.from("conversations").update({ title }).eq("id", id);
      check(error, "Başlık değiştirilemedi. Yeniden deneyin.");
    },
    async remove(id) {
      const { error } = await db.from("conversations").delete().eq("id", id);
      check(error, "Sohbet silinemedi. Yeniden deneyin.");
    },
    async removeAll() {
      const { error } = await db.from("conversations").delete().eq("user_id", user.id);
      check(error, "Sohbetler silinemedi. Yeniden deneyin.");
    },
    async skills() {
      const { data, error } = await db.from("skills").select("id, name, description, instructions").order("created_at");
      check(error, "Beceriler yüklenemedi. Sayfayı yenileyin.");
      return data ?? [];
    },
    async saveSkill({ id, ...skill }) {
      const query = id ? db.from("skills").update(skill).eq("id", id) : db.from("skills").insert(skill);
      const { data, error } = await query.select("id, name, description, instructions").single();
      check(error, error?.message.includes("beceri_siniri") ? "En fazla 30 beceri ekleyebilirsiniz. Önce birini silin." : "Beceri kaydedilemedi. Yeniden deneyin.");
      return data as OwnSkill;
    },
    async removeSkill(id) {
      const { error } = await db.from("skills").delete().eq("id", id);
      check(error, "Beceri silinemedi. Yeniden deneyin.");
    },
    connections: async () => (await call("connections", { action: "status" })).json(),
    connect: async (action, data = {}) => (await call("connections", { action, ...data })).json(),
    async send(id, content, { mode, skill, sources, regenerate }, onText, signal) {
      const res = await call("chat", { conversation_id: id, content, mode, skill, sources, regenerate }, signal);
      if (!res.body) throw new Error("Yanıt alınamadı. Yeniden deneyin.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += value;
        onText(full);
      }
      if (!full) throw new Error("Boş yanıt geldi. Yeniden deneyin.");
      try { return JSON.parse(decodeURIComponent(res.headers.get("x-consilia-meta") ?? "%7B%7D")); } catch { return {}; }
    },
  };
}

/** Hesapsız gezinti. Veriler yalnızca bellekte durur, sayfa yenilenince silinir. */
export function demoBackend(): Backend {
  let me: Profile = { name: "Misafir", email: "Hesapsız gezinti", settings: {} };
  let list: Conversation[] = [];
  let own: OwnSkill[] = [];
  let used = 0;
  const store = new Map<string, Message[]>();
  const id = () => crypto.randomUUID();
  const reply = (q: string, skillId?: string) => {
    const skill = SKILLS.find((s) => s.id === skillId) ?? pickSkill(q);
    return { text: demoReply(skill?.id), meta: skill ? { skill: skill.name } : {} };
  };
  const seed = (title: string, question: string, hoursAgo: number) => {
    const c = { id: id(), title, updated_at: new Date(Date.now() - hoursAgo * 36e5).toISOString() };
    const r = reply(question);
    list.push(c);
    store.set(c.id, [{ id: id(), role: "user", content: question }, { id: id(), role: "assistant", content: r.text, meta: r.meta }]);
  };
  seed("Satış grafiği", "Grafik çiz: Ocak 120, Şubat 150, Mart 135, Nisan 180 satış", 2);
  seed("Tanıtım sunumu", "Kafe için kısa bir tanıtım sunumu yap", 30);
  seed("Aylık bütçe tablosu", "Aylık ev bütçesi için takip tablosu hazırla", 120);
  return {
    demo: true,
    profile: async () => me,
    saveProfile: async ({ name, settings }) => { me = { ...me, ...(name !== undefined && { name }), ...(settings && { settings }) }; },
    usedToday: async () => used,
    conversations: async () => [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    messages: async (c) => [...(store.get(c) ?? [])],
    async create(title) {
      const c = { id: id(), title, updated_at: new Date().toISOString() };
      list.push(c);
      store.set(c.id, []);
      return c;
    },
    async retitle(c, title) { list = list.map((x) => (x.id === c ? { ...x, title } : x)); },
    async remove(c) { list = list.filter((x) => x.id !== c); store.delete(c); },
    async removeAll() { list = []; store.clear(); },
    skills: async () => own,
    async saveSkill(s) {
      const saved = { ...s, id: s.id ?? id() };
      own = s.id ? own.map((x) => (x.id === s.id ? saved : x)) : [...own, saved];
      return saved;
    },
    async removeSkill(s) { own = own.filter((x) => x.id !== s); },
    connections: async () => ({ ready: { google: false, notion: false }, connected: [] }),
    connect: async () => { throw new Error("Entegrasyon bağlamak için hesap açın."); },
    async send(c, content, options, onText, signal) {
      const messages = store.get(c) ?? [];
      if (options.regenerate) messages.pop();
      else messages.push({ id: id(), role: "user", content });
      const r = reply(messages.at(-1)?.content ?? content, options.skill);
      let full = "";
      used++;
      await new Promise((ok) => setTimeout(ok, 700));
      for (const part of r.text.split(/(?<=\s)/)) {
        if (signal.aborted) break;
        full += part;
        onText(full);
        await new Promise((ok) => setTimeout(ok, 14));
      }
      if (full) messages.push({ id: id(), role: "assistant", content: full, meta: r.meta });
      store.set(c, messages);
      list = list.map((x) => (x.id === c ? { ...x, updated_at: new Date().toISOString() } : x));
      return r.meta;
    },
  };
}
