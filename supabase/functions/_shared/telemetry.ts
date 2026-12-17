import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
export type Metric = {kind:string;provider:string;model?:string;status:"ok"|"error"|"quota"|"partial";duration_ms:number;input_tokens?:number;output_tokens?:number;cost_usd?:number};
export async function recordMetric(db:SupabaseClient,user_id:string,event:Metric) {
 try {
  const {error}=await db.from("ai_telemetry").insert({user_id,...event,duration_ms:Math.min(2147483647,Math.max(0,Math.round(event.duration_ms)))});
  if(error) console.warn("telemetry unavailable",error.code);
 } catch { console.warn("telemetry unavailable"); }
}
