// Test fixture only, not a production entry point. Isolated deterministic AI API simulation.
import {createRoot} from "react-dom/client";
import "../src/styles.css";
import "../src/studio.css";
import "@fontsource-variable/onest";
import {applyLook,readLook} from "../src/lib/look.ts";
import {demoBackend,type Backend} from "../src/lib/backend.ts";
import {AiStudio,GlobalMetrics} from "../src/components/AiStudio.tsx";
import {useState} from "react";
const demo=demoBackend();
const jobs:any[]=[];
const pixel="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
const fixture:Backend={...demo,demo:false,aiStudio:async <T,>(action:string,input:Record<string,unknown>={})=>{
 if(action==="capabilities")return {available:{video:true,background:true,object:true},premium:true,costs:{video:.5,background:.01,object:.04},daily:3} as T;
 if(action==="list")return {jobs} as T;
 if(action==="start"){const j={id:input.id,kind:input.kind,state:"queued",estimated_usd:.04,created_at:new Date().toISOString()};jobs.push(j);return j as T;}
 if(action==="poll"){const j=jobs.find(j=>j.id===input.id);return {...j,state:"complete",url:pixel} as T;}
 if(action==="metrics")return {total_users:30,active_users:12,requests:20,successes:18,known_usd:1.24,unknown_attempts:3,studio_reserved_usd:2,studio_jobs:6,studio_completed:4,groups:[{kind:"provider_attempt",provider:"openrouter",model:"fixture",requests:20,successes:18,quotas:1,p95_ms:500,input_tokens:1000,output_tokens:500,known_usd:1.24,unknown_cost:3}]} as T;
 throw Error("unknown fixture action");
}};
function Page(){const [admin,setAdmin]=useState(false);return <div className="studio-shell"><button className="act" onClick={()=>setAdmin(v=>!v)}>Test yönetim paneli</button>{admin?<GlobalMetrics backend={fixture}/>:<AiStudio backend={fixture}/>}</div>;}
applyLook(readLook());createRoot(document.getElementById("root")!).render(<Page/>);
