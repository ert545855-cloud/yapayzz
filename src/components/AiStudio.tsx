import {useEffect,useRef,useState} from "react";
import type {Backend} from "../lib/backend.ts";
import {save} from "../lib/blocks.ts";

type Kind="video"|"background"|"object";
type Job={id:string;kind:Kind;state:string;estimated_usd:number;created_at:string;error?:string;url?:string};
type Cap={available:Record<Kind,boolean>;premium:boolean;costs:Record<Kind,number|null>;daily:number};
const labels={video:"Üretken video",background:"Arka plan sil",object:"Nesne sil"};
const states:Record<string,string>={submitting:"Gönderiliyor",queued:"Sırada",running:"Üretiliyor",complete:"Hazır",failed:"Başarısız",unknown:"Gönderim belirsiz"};
const pending=(j:Job)=>["queued","running","submitting"].includes(j.state);
const errorText=(e:unknown)=>e instanceof Error?e.message:"İşlem tamamlanamadı.";
function fileData(file:File):Promise<string>{return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error("Fotoğraf okunamadı."));r.readAsDataURL(file);});}
export function AiStudio({backend}:{backend:Backend}){
 const [kind,setKind]=useState<Kind>("video"),[cap,setCap]=useState<Cap|null>(null),[prompt,setPrompt]=useState(""),[ratio,setRatio]=useState("9:16"),[photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(""),[consent,setConsent]=useState(false),[jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false);
 useEffect(()=>{if(!photo){setPreview("");return;}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url);},[photo]);
 function put(job:Job){setJobs(old=>[job,...old.filter(j=>j.id!==job.id)].sort((a,b)=>b.created_at.localeCompare(a.created_at)));}
 async function refresh(){if(!backend.aiStudio)return;try{const [c,j]=await Promise.all([backend.aiStudio<Cap>("capabilities"),backend.aiStudio<{jobs:Job[]}>("list")]);setCap(c);setJobs(j.jobs);setError("");}catch(e){setError(errorText(e));}}
 useEffect(()=>{void refresh();},[backend]);
 const active=jobs.filter(pending).map(j=>j.id).join(",");
 useEffect(()=>{if(!backend.aiStudio||!active)return;let disposed=false,working=false;
 const tick=async()=>{if(working)return;working=true;try{for(const id of active.split(",")){if(disposed)break;const job=await backend.aiStudio!<Job>("poll",{id});if(!disposed)put(job);}}catch(e){if(!disposed)setError(errorText(e));}finally{working=false;}};
 const timer=setInterval(tick,7000);void tick();return()=>{disposed=true;clearInterval(timer);};},[backend,active]);
 async function start(){
  if(!backend.aiStudio||!cap?.available[kind]||!cap.premium||!consent||lock.current)return;
  lock.current=true;setBusy(true);setError("");const id=crypto.randomUUID();
  try{const image=kind!=="video"&&photo?await fileData(photo):undefined;const job=await backend.aiStudio<Job>("start",{id,kind,prompt,ratio,image,consent});put(job);setPrompt("");setConsent(false);}
  catch(e){setError(errorText(e)+" Geçmişi yenileyerek durumunu kontrol edin; aynı talebi hemen tekrarlamayın.");}finally{lock.current=false;setBusy(false);}
 }
 async function download(job:Job){try{const current=await backend.aiStudio!<Job>("poll",{id:job.id});put(current);if(!current.url)throw Error("Dosya hazır değil.");const r=await fetch(current.url);if(!r.ok)throw Error("Dosya indirilemedi.");const b=await r.blob();save("Consilia-"+job.id+"."+(job.kind==="video"?"mp4":b.type==="image/jpeg"?"jpg":b.type==="image/webp"?"webp":"png"),b);}catch(e){setError(errorText(e));}}
 const ready=!!cap?.available[kind]&&cap.premium;
 return <div className="studio-panel"><h2>Üretken AI medya</h2><p className="muted">Gerçek video ve fotoğraf düzenleme modelleri. İşler sunucuda sıraya alınır. Otomatik arşivleme etkin değilse sonucu zamanında almak için bu ekrana geri dönün.</p>
 <div className="studio-options">{(Object.keys(labels) as Kind[]).map(k=><button key={k} type="button" className={kind===k?"act main":"act"} aria-pressed={kind===k} onClick={()=>{setKind(k);setConsent(false);}}>{labels[k]}</button>)}</div>
 {!backend.aiStudio?<p role="status">Demo modunda gerçek AI üretimi kapalıdır.</p>:!cap?<p role="status">Sağlayıcı ayarları kontrol ediliyor…</p>:!cap.available[kind]?<p role="status">Bu motor henüz yapılandırılmamış.</p>:!cap.premium?<p role="status">Premium üyelik gerekli.</p>:<p className="muted">İşlem başına bütçe tahmini: ${Number(cap.costs[kind]).toFixed(2)} USD · Günlük en fazla {cap.daily} işlem</p>}
 {kind==="video"?<><label className="field">Video tarifi<textarea value={prompt} maxLength={1500} rows={4} onChange={e=>setPrompt(e.target.value)} placeholder="Sinematik sahne, kamera hareketi, ışık…"/></label><label className="field">Video oranı<select value={ratio} onChange={e=>setRatio(e.target.value)}><option>9:16</option><option>16:9</option><option>1:1</option></select></label><p className="muted">5 saniye · 720p · MP4 · En iyi sonuç için İngilizce tarif kullanın.</p></>:<><label className="field">AI ile düzenlenecek fotoğraf<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];setPhoto(null);if(f&&f.size<=4*1024*1024&&["image/png","image/jpeg","image/webp"].includes(f.type)){setPhoto(f);setError("");}else if(f)setError("En fazla 4 MB PNG, JPEG veya WebP yükleyin.");}}/></label>{preview&&<img src={preview} className="studio-image" alt="Orijinal fotoğraf"/>}{kind==="object"&&<label className="field">Silinecek nesne<textarea value={prompt} rows={3} maxLength={500} onChange={e=>setPrompt(e.target.value)} placeholder="Soldaki kırmızı çantayı kaldır"/></label>}</>}
 <label className="studio-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Tarifin ve varsa fotoğrafın AI üretimi için fal.ai sağlayıcısına gönderilmesini kabul ediyorum.</label>
 <button className="button" disabled={!ready||busy||!consent||(kind==="video"?!prompt.trim():!photo||(kind==="object"&&!prompt.trim()))} onClick={start}>{busy?"Gönderiliyor…":labels[kind]}</button>
 {error&&<p className="error" role="alert">{error}</p>}
 <div className="studio-history-head"><h3>Üretim geçmişi</h3><button className="act" onClick={refresh} disabled={!backend.aiStudio}>Yenile</button></div>
 {!jobs.length&&<p className="muted">Henüz üretim yok.</p>}
 {jobs.map(j=><div className="studio-job" key={j.id}><strong>{labels[j.kind]} · {states[j.state]??j.state}</strong><small>{new Date(j.created_at).toLocaleString("tr-TR")}</small>{j.error&&<p className="error">{j.error}</p>}{j.url&&(j.kind==="video"?<video className="studio-image" src={j.url} controls playsInline preload="metadata"/>:<img className="studio-image studio-transparent" src={j.url} alt="AI düzenleme sonucu"/>)}{j.state==="complete"&&<button className="act" onClick={()=>download(j)}>İndir</button>}</div>)}
 </div>;
}
type Metrics={total_users:number;active_users:number;requests:number;successes:number;known_usd:number|null;unknown_attempts:number;studio_reserved_usd:number;studio_jobs:number;studio_completed:number;groups:{kind:string;provider:string;model:string;requests:number;successes:number;quotas:number;p95_ms:number;known_usd:number|null;unknown_cost:number;input_tokens:number;output_tokens:number}[]};
export function GlobalMetrics({backend}:{backend:Backend}){
 const [hours,setHours]=useState(24),[data,setData]=useState<Metrics|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(false);
 async function refresh(){if(!backend.aiStudio)return;setLoading(true);setError("");try{setData(await backend.aiStudio<Metrics>("metrics",{hours}));}catch(e){setData(null);setError(errorText(e));}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[backend,hours]);
 return <div className="studio-panel"><h2>Sunucu geneli</h2><p className="muted">Tüm hesapların sunucu tarafından kaydedilen ölçümleri. Geçmiş veriler geriye dönük doldurulmaz; bilinmeyen maliyetler sıfır sayılmaz.</p><div className="studio-options"><label>Zaman aralığı<select value={hours} onChange={e=>setHours(Number(e.target.value))}><option value={24}>24 saat</option><option value={168}>7 gün</option><option value={720}>30 gün</option></select></label><button className="act" disabled={loading} onClick={refresh}>Yenile</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{loading&&<p role="status">Ölçümler okunuyor…</p>}
 {data&&<><div className="studio-grid">{[["Toplam hesap",data.total_users],["Aktif hesap",data.active_users],["İzlenen istek",data.requests],["Başarı",data.requests?Math.round(data.successes/data.requests*100)+"%":"—"],["Bildirilen AI maliyeti",data.known_usd==null?"Bilinmiyor":Number(data.known_usd).toFixed(4)+" USD"],["Maliyeti bilinmeyen çağrı",data.unknown_attempts],["Medya için ayrılan bütçe",Number(data.studio_reserved_usd).toFixed(2)+" USD"],["AI medya tamamlanan",data.studio_completed+" / "+data.studio_jobs]].map(([label,value])=><div className="studio-tile" key={label}><small>{label}</small><h2>{value}</h2></div>)}</div>
 <p className="muted">Ayrılan medya bütçesi tahmindir, faturaya eklenmiş gerçek harcama değildir. Altyapı faturaları dahil değildir.</p><h3>Sağlayıcı ve model kırılımı</h3><div className="studio-metric-scroll"><table><thead><tr>{["İşlem","Sağlayıcı","Model","İstek","Başarı","Kota","p95","Giriş/çıkış token","USD / bilinmeyen"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{data.groups.map(g=><tr key={g.kind+g.provider+g.model}><td>{g.kind}</td><td>{g.provider}</td><td>{g.model}</td><td>{g.requests}</td><td>{g.successes}</td><td>{g.quotas}</td><td>{Number(g.p95_ms)/1000} sn</td><td>{g.input_tokens}/{g.output_tokens}</td><td>{g.known_usd==null?"—":Number(g.known_usd).toFixed(4)} / {g.unknown_cost}</td></tr>)}</tbody></table></div></>}
 </div>;
}
