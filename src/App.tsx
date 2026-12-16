import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthScreen } from "./components/AuthScreen.tsx";
import { Chat } from "./components/Chat.tsx";
import { Mark } from "./components/Mark.tsx";
import { Shared } from "./components/Shared.tsx";
import { demoBackend, supabase, supabaseBackend, type Backend } from "./lib/backend.ts";
import { applyLook, readLook, type Look } from "./lib/look.ts";

const shared = new URLSearchParams(location.search).get("paylasim");

export function App() {
  const [look, setLook] = useState<Look>(readLook);
  useEffect(() => {
    applyLook(look);
    const mq = matchMedia("(prefers-color-scheme: light)");
    const on = () => applyLook(look, false);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [look]);
  return shared ? <Shared token={shared} /> : <Main look={look} setLook={setLook} />;
}

function Main({ look, setLook }: { look: Look; setLook: (l: Look) => void }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [recovery, setRecovery] = useState(false);
  const [demo, setDemo] = useState<Backend | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const email = session?.user.email;
  const live = useMemo(() => (supabase && userId ? supabaseBackend(supabase, { id: userId, email }) : null), [userId, email]);

  if (session === undefined) return <div className="splash" role="status"><Mark size={84} state="thinking" lit /><span className="sr-only">Açılıyor</span></div>;

  const backend = recovery ? null : live ?? demo;
  if (!backend) {
    return <AuthScreen key={String(recovery)} db={supabase} recovery={recovery}
      onRecovered={() => setRecovery(false)} onDemo={() => setDemo(demoBackend())} />;
  }
  return <Chat key={userId ?? "demo"} backend={backend} look={look} onLook={setLook}
    onSignOut={() => { setDemo(null); if (live) supabase?.auth.signOut({ scope: "local" }); }} />;
}
