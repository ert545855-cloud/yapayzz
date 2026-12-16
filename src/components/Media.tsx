import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { fileName, save } from "../lib/blocks.ts";
import { drawFilm, duration, parseFilm, playFilm, SIZE, toRatio, type Ratio } from "../lib/film.ts";
import { BlockContext, Card } from "./Blocks.tsx";
import { Icon } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";

const waiting = (left: number) => (left > 0 ? `Ücretsiz görsel sırası: ${left} sn` : "Çiziliyor…");
const said = (e: unknown) => (e instanceof Error ? e.message : "Tamamlanamadı. Yeniden deneyin.");

export function ImageBlock({ text }: { text: string }) {
  const { live, fresh, images } = useContext(BlockContext);
  const ratio = toRatio(text.match(/^\s*oran\s*:\s*(.*)$/im)?.[1] ?? "kare");
  const prompt = (text.match(/^\s*(?:tarif|prompt)\s*:\s*([\s\S]*)$/im)?.[1] ?? text.replace(/^\s*oran\s*:.*$/im, "")).trim();
  const [pic, setPic] = useState<{ url: string; version: number } | null>(null);
  const [state, setState] = useState<"look" | "idle" | "busy">("look");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);

  async function make(version: number) {
    if (!images) return;
    setState("busy");
    setNote(waiting(0));
    try {
      const url = await images.make(prompt, ratio, version, (s) => setNote(waiting(s)));
      setPic({ url, version });
      setNote("");
    } catch (e) { setNote(said(e)); } finally { setState("idle"); }
  }
  useEffect(() => {
    if (live || !images || !prompt) return;
    let on = true;
    images.saved(prompt, ratio).catch(() => null).then((x) => {
      if (!on) return;
      if (x) { setPic(x); setState("idle"); } else if (fresh) make(1); else setState("idle");
    });
    return () => { on = false; };
  }, [live, prompt]); // eslint-disable-line

  return (
    <Card icon="image" title="Görsel" actions={<>
      {pic && <button type="button" className="act main" onClick={async () => {
        try { const b = await (await fetch(pic.url)).blob(); save(fileName("Consilia görsel", b.type.includes("png") ? "png" : "jpg"), b); } catch { window.open(pic.url, "_blank", "noopener"); }
      }}><Icon name="download" size={18} />İndir</button>}
      <button type="button" className={pic ? "act" : "act main"} disabled={live || state !== "idle" || !images} onClick={() => make((pic?.version ?? 0) + 1)}><Icon name={pic ? "refresh" : "image"} size={18} />{pic ? "Yenisini çiz" : "Görseli çiz"}</button>
      <button type="button" className="act" aria-expanded={open} onClick={() => setOpen(!open)}>Tarif</button>
    </>}>
      <div className="picture" style={{ aspectRatio: SIZE[ratio].join(" / "), ...(ratio === "dikey" && { maxWidth: 340 }) }}>
        {pic && <img src={pic.url} alt={prompt} className={state === "busy" ? "dim" : ""} />}
        {(live || state !== "idle") && <div className="picture-wait" role="status"><Mark size={34} state="thinking" /><span>{live ? "Tarif yazılıyor…" : note || "Bakılıyor…"}</span></div>}
      </div>
      {note && state === "idle" && <p className="error card-note" role="alert">{note}</p>}
      {open && <p className="card-pad muted">{prompt}</p>}
    </Card>
  );
}

const load = (url: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.crossOrigin = "anonymous"; // tuvalden video kaydı için gerekli
  i.onload = () => ok(i);
  i.onerror = () => no(new Error("Görsel açılamadı."));
  i.src = url;
});

export function VideoBlock({ text }: { text: string }) {
  const { live, images } = useContext(BlockContext);
  const film = useMemo(() => parseFilm(text), [text]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const player = useRef<ReturnType<typeof playFilm> | null>(null);
  const [pics, setPics] = useState<(HTMLImageElement | null)[]>([]);
  const [mode, setMode] = useState<"" | "play" | "record" | "draw">("");
  const [time, setTime] = useState(0);
  const [note, setNote] = useState("");
  const [bad, setBad] = useState(false);
  const total = duration(film);
  const [w, h] = SIZE[film.ratio as Ratio];
  const missing = film.scenes.filter((s, i) => s.image && !pics[i]).length;

  useEffect(() => {
    const paint = () => {
      const g = canvas.current?.getContext("2d");
      if (g && film.scenes.length && !mode) drawFilm(g, film, pics, Math.min(0.9, total / 2));
    };
    paint();
    document.fonts?.ready.then(paint);
  }, [film, pics, mode]); // eslint-disable-line
  useEffect(() => { // daha önce çizilmiş sahne görselleri
    if (live || !images) return;
    let on = true;
    Promise.all(film.scenes.map(async (s) => {
      const x = s.image ? await images.saved(s.image, film.ratio).catch(() => null) : null;
      return x ? load(x.url).catch(() => null) : null;
    })).then((x) => { if (on && x.some(Boolean)) setPics(x); });
    return () => { on = false; };
  }, [live, film]); // eslint-disable-line
  useEffect(() => () => player.current?.stop(), []);

  async function start(record: boolean) {
    setMode(record ? "record" : "play");
    setNote(record ? "Video hazırlanıyor. Bitene kadar bu ekranda kalın." : "");
    setBad(false);
    try {
      player.current = playFilm(canvas.current!, film, pics, record, setTime);
      const out = await player.current.finished;
      if (out) { save(fileName(film.title, out.ext), out.blob); setNote("Video indirildi."); } else setNote("");
    } catch (e) {
      console.error(e);
      setNote("Bu tarayıcı video kaydedemiyor. Chrome veya güncel Safari ile deneyin.");
      setBad(true);
    } finally { setMode(""); setTime(0); }
  }
  async function draw() {
    if (!images) return;
    setMode("draw");
    setBad(false);
    const next = film.scenes.map((_, i) => pics[i] ?? null);
    const todo = film.scenes.map((s, i) => [s, i] as const).filter(([s, i]) => s.image && !next[i]);
    try {
      for (const [n, [s, i]] of todo.entries()) {
        const head = `Görsel ${n + 1}/${todo.length}. `;
        setNote(head + waiting(0));
        next[i] = await load(await images.make(s.image, film.ratio, 1, (left) => setNote(head + waiting(left))));
        setPics([...next]);
      }
      setNote("");
    } catch (e) { setNote(said(e)); setBad(true); } finally { setMode(""); }
  }
  async function own(files: FileList | null) {
    if (!files?.length) return;
    const list = await Promise.all([...files].slice(0, film.scenes.length).map((f) => load(URL.createObjectURL(f)).catch(() => null)));
    const want = film.scenes.map((s, i) => [s, i] as const).sort(([a], [b]) => Number(Boolean(b.image)) - Number(Boolean(a.image))).map(([, i]) => i).slice(0, list.length).sort((a, b) => a - b);
    const next = film.scenes.map((_, i) => pics[i] ?? null);
    want.forEach((i, n) => { if (list[n]) next[i] = list[n]; });
    setPics(next);
  }

  return (
    <Card icon="video" title={film.title} actions={<>
      <button type="button" className="act main" disabled={live || Boolean(mode) || !film.scenes.length} onClick={() => start(true)}><Icon name="download" size={18} />Videoyu indir</button>
      {missing > 0 && <button type="button" className="act" disabled={live || Boolean(mode)} onClick={draw}><Icon name="image" size={18} />{missing} görsel çiz</button>}
      <button type="button" className="act" disabled={live || Boolean(mode)} onClick={() => picker.current?.click()}><Icon name="plus" size={18} />Fotoğraflarım</button>
      <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(e) => { own(e.target.files); e.target.value = ""; }} />
    </>}>
      <div className="film" style={{ aspectRatio: `${w} / ${h}`, maxWidth: film.ratio === "dikey" ? 300 : film.ratio === "kare" ? 420 : undefined }}>
        <canvas ref={canvas} width={w} height={h} role="img" aria-label={`${film.title}: ${film.scenes.map((s) => s.text).join(", ")}`} />
        {live && <div className="picture-wait"><Mark size={34} state="thinking" /><span>Sahneler yazılıyor…</span></div>}
        {!live && mode !== "record" && mode !== "draw" && film.scenes.length > 0 && (
          <button type="button" className={`film-play ${mode}`} onClick={() => (mode === "play" ? player.current?.stop() : start(false))} aria-label={mode === "play" ? "Durdur" : "Oynat"}><span><Icon name={mode === "play" ? "stop" : "play"} size={30} /></span></button>
        )}
        {(mode === "play" || mode === "record") && <i className="film-bar" style={{ transform: `scaleX(${time / total})` }} />}
      </div>
      <p className={bad ? "error card-note" : "card-note muted"} role="status">{note || `${Math.round(total)} saniye, ${film.scenes.length} sahne${film.music === "yok" ? "" : ", müzikli"}`}</p>
    </Card>
  );
}
