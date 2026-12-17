import { takeGoogleReturn } from "./oauth.ts"; // ilk sırada kalmalı
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_ONLY, SUPABASE_KEY, SUPABASE_URL } from "../config.ts";
import { pickSkill, SKILLS } from "../../supabase/functions/_shared/skills.ts";
import { DEMO_THINK, demoReply } from "./demo.ts";
import type { ReadFile } from "./files.ts";
import { SIZE, type Ratio } from "./film.ts";
export { takeGoogleReturn };

export type Mode = "hizli" | "derin" | "kurul";
export interface Conversation { id: string; title: string; updated_at: string; project_id: string | null }
export interface FileRef { id: string; name: string; kind: "text" | "image"; path?: string | null }
export interface Meta {
  /** Sunucunun bu yanıta verdiği kimlik (geri bildirim için). */
  id?: string;
  /** Sorulabilecek devam soruları */
  next?: string[];
  skill?: string;
  model?: string;
  sources?: { id: string; name: string; ok: boolean; note?: string }[];
  council?: { model: string; text: string }[];
  memory?: string[];
  think?: { text: string; seconds: number };
  files?: FileRef[];
  /** Yanıt uzunluk sınırında kesildi. */
  cut?: boolean;
}
export interface Plan {
  premium: boolean; until: string | null; price: string; link: string; admin: boolean;
  /** Gerçek sesle şarkı: günlük hak, 0 ise kapalı */
  songs?: number;
  limits: Record<"free" | "premium", { messages: number; images: number }>;
  used: { messages: number; images: number };
}
export interface Model { id: string; name: string; about: string; premium: boolean }
export interface Board {
  skills: { name: string; good: number; bad: number }[];
  notes: { reason: string; note: string; skill: string | null; created_at: string }[];
  rules: { id: string; rule: string; why: string; status: "pending" | "active" }[];
  waiting: number; enough: number;
  growth?: Growth | null;
}
/** Kendi kendine gelişme özeti: ücretsiz model havuzu, kategori liderleri ve arka plan işleri. */
export interface Growth {
  on: boolean; total: number; vision: number;
  newest: { name: string; at: string }[];
  lanes: { lane: "genel" | "kod" | "foto"; top: { model: string; score: number; answers: number; up: number; down: number; ms: number }[]; trying: number }[];
  tasks: Record<string, { at: string | null; note: Record<string, unknown> }>;
}
export interface Member { email: string; until: string | null }
export interface Project { id: string; name: string; instructions: string }
export interface Memory { id: string; content: string; pinned?: boolean; category?: string; updated_at?: string }
export interface Shared { title: string; created_at: string; messages: { role: "user" | "assistant"; content: string }[] }
export interface Message { id: string; role: "user" | "assistant"; content: string; meta?: Meta; vote?: number }
export interface OwnSkill { id: string; name: string; description: string; instructions: string }
export interface Settings { look?: unknown; about?: string; style?: string; skillsOff?: string[]; memoryOff?: boolean; autoFixOff?: boolean; autoOff?: boolean }
export interface Profile { name: string; email: string; settings: Settings }
export interface Connections { ready: { google: boolean; web: boolean }; connected: { provider: string; account: string }[] }
export interface SendOptions { mode: Mode; model?: string; skill?: string; sources: string[]; files?: string[]; regenerate?: boolean; extend?: boolean; partial?: string; voice?: boolean; message_id?: string; edit?: string }
export interface SendEvents { onText(full: string): void; onStatus(text: string): void; onMeta(meta: Meta): void; onThink?(full: string): void }

/** Ekranların ihtiyaç duyduğu her şey. Gerçek ve demo sürümü aynı arayüzü uygular. */
export interface Backend {
  demo: boolean;
  profile(): Promise<Profile>;
  saveProfile(change: { name?: string; settings?: Settings }): Promise<void>;
  /** Ses kaydını yazıya çevirir (tarayıcının kendi tanıması yoksa) */
  transcribe?(sound: Blob): Promise<string>;
  /** 1 beğendi, -1 beğenmedi, 0 geri aldı */
  vote(messageId: string, vote: number, extra?: { reason?: string; note?: string; remember?: boolean }): Promise<{ learned?: string }>;
  /** Yalnızca site yöneticisi: board, suggest, decide, add */
  learn(action: string, data?: Record<string, unknown>): Promise<unknown>;
  plan(): Promise<Plan>;
  /** Yalnızca site yöneticisi: list, grant, revoke */
  members(action: string, data?: { email: string; months?: number | null }): Promise<{ members?: Member[] }>;
  conversations(): Promise<Conversation[]>;
  messages(conversationId: string): Promise<Message[]>;
  create(title: string, projectId: string | null): Promise<Conversation>;
  move(id: string, projectId: string | null): Promise<void>;
  retitle(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  removeAll(): Promise<void>;
  skills(): Promise<OwnSkill[]>;
  saveSkill(skill: Omit<OwnSkill, "id"> & { id?: string }): Promise<OwnSkill>;
  removeSkill(id: string): Promise<void>;
  connections(): Promise<Connections>;
  /** action: google_start, google_finish, token_connect, disconnect */
  connect(action: string, data?: Record<string, string>): Promise<{ url?: string }>;
  models(): Promise<Model[]>;
  projects(): Promise<Project[]>;
  saveProject(project: Omit<Project, "id"> & { id?: string }): Promise<Project>;
  removeProject(id: string): Promise<void>;
  projectFiles(id: string): Promise<FileRef[]>;
  addFile(file: ReadFile, projectId?: string): Promise<FileRef>;
  removeFile(file: FileRef): Promise<void>;
  /** Dosyaların okunan metni (tabloları Python'a vermek için) */
  fileTexts(ids: string[]): Promise<{ name: string; content: string }[]>;
  /** Gerçek sesle söylenmiş şarkı; make false ise yalnızca daha önce yapılanı arar */
  song(lyrics: string, style: string, make: boolean): Promise<string | null>;
  /** Özel klasördeki görselin bir saatlik adresi */
  fileUrl(path: string): Promise<string>;
  memories(): Promise<Memory[]>;
  addMemory(content: string): Promise<Memory>;
  removeMemory(id: string): Promise<void>;
  updateMemory?(id: string, change: Partial<Pick<Memory,"content"|"pinned"|"category">>): Promise<Memory>;
  aiStudio?<T>(action: string, input?: Record<string, unknown>): Promise<T>;
  shareToken(conversationId: string): Promise<string | null>;
  share(conversationId: string): Promise<string>;
  unshare(conversationId: string): Promise<void>;
  /** Daha önce üretilen görselin adresi, yoksa null */
  savedImage(prompt: string, ratio: Ratio): Promise<{ url: string; version: number } | null>;
  makeImage(prompt: string, ratio: Ratio, version: number, onWait: (seconds: number) => void): Promise<string>;
  send(id: string, content: string, options: SendOptions, events: SendEvents, signal: AbortSignal): Promise<Meta>;
}

export const supabase: SupabaseClient | null = DEMO_ONLY ? null : createClient(SUPABASE_URL, SUPABASE_KEY);

const check = (error: { message: string } | null, message: string) => {
  if (error) {
    console.error(error.message);
    throw new Error(message);
  }
};

const imageKey = async (prompt: string, ratio: Ratio) => {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ratio}|${prompt}`));
  return [...new Uint8Array(hash)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
};
const pictureUrl = (prompt: string, ratio: Ratio) => {
  const [w, h] = SIZE[ratio];
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 900))}?width=${w}&height=${h}&seed=${Math.floor(Math.random() * 1e6)}`;
};
/** Ücretsiz servis kişi başına 45 saniyede bir görsel verir; sıra gelene kadar bekler. */
async function fetchPicture(url: string, onWait: (seconds: number) => void) {
  for (let tries = 1; tries <= 5; tries++) {
    const res = await fetch(url, { headers: { Accept: "image/*" } }).catch(() => null);
    if (res?.ok && res.headers.get("content-type")?.startsWith("image/")) return await res.blob();
    if (tries === 5) break;
    // Aynı ağdan başkaları da sırada olabilir; hep aynı ana denk gelmemek için süre değişir
    for (let left = 46 + Math.floor(Math.random() * 12); left > 0; left--) {
      onWait(left);
      await new Promise((ok) => setTimeout(ok, 1000));
    }
    onWait(0);
  }
  throw new Error("Ücretsiz görsel servisi bu ağda şu an dolu. Birkaç dakika sonra ya da başka bir internet bağlantısıyla yeniden deneyin.");
}
const full = (message: string | undefined, text: string, other: string) => (message?.includes("sinir_doldu") ? text : other);

/** Paylaşılan sohbeti okur. Giriş gerekmez. */
export async function readShare(token: string): Promise<Shared | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("read_share", { p_token: token });
  check(error, "Sohbet açılamadı. Sayfayı yenileyin.");
  return data as Shared | null;
}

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
  const bucket = db.storage.from("dosyalar");
  const signed = async (path: string) => {
    const { data, error } = await bucket.createSignedUrl(path, 3600);
    check(error, "Görsel açılamadı.");
    return data!.signedUrl;
  };
  const dropImages = async (conversationId?: string) => {
    const rows = db.from("files").select("path").not("path", "is", null);
    const { data } = await (conversationId ? rows.eq("conversation_id", conversationId) : rows.filter("conversation_id", "not.is", null));
    if (data?.length) await bucket.remove(data.map((f) => f.path as string));
  };
  return {
    demo: false,
    aiStudio: async (action, input = {}) => (await call("ai-studio", {action, ...input})).json(),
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
    async transcribe(sound) {
      const { data } = await db.auth.getSession();
      const res = await fetch(`${SUPABASE_URL}/functions/v1/media`, {
        method: "POST", headers: { "Content-Type": "audio/wav", apikey: SUPABASE_KEY, Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: sound,
      }).catch(() => { throw new Error("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin."); });
      const r = await res.json().catch(() => null);
      if (!res.ok) throw new Error(r?.error ?? "Ses yazıya çevrilemedi. Yeniden deneyin.");
      return r.text as string;
    },
    vote: async (message_id, vote, extra = {}) => (await call("learn", { action: "vote", message_id, vote, ...extra })).json(),
    learn: async (action, data = {}) => (await call("learn", { action, ...data })).json(),
    plan: async () => (await call("plan", { action: "status" })).json(),
    members: async (action, data = undefined) => (await call("plan", { action, ...data })).json(),
    async conversations() {
      const { data, error } = await db.from("conversations").select("id, title, updated_at, project_id")
        .order("updated_at", { ascending: false }).limit(200);
      check(error, "Sohbetler yüklenemedi. Sayfayı yenileyin.");
      return data ?? [];
    },
    async messages(id) {
      const { data, error } = await db.from("messages").select("id, role, content, meta, feedback(vote)")
        .eq("conversation_id", id).order("created_at").limit(500);
      check(error, "Mesajlar yüklenemedi. Sohbeti yeniden açın.");
      return (data ?? []).map(({ feedback, ...m }) => ({ ...m, vote: ([feedback].flat()[0] as { vote: number } | null | undefined)?.vote })) as Message[];
    },
    async create(title, project_id) {
      const { data, error } = await db.from("conversations").insert({ title, project_id }).select("id, title, updated_at, project_id").single();
      check(error, "Sohbet açılamadı. Bağlantınızı kontrol edip yeniden deneyin.");
      return data as Conversation;
    },
    async move(id, project_id) {
      const { error } = await db.from("conversations").update({ project_id }).eq("id", id);
      check(error, "Sohbet taşınamadı. Yeniden deneyin.");
    },
    async retitle(id, title) {
      const { error } = await db.from("conversations").update({ title }).eq("id", id);
      check(error, "Başlık değiştirilemedi. Yeniden deneyin.");
    },
    async remove(id) {
      await dropImages(id);
      const { error } = await db.from("conversations").delete().eq("id", id);
      check(error, "Sohbet silinemedi. Yeniden deneyin.");
    },
    async removeAll() {
      await dropImages();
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
    async models() {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`).catch(() => null);
      return (await res?.json().catch(() => null))?.modeller ?? [];
    },
    async projects() {
      const { data, error } = await db.from("projects").select("id, name, instructions").order("created_at");
      check(error, "Projeler yüklenemedi. Sayfayı yenileyin.");
      return data ?? [];
    },
    async saveProject({ id, ...project }) {
      const query = id ? db.from("projects").update(project).eq("id", id) : db.from("projects").insert(project);
      const { data, error } = await query.select("id, name, instructions").single();
      check(error, full(error?.message, "En fazla 50 proje açabilirsiniz.", "Proje kaydedilemedi. Yeniden deneyin."));
      return data as Project;
    },
    async removeProject(id) {
      const { data } = await db.from("files").select("path").eq("project_id", id).not("path", "is", null);
      if (data?.length) await bucket.remove(data.map((f) => f.path as string));
      const { error } = await db.from("projects").delete().eq("id", id);
      check(error, "Proje silinemedi. Yeniden deneyin.");
    },
    async projectFiles(id) {
      const { data, error } = await db.from("files").select("id, name, kind, path").eq("project_id", id).order("created_at");
      check(error, "Proje dosyaları yüklenemedi.");
      return (data ?? []) as FileRef[];
    },
    async addFile(file, project_id) {
      let path: string | null = null;
      if (file.blob) {
        path = `${user.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await bucket.upload(path, file.blob, { contentType: "image/jpeg" });
        check(error, "Fotoğraf yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.");
      }
      const { data, error } = await db.from("files").insert({ name: file.name.slice(0, 200), kind: file.kind, content: file.content, path, ...(project_id && { project_id }) }).select("id, name, kind, path").single();
      check(error, full(error?.message, "Dosya sınırınız doldu. Eski sohbetleri silip yeniden deneyin.", "Dosya kaydedilemedi. Yeniden deneyin."));
      return data as FileRef;
    },
    async removeFile(file) {
      if (file.path) await bucket.remove([file.path]);
      const { error } = await db.from("files").delete().eq("id", file.id);
      check(error, "Dosya silinemedi. Yeniden deneyin.");
    },
    async fileTexts(ids) {
      const { data, error } = await db.from("files").select("name, content").in("id", ids.slice(0, 20)).eq("kind", "text");
      check(error, "Tablo okunamadı. Yeniden deneyin.");
      return data ?? [];
    },
    async song(lyrics, style, make) {
      const key = await imageKey(`${style}|${lyrics}`, "kare"), file = `${key}-1.mp3`;
      if (!make) {
        const { data } = await bucket.list(`${user.id}/uretim`, { search: file, limit: 1 });
        return data?.length ? signed(`${user.id}/uretim/${file}`) : null;
      }
      const { path } = await (await call("media", { action: "song", key: `${key}-1`, lyrics, style })).json();
      return signed(path);
    },
    fileUrl: signed,
    async memories() {
      const { data, error } = await db.from("memories").select("id, content, pinned, category, updated_at").order("pinned", { ascending: false }).order("updated_at", { ascending: false });
      check(error, "Hafıza yüklenemedi.");
      return data ?? [];
    },
    async addMemory(content) {
      const { data, error } = await db.from("memories").insert({ content }).select("id, content").single();
      check(error, full(error?.message, "Hafıza doldu. Önce birkaç bilgiyi silin.", "Kaydedilemedi. Yeniden deneyin."));
      return data as Memory;
    },
    async updateMemory(id, change) {
      const {data,error}=await db.from("memories").update(change).eq("id",id).select("id, content, pinned, category, updated_at").single();
      check(error,"Hafıza güncellenemedi."); return data as Memory;
    },
    async removeMemory(id) {
      const { error } = await db.from("memories").delete().eq("id", id);
      check(error, "Silinemedi. Yeniden deneyin.");
    },
    async shareToken(id) {
      const { data, error } = await db.from("shares").select("token").eq("conversation_id", id).maybeSingle();
      check(error, "Paylaşım bilgisi okunamadı.");
      return data?.token ?? null;
    },
    async share(id) {
      const { data, error } = await db.rpc("share_conversation", { p_conversation: id });
      check(error, "Bağlantı oluşturulamadı. Yeniden deneyin.");
      return data as string;
    },
    async unshare(id) {
      const { error } = await db.from("shares").delete().eq("conversation_id", id);
      check(error, "Paylaşım kapatılamadı. Yeniden deneyin.");
    },
    async savedImage(prompt, ratio) {
      const key = await imageKey(prompt, ratio);
      const { data } = await bucket.list(`${user.id}/uretim`, { search: key, limit: 100 });
      const versions = (data ?? []).map((f) => Number(f.name.match(/-(\d+)\.jpg$/)?.[1])).filter(Boolean);
      if (!versions.length) return null;
      const version = Math.max(...versions);
      return { version, url: await signed(`${user.id}/uretim/${key}-${version}.jpg`) };
    },
    async makeImage(prompt, ratio, version, onWait) {
      const key = `${await imageKey(prompt, ratio)}-${version}`;
      const r = await (await call("media", { prompt, ratio, key })).json() as { path?: string; external?: string };
      if (r.path) return signed(r.path);
      const blob = await fetchPicture(r.external!, onWait);
      await bucket.upload(`${user.id}/uretim/${key}.jpg`, blob, { contentType: blob.type });
      return URL.createObjectURL(blob);
    },
    async send(id, content, options, { onText, onStatus, onMeta, onThink }, signal) {
      const res = await call("chat", { v: 2, conversation_id: id, content, ...options }, signal);
      if (!res.body) throw new Error("Yanıt alınamadı. Yeniden deneyin.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "", buffer = "", failure = "", thought = "";
      let meta: Meta = {};
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line) continue;
          const e = JSON.parse(line) as { d?: string; s?: string; m?: Meta; e?: string; t?: string | null };
          if (e.d) text += e.d;
          if (e.t !== undefined) { thought = e.t === null ? "" : thought + e.t; onThink?.(thought); }
          if (e.s) onStatus(e.s);
          if (e.m) { meta = e.m; onMeta(meta); }
          if (e.e) failure = e.e;
        }
        if (text) onText(text);
      }
      if (failure) throw new Error(failure);
      if (!text) throw new Error("Boş yanıt geldi. Yeniden deneyin.");
      return meta;
    },
  };
}

/** Hesapsız gezinti. Veriler yalnızca bellekte durur, sayfa yenilenince silinir. */
export function demoBackend(): Backend {
  let me: Profile = { name: "Misafir", email: "Hesapsız gezinti", settings: {} };
  let list: Conversation[] = [];
  let own: OwnSkill[] = [];
  let projects: Project[] = [];
  let memories: Memory[] = [];
  let files: (FileRef & { content?: string; project?: string; url?: string })[] = [];
  const pictures = new Map<string, { url: string; version: number }>();
  let used = 0;
  const store = new Map<string, Message[]>();
  const id = () => crypto.randomUUID();
  const reply = (q: string, skillId?: string) => {
    const skill = SKILLS.find((s) => s.id === skillId) ?? pickSkill(q);
    return { text: demoReply(skill?.id), meta: { ...(skill && { skill: skill.name }), ...(skill?.id === "dusun" && { think: DEMO_THINK }) } as Meta };
  };
  const seed = (title: string, question: string, hoursAgo: number) => {
    const c = { id: id(), title, updated_at: new Date(Date.now() - hoursAgo * 36e5).toISOString(), project_id: null };
    const r = reply(question);
    list.push(c);
    store.set(c.id, [{ id: id(), role: "user", content: question }, { id: id(), role: "assistant", content: r.text, meta: r.meta }]);
  };
  seed("Hesap bölme aracı", "Kişi başı hesap bölen uygulama yap", 1);
  seed("Satış grafiği", "Grafik çiz: Ocak 120, Şubat 150, Mart 135, Nisan 180 satış", 2);
  seed("Tanıtım sunumu", "Kafe için kısa bir tanıtım sunumu yap", 30);
  seed("Aylık bütçe tablosu", "Aylık ev bütçesi için takip tablosu hazırla", 120);
  return {
    demo: true,
    profile: async () => me,
    saveProfile: async ({ name, settings }) => { me = { ...me, ...(name !== undefined && { name }), ...(settings && { settings }) }; },
    vote: async () => ({}),
    learn: async () => ({}),
    plan: async () => ({ premium: false, until: null, price: "", link: "", admin: false, limits: { free: { messages: 15, images: 20 }, premium: { messages: 100, images: 60 } }, used: { messages: used, images: 0 } }),
    members: async () => ({}),
    conversations: async () => [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    messages: async (c) => [...(store.get(c) ?? [])],
    async move(c, project_id) { list = list.map((x) => (x.id === c ? { ...x, project_id } : x)); },
    async create(title, project_id) {
      const c = { id: id(), title, updated_at: new Date().toISOString(), project_id };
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
    connections: async () => ({ ready: { google: false, web: false }, connected: [] }),
    connect: async () => { throw new Error("Entegrasyon bağlamak için hesap açın."); },
    models: async () => [],
    projects: async () => projects,
    async saveProject(p) {
      const saved = { ...p, id: p.id ?? id() };
      projects = p.id ? projects.map((x) => (x.id === p.id ? saved : x)) : [...projects, saved];
      return saved;
    },
    async removeProject(p) { projects = projects.filter((x) => x.id !== p); list = list.map((x) => (x.project_id === p ? { ...x, project_id: null } : x)); },
    projectFiles: async (p) => files.filter((f) => f.project === p),
    async addFile(f, project) {
      const row = { id: id(), name: f.name, kind: f.kind, path: f.blob ? URL.createObjectURL(f.blob) : null, project, content: f.content };
      files.push(row);
      return row;
    },
    async removeFile(f) { files = files.filter((x) => x.id !== f.id); },
    fileTexts: async (ids) => files.filter((f) => ids.includes(f.id)).map((f) => ({ name: f.name, content: f.content ?? "" })),
    song: async () => null,
    fileUrl: async (path) => path,
    memories: async () => memories,
    async addMemory(content) { const m = { id: id(), content }; memories = [m, ...memories]; return m; },
    async updateMemory(id, change) { const m=memories.find(x=>x.id===id); if(!m)throw new Error("Bulunamadı."); Object.assign(m,change,{updated_at:new Date().toISOString()}); return {...m}; },
    async removeMemory(m) { memories = memories.filter((x) => x.id !== m); },
    shareToken: async () => null,
    share: async () => { throw new Error("Sohbet paylaşmak için hesap açın."); },
    unshare: async () => {},
    savedImage: async (prompt, ratio) => pictures.get(`${ratio}|${prompt}`) ?? null,
    async makeImage(prompt, ratio, version, onWait) {
      const url = URL.createObjectURL(await fetchPicture(pictureUrl(prompt, ratio), onWait));
      pictures.set(`${ratio}|${prompt}`, { url, version });
      return url;
    },
    async send(c, content, options, { onText, onStatus, onMeta }, signal) {
      const messages = store.get(c) ?? [];
      if (options.regenerate) messages.pop();
      else messages.push({ id: id(), role: "user", content, ...(options.files?.length && { meta: { files: files.filter((f) => options.files!.includes(f.id)) } }) });
      const r = reply(messages.at(-1)?.content ?? content, options.skill);
      let full = "";
      used++;
      onStatus("Düşünüyor");
      onMeta(r.meta);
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
