import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_ONLY, SUPABASE_KEY, SUPABASE_URL } from "../config.ts";
import { demoReply } from "../../supabase/functions/chat/demo.ts";

export type Mode = "hizli" | "derin";
export interface Conversation { id: string; title: string; updated_at: string }
export interface Message { id: string; role: "user" | "assistant"; content: string }

/** Ekranların ihtiyaç duyduğu her şey. Gerçek ve demo sürümü aynı arayüzü uygular. */
export interface Backend {
  demo: boolean;
  profile(): Promise<{ name: string; email: string }>;
  rename(name: string): Promise<void>;
  conversations(): Promise<Conversation[]>;
  messages(conversationId: string): Promise<Message[]>;
  create(title: string): Promise<Conversation>;
  retitle(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  removeAll(): Promise<void>;
  send(id: string, content: string, mode: Mode, onText: (full: string) => void, signal: AbortSignal): Promise<void>;
}

export const supabase: SupabaseClient | null = DEMO_ONLY ? null : createClient(SUPABASE_URL, SUPABASE_KEY);

const check = (error: { message: string } | null, message: string) => {
  if (error) {
    console.error(error.message);
    throw new Error(message);
  }
};

export function supabaseBackend(db: SupabaseClient, user: { id: string; email?: string }): Backend {
  return {
    demo: false,
    async profile() {
      const { data } = await db.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
      return { name: data?.full_name ?? "", email: user.email ?? "" };
    },
    async rename(name) {
      const { error } = await db.from("profiles").update({ full_name: name }).eq("id", user.id);
      check(error, "Ad kaydedilemedi. Yeniden deneyin.");
    },
    async conversations() {
      const { data, error } = await db.from("conversations").select("id, title, updated_at")
        .order("updated_at", { ascending: false }).limit(200);
      check(error, "Sohbetler yüklenemedi. Sayfayı yenileyin.");
      return data ?? [];
    },
    async messages(id) {
      const { data, error } = await db.from("messages").select("id, role, content")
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
    async send(id, content, mode, onText, signal) {
      const { data } = await db.auth.getSession();
      const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ conversation_id: id, content, mode }),
        signal,
      }).catch((e) => {
        if (signal.aborted) throw e;
        throw new Error("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Yanıt alınamadı. Yeniden deneyin.");
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += value;
        onText(full);
      }
      if (!full) throw new Error("Boş yanıt geldi. Yeniden deneyin.");
    },
  };
}

/** Hesapsız gezinti. Veriler yalnızca bellekte durur, sayfa yenilenince silinir. */
export function demoBackend(): Backend {
  let name = "Misafir";
  let list: Conversation[] = [];
  const store = new Map<string, Message[]>();
  const seed = (title: string, question: string, hoursAgo: number) => {
    const id = crypto.randomUUID();
    list.push({ id, title, updated_at: new Date(Date.now() - hoursAgo * 36e5).toISOString() });
    store.set(id, [
      { id: crypto.randomUUID(), role: "user", content: question },
      { id: crypto.randomUUID(), role: "assistant", content: demoReply(question) },
    ]);
  };
  seed("İki iş teklifi arasında seçim", "İki iş teklifi aldım. Nasıl karşılaştırmalıyım?", 2);
  seed("Kira sözleşmesi kontrolü", "Yeni evin kira sözleşmesini imzalamadan önce neye bakmalıyım?", 30);
  seed("Aylık bütçe planı", "Aylık bütçemi nasıl planlamalıyım?", 120);
  return {
    demo: true,
    profile: async () => ({ name, email: "Hesapsız gezinti" }),
    rename: async (n) => { name = n; },
    conversations: async () => [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    messages: async (id) => [...(store.get(id) ?? [])],
    async create(title) {
      const c = { id: crypto.randomUUID(), title, updated_at: new Date().toISOString() };
      list.push(c);
      store.set(c.id, []);
      return c;
    },
    async retitle(id, title) { list = list.map((c) => (c.id === id ? { ...c, title } : c)); },
    async remove(id) { list = list.filter((c) => c.id !== id); store.delete(id); },
    async removeAll() { list = []; store.clear(); },
    async send(id, content, _mode, onText, signal) {
      const messages = store.get(id) ?? [];
      messages.push({ id: crypto.randomUUID(), role: "user", content });
      let full = "";
      await new Promise((r) => setTimeout(r, 900));
      for (const part of demoReply(content).split(/(?<=\s)/)) {
        if (signal.aborted) break;
        full += part;
        onText(full);
        await new Promise((r) => setTimeout(r, 22));
      }
      if (full) messages.push({ id: crypto.randomUUID(), role: "assistant", content: full });
      list = list.map((c) => (c.id === id ? { ...c, updated_at: new Date().toISOString() } : c));
    },
  };
}
