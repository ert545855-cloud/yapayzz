import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { db, LINK_ERROR, LINK_TYPE } from "./supabase";
import Login from "./Login";
import SetPassword from "./SetPassword";
import Dashboard from "./Dashboard";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [mustSetPassword, setMustSetPassword] = useState(LINK_TYPE === "invite" || LINK_TYPE === "recovery");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = db.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setMustSetPassword(true);
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    db.rpc("panel_is_admin").then(({ data, error }) => setIsAdmin(!error && data === true));
  }, [session?.user.id]);

  if (!ready) return <div className="center muted">Yükleniyor…</div>;
  if (!session) return <Login linkError={LINK_ERROR} />;
  if (mustSetPassword) return <SetPassword onDone={() => setMustSetPassword(false)} />;
  if (isAdmin === null) return <div className="center muted">Yetki kontrol ediliyor…</div>;
  if (!isAdmin) {
    return (
      <div className="center">
        <div className="box">
          <h1>Erişim yok</h1>
          <p className="muted">Bu hesap panel yöneticisi değil.</p>
          <button onClick={() => db.auth.signOut()}>Çıkış yap</button>
        </div>
      </div>
    );
  }
  return <Dashboard email={session.user.email ?? ""} />;
}
