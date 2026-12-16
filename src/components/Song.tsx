import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { fileName, save } from "../lib/blocks.ts";
import { compose, lyricsOf, parseSong, render, toMp3, toWav, type Cue, type Sound } from "../lib/song.ts";
import { BlockContext, Card, CopyButton } from "./Blocks.tsx";
import { Icon } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";

type Lead = "ses" | "piyano";
const said = (e: unknown) => (e instanceof Error ? e.message : "Tamamlanamadı. Yeniden deneyin.");

export function SongBlock({ text }: { text: string }) {
  const { live, sing } = useContext(BlockContext);
  const song = useMemo(() => parseSong(text), [text]);
  const [track, setTrack] = useState<{ url: string; sound?: Sound; cues: Cue[]; real?: boolean } | null>(null);
  const [lead, setLead] = useState<Lead>("ses");
  const [version, setVersion] = useState(1);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [time, setTime] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  const lyrics = useMemo(() => lyricsOf(song), [song]);
  const ready = !live && song.sections.some((s) => s.lines.length || s.chords.length);

  useEffect(() => () => { if (track?.sound) URL.revokeObjectURL(track.url); }, [track]);
  useEffect(() => { // daha önce gerçek sesle söyletildiyse onu göster
    if (live || !sing || !lyrics) return;
    let on = true;
    sing(lyrics, song.style || song.genre, false).then((url) => { if (on && url) setTrack({ url, cues: [], real: true }); }, () => {});
    return () => { on = false; };
  }, [live, lyrics]); // eslint-disable-line

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    setNote("");
    try { await work(); } catch (e) { console.error(e); setNote(said(e)); } finally { setBusy(""); }
  };
  const make = (v: number, l: Lead) => run("Besteleniyor…", async () => {
    await new Promise((ok) => setTimeout(ok, 50)); // önce ekran çizilsin
    const score = compose(song, v), sound = await render(score, l);
    setVersion(v);
    setLead(l);
    setTime(0);
    setTrack({ url: URL.createObjectURL(toWav(sound)), sound, cues: score.cues });
  });
  const now = track?.cues.find((c) => time >= c.at && time < c.end);
  return (
    <Card icon="music" title={song.title || (live ? "Şarkı yazılıyor" : "Şarkı")} actions={<>
      {!track && <button type="button" className="act main" disabled={!ready || !!busy} onClick={() => make(1, lead)}><Icon name="music" size={18} />Bestele ve dinle</button>}
      {track && <button type="button" className="act main" disabled={!!busy} onClick={() => run("MP3 hazırlanıyor…", async () => save(fileName(song.title || "Şarkı", "mp3"), track.sound ? await toMp3(track.sound) : await (await fetch(track.url)).blob()))}><Icon name="download" size={18} />MP3 indir</button>}
      {track && !track.real && <button type="button" className="act" disabled={!!busy} onClick={() => make(version + 1, lead)}><Icon name="refresh" size={18} />Başka beste</button>}
      {track && !track.real && <button type="button" className="act" disabled={!!busy} onClick={() => make(version, lead === "ses" ? "piyano" : "ses")}>{lead === "ses" ? "Melodiyi piyano çalsın" : "Melodiyi ses söylesin"}</button>}
      {sing && !track?.real && <button type="button" className="act" disabled={!ready || !!busy} onClick={() => run("Söyleniyor, bir iki dakika sürebilir…", async () => { const url = await sing(lyrics, song.style || song.genre, true); if (url) setTrack({ url, cues: [], real: true }); })}><Icon name="mic" size={18} />Gerçek sesle söylet</button>}
      <CopyButton text={() => lyrics} label="Sözleri kopyala" />
    </>}>
      {busy && <div className="song-wait" role="status"><Mark size={26} state="thinking" /><span>{busy}</span></div>}
      {track && <audio ref={player} src={track.url} controls autoPlay={Boolean(track.sound)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />}
      {note && <p className="error card-note" role="alert">{note}</p>}
      <div className="lyrics" tabIndex={0} aria-label="Şarkı sözleri">
        {song.sections.map((s, i) => s.lines.length > 0 && (
          <div key={i}><small>{s.name}</small>{s.lines.map((l, n) => <p key={n} className={now?.section === i && now.line === n ? "now" : ""}>{l}</p>)}</div>
        ))}
      </div>
    </Card>
  );
}
