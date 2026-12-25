import {createClient} from "npm:@supabase/supabase-js@2";
import {verifyFal} from "../_shared/fal-webhook.ts";
import {isBoss,planOf} from "../_shared/plan.ts";

const env=(k:string)=>(Deno.env.get(k)??"").trim();
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const bad=(error:string,status=400)=>reply({error},status);
// Video sağlayıcısı: fal.ai anahtarı yoksa site sahibinin Cloudflare hesabı (PixVerse v6, Cloudflare kredisinden ödenir).
// STUDIO_VIDEO_PROVIDER=fal|cloudflare ile seçilir. Cloudflare modeli STUDIO_VIDEO_MODEL ile değiştirilebilir.
const videoBy=()=>env("STUDIO_VIDEO_PROVIDER")==="fal"||(env("STUDIO_VIDEO_PROVIDER")!=="cloudflare"&&!!env("FAL_KEY"))?"fal":"cloudflare";
const cfReady=()=>!!env("CLOUDFLARE_ACCOUNT_ID")&&!!env("CLOUDFLARE_API_TOKEN");
const CF_VIDEO=()=>env("STUDIO_VIDEO_MODEL")||"pixverse/v6";
const falModels={video:"wan/v2.6/text-to-video",background:"fal-ai/birefnet",object:"fal-ai/flux-pro/kontext"} as const;
type Kind=keyof typeof falModels;
const models=new Proxy(falModels,{get:(t,k:string)=>k==="video"&&videoBy()==="cloudflare"?CF_VIDEO():t[k as Kind]}) as Record<Kind,string>;
const cost=(k:Kind)=>Number(env("STUDIO_"+k.toUpperCase()+"_USD"));
const budget=()=>Number(env("STUDIO_DAILY_BUDGET_USD"));
const daily=()=>Math.min(20,Math.max(0,Math.floor(Number(env("STUDIO_USER_DAILY_LIMIT"))||0)));
const providerReady=(k:Kind)=>k==="video"&&videoBy()==="cloudflare"?cfReady():!!env("FAL_KEY");
const enabled=(k:Kind)=>env("STUDIO_AI_ENABLED")==="true"&&providerReady(k)&&Number.isFinite(cost(k))&&cost(k)>0&&Number.isFinite(budget())&&budget()>0&&daily()>0;
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const queue="https://queue.fal.run/";
const authHeaders=()=>({Authorization:"Key "+env("FAL_KEY"),"Content-Type":"application/json"});
const bucket=db.storage.from("ai-studio-private");
type Job={id:string;user_id:string;kind:Kind;state:string;model:string;provider_id:string|null;result_path:string|null;estimated_usd:number;error:string|null;created_at:string};
async function getJob(id:string,user:string):Promise<Job|null>{
 const {data,error}=await db.from("ai_studio_jobs").select("*").eq("id",id).eq("user_id",user).maybeSingle();if(error)throw error;return data as Job|null;
}
async function update(job:Job,patch:Partial<Job>){
 const {data,error}=await db.from("ai_studio_jobs").update({...patch,updated_at:new Date().toISOString()}).eq("id",job.id).eq("user_id",job.user_id).not("state","in","(complete,failed)").select("*").maybeSingle();
 if(error)throw error;if(data)Object.assign(job,data);else{const latest=await getJob(job.id,job.user_id);if(latest)Object.assign(job,latest);}
}
async function view(job:Job){
 let url:string|undefined;
 if(job.state==="complete"&&job.result_path){const r=await bucket.createSignedUrl(job.result_path,3600);if(r.error)throw r.error;url=r.data.signedUrl;}
 return {id:job.id,kind:job.kind,state:job.state,estimated_usd:job.estimated_usd,created_at:job.created_at,error:job.error,url};
}
function validImage(v:unknown):v is string {
 // Max 4 MB raw; only raster data URI, never arbitrary remote URLs or SVG.
 if(typeof v!=="string"||v.length>5_600_000||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))return false;
 const base=v.slice(v.indexOf(",")+1);try{const bytes=atob(base.slice(0,16));return v.startsWith("data:image/png")?bytes.startsWith("\x89PNG"):v.startsWith("data:image/jpeg")?bytes.startsWith("\xff\xd8\xff"):bytes.startsWith("RIFF")&&bytes.slice(8,12)==="WEBP";}catch{return false;}
}
async function submit(input:any,user:{id:string;email?:string;email_confirmed_at?:string}){
 const k=input.kind as Kind;
 if(!Object.hasOwn(falModels,k)||!uuid(input.id))return bad("Üretim bilgisi geçersiz.");
 const prior=await getJob(input.id,user.id);if(prior)return reply(await view(prior));
 if(!enabled(k))return bad("Bu AI motoru henüz etkin değil. Yönetici sağlayıcı ve bütçe ayarlarını yapmalı.",503);
 if(!(await planOf(db,user.id)).premium&&!isBoss(user))return bad("Üretken medya Premium üyelere açık.",403);
 if(input.consent!==true)return bad("Fotoğraf ve tarifin üretim sağlayıcısına gönderilmesini onaylayın.");
 const prompt=typeof input.prompt==="string"?input.prompt.trim().slice(0,1500):"";
 const image=input.image;
 if(k==="video"&&(!prompt||!["16:9","9:16","1:1"].includes(input.ratio)))return bad("Video tarifi veya biçimi eksik.");
 if(k!=="video"&&!validImage(image))return bad("En fazla 4 MB PNG, JPEG veya WebP yükleyin.");
 if(k==="object"&&!prompt)return bad("Silinecek nesneyi tarif edin.");
 // No client-selectable models, durations, price or endpoint.
 const {data:reserved,error}=await db.rpc("reserve_studio_job",{p_id:input.id,p_user:user.id,p_kind:k,p_model:models[k],p_cost:cost(k),p_budget:budget(),p_limit:daily()});
 if(error)throw error;
 if(reserved==="duplicate"){const again=await getJob(input.id,user.id);return again?reply(await view(again)):bad("İşlem kimliği kullanılmış.",409);}
 if(reserved!=="reserved")return bad(reserved==="quota"?"Günlük üretim hakkınız doldu.":"Günlük AI üretim bütçesi doldu.",429);
 const job=(await getJob(input.id,user.id))!;
 if(k==="video"&&job.model!==falModels.video){
  // Cloudflare yanıtı video hazır olunca döner (30-120 sn). Kullanıcı beklemez: iş arkada sürer, sayfa durumu sorar.
  await update(job,{state:"running"});
  // deno-lint-ignore no-explicit-any
  const work=cloudflareVideo(job,prompt,input.ratio);(globalThis as any).EdgeRuntime?.waitUntil(work)??await work;
  return reply(await view(job));
 }
 const body=k==="video"?{prompt,aspect_ratio:input.ratio,resolution:"720p",duration:"5",enable_safety_checker:true,multi_shots:false}
 :k==="background"?{image_url:image,output_format:"png"}:{image_url:image,prompt:"Remove only the following object and realistically reconstruct the area behind it, preserve all other elements and composition: "+prompt,output_format:"png",safety_tolerance:"2"};
 try{
  const endpoint=new URL(queue+models[k]);
  if(env("STUDIO_WEBHOOK_ENABLED")==="true"&&env("FAL_WEBHOOK_USER_ID"))endpoint.searchParams.set("fal_webhook",env("SUPABASE_URL")+"/functions/v1/ai-studio?callback=fal");
  const response=await fetch(endpoint,{method:"POST",headers:authHeaders(),body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!uuid(data?.request_id)){
   // A 5xx/timeout may have submitted and incurred a cost. Never retry automatically.
   await update(job,{state:response.status>=400&&response.status<500?"failed":"unknown",error:"Sağlayıcı gönderimi doğrulanamadı. Yeni işlem başlatmadan önce yöneticinize danışın."});
  }else await update(job,{state:"queued",provider_id:data.request_id});
 }catch{await update(job,{state:"unknown",error:"Sağlayıcı gönderimi belirsiz. Aynı işlem otomatik tekrarlanmayacak."});}
 return reply(await view(job));
}
async function cloudflareVideo(job:Job,prompt:string,ratio:string){
 try{
  const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run`,{method:"POST",
   headers:{Authorization:"Bearer "+env("CLOUDFLARE_API_TOKEN"),"Content-Type":"application/json"},signal:AbortSignal.timeout(380_000),
   body:JSON.stringify({model:job.model,input:{prompt,aspect_ratio:ratio,duration:Number(env("STUDIO_VIDEO_SECONDS"))||5,quality:env("STUDIO_VIDEO_QUALITY")||"720p",generate_audio:env("STUDIO_VIDEO_AUDIO")!=="false"}})});
  const j=await r.json().catch(()=>null);
  const url=j?.result?.video??j?.result?.result?.video;
  if(!r.ok||typeof url!=="string"){
   console.error("cloudflare video olmadı",r.status,JSON.stringify(j?.errors??j?.error??"").slice(0,300));
   // 4xx: istek reddedildi, ücret alınmadı. 5xx: belirsiz, otomatik tekrar yok.
   await update(job,{state:r.status>=400&&r.status<500?"failed":"unknown",error:r.status===402||/credit|balance|funds/i.test(JSON.stringify(j??""))?"Cloudflare video kredisi yetersiz. Yönetici kredi yüklemeli.":r.status>=400&&r.status<500?"Video tarifi kabul edilmedi. Tarifi değiştirip yeniden deneyin.":"Video sağlayıcısı yanıt vermedi. Otomatik tekrar yapılmayacak."});
   return;
  }
  await storeOutput(job,{video:{url}});
 }catch(e){
  console.error("cloudflare video hatası",e instanceof Error?e.message:e);
  await update(job,{state:"unknown",error:"Video sonucu alınamadı. Otomatik tekrar yapılmayacak."}).catch(()=>{});
 }
}
const trustedMedia=(h:string)=>h==="fal.media"||h.endsWith(".fal.media")||h==="pixverse.ai"||h.endsWith(".pixverse.ai")||h.endsWith(".cloudflare.com")||h.endsWith(".r2.dev")||h.endsWith(".cloudflarestorage.com");
async function fetchOutput(url:unknown,kind:Kind){
 if(typeof url!=="string")throw Error("result URL");
 const u=new URL(url);
 // Only provider-owned media CDN, no redirects/SSRF and no credentials.
 if(u.protocol!=="https:"||u.username||u.password||u.port||!trustedMedia(u.hostname))throw Error("untrusted result URL");
 const r=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(25000)});
 let type=(r.headers.get("content-type")??"").split(";")[0];
 if(kind==="video"&&type==="application/octet-stream"&&u.pathname.endsWith(".mp4"))type="video/mp4";
 const types=kind==="video"?["video/mp4"]:["image/png","image/jpeg","image/webp"];
 if(!r.ok||!r.body||!types.includes(type)||Number(r.headers.get("content-length")??0)>50*1024*1024)throw Error("result file");
 const reader=r.body.getReader();let total=0;const parts:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>50*1024*1024)throw Error("result size");parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
 if(!total)throw Error("empty result");
 return {blob:new Blob(parts as BlobPart[],{type}),type};
}
async function storeOutput(job:Job,payload:any){
 if(job.state==="complete"||job.state==="failed")return;
  const output=job.kind==="video"?payload.video:job.kind==="background"?payload.image:payload.images?.[0];
  const {blob,type}=await fetchOutput(output?.url,job.kind);
  const path=job.user_id+"/"+job.id+"."+({ "video/mp4":"mp4","image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[type]??"bin");
  const {error}=await bucket.upload(path,blob,{contentType:type,upsert:true});
  if(error)throw error;
  await update(job,{state:"complete",result_path:path,error:null});
}
let keysCache:{at:number;keys:JsonWebKey[]}|null=null;
async function webhook(req:Request){
 if(env("STUDIO_WEBHOOK_ENABLED")!=="true"||!env("FAL_WEBHOOK_USER_ID"))return bad("Callback disabled.",404);
 // Reject unsolicited callbacks before downloading JWKS.
 if(req.headers.get("x-fal-webhook-user-id")!==env("FAL_WEBHOOK_USER_ID")||!req.headers.get("x-fal-webhook-signature")||Number(req.headers.get("content-length")??0)>1000000)return bad("Invalid callback.",401);
 const raw=new Uint8Array(await req.arrayBuffer());if(raw.length>1000000)return bad("Callback too large.",413);
 if(!keysCache||Date.now()-keysCache.at>3600000){
  const r=await fetch("https://rest.fal.ai/.well-known/jwks.json",{signal:AbortSignal.timeout(8000),redirect:"error"});if(!r.ok)return bad("Unable to verify.",503);
  const j=await r.json();keysCache={at:Date.now(),keys:Array.isArray(j.keys)?j.keys:[]};
 }
 const verified=await verifyFal(req.headers,raw,keysCache.keys);if(!verified||!uuid(verified))return bad("Invalid signature.",401);
 const payload=JSON.parse(new TextDecoder().decode(raw));if(payload.request_id!==verified)return bad("Invalid request ID.",400);
 const {data,error}=await db.from("ai_studio_jobs").select("*").eq("provider_id",verified).maybeSingle();
 if(error)throw error;if(!data)return bad("Job not yet recorded.",503);
 const job=data as Job;if(["complete","failed"].includes(job.state))return reply({ok:true});
 if(payload.status==="ERROR"){await update(job,{state:"failed",error:"Üretim sağlayıcıda başarısız oldu."});return reply({ok:true});}
 if(payload.status!=="OK"||!payload.payload)return bad("Result not available.",503);
 await storeOutput(job,payload.payload);return reply({ok:true});
}
async function poll(job:Job){
 if(job.state==="submitting"&&Date.now()-Date.parse(job.created_at)>120000)await update(job,{state:"unknown",error:"Gönderim doğrulanamadı. Otomatik tekrar yapılmayacak."});
 // Cloudflare işleri arkada sürer; 10 dakikada bitmeyen iş durdu sayılır
 if(job.state==="running"&&!job.provider_id&&Date.now()-Date.parse(job.created_at)>600000)await update(job,{state:"unknown",error:"Video zamanında bitmedi. Otomatik tekrar yapılmayacak."});
 if(!job.provider_id||!["queued","running"].includes(job.state))return view(job);
 if(!env("FAL_KEY"))return view(job);
 const root=queue+job.model.split("/").slice(0,2).join("/")+"/requests/"+job.provider_id;
 try{
  const r=await fetch(root+"/status",{headers:authHeaders(),signal:AbortSignal.timeout(10000)});
  const status=await r.json().catch(()=>null);
  if(!r.ok){if(r.status===404&&Date.now()-Date.parse(job.created_at)>3600000)await update(job,{state:"failed",error:"Sağlayıcı sonucu artık erişilebilir değil."});return view(job);}
  if(status?.status==="IN_PROGRESS"){if(job.state!=="running")await update(job,{state:"running"});return view(job);}
  if(status?.status!=="COMPLETED")return view(job);
  const result=await fetch(root,{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
  if(!result.ok){if(result.status>=400&&result.status<500)await update(job,{state:"failed",error:"Üretim tamamlanamadı."});return view(job);}
  const payload=await result.json();
  await storeOutput(job,payload);
 }catch{ // Preserve job and let the user retry status, never submit a second job.
  if(Date.now()-Date.parse(job.created_at)>86400000)await update(job,{state:"failed",error:"Sonuç alınamadı veya saklanamadı."});
 }
 return view(job);
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return bad("Yöntem desteklenmiyor.",405);
 if(new URL(req.url).searchParams.get("callback")==="fal"){try{return await webhook(req);}catch{return bad("Callback could not be processed.",503);}}
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 const {data:{user}}=await db.auth.getUser(token);
 if(!user)return bad("Oturum gerekli.",401);
 try{
  if(Number(req.headers.get("content-length")??0)>6_000_000)return bad("Dosya çok büyük.",413);
  const raw=await req.text();if(raw.length>6_000_000)return bad("Dosya çok büyük.",413);
  const input=JSON.parse(raw);
  if(input.action==="capabilities")return reply({available:Object.fromEntries(Object.keys(falModels).map(k=>[k,enabled(k as Kind)])),premium:(await planOf(db,user.id)).premium||isBoss(user),costs:Object.fromEntries(Object.keys(falModels).map(k=>[k,enabled(k as Kind)?cost(k as Kind):null])),daily:daily()});
  if(input.action==="start")return await submit(input,user);
  if(input.action==="list"){
   const {data,error}=await db.from("ai_studio_jobs").select("*").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30);
   if(error)throw error;return reply({jobs:await Promise.all((data as Job[]).map(view))});
  }
  if(input.action==="poll"&&uuid(input.id)){const job=await getJob(input.id,user.id);return job?reply(await poll(job)):bad("İş bulunamadı.",404);}
  if(input.action==="metrics"){
   if(!isBoss(user))return bad("Yönetici yetkisi gerekli.",403);
   const hours=[24,168,720].includes(input.hours)?input.hours:24;
   const {data,error}=await db.rpc("ai_metrics",{p_hours:hours});if(error)throw error;return reply(data);
  }
  return bad("İşlem tanınmadı.");
 }catch{console.error("ai-studio request failed");return bad("İşlem şu an tamamlanamadı.",500);}
});
