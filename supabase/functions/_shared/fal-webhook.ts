// Verifies the documented fal ED25519 signature over request metadata and raw body hash.
const hex=(bytes:Uint8Array)=>[...bytes].map(v=>v.toString(16).padStart(2,"0")).join("");
const bytes=(s:string)=>Uint8Array.from(s.match(/../g)??[],x=>Number.parseInt(x,16));
const decoder=new TextEncoder();
export async function verifyFal(headers:Headers,body:Uint8Array<ArrayBuffer>,keys:JsonWebKey[],now=Date.now()):Promise<string|null>{
 const id=headers.get("x-fal-webhook-request-id"),user=headers.get("x-fal-webhook-user-id"),ts=headers.get("x-fal-webhook-timestamp"),sig=headers.get("x-fal-webhook-signature");
 if(!id||!user||!ts||!sig||!/^\d{10}$/.test(ts)||!/^[0-9a-f]{128}$/i.test(sig)||Math.abs(now/1000-Number(ts))>300)return null;
 const hash=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",body)));
 const msg=decoder.encode([id,user,ts,hash].join("\n"));
 for(const key of keys.slice(0,20))try{
  if(key.kty!=="OKP"||key.crv!=="Ed25519")continue;
  const k=await crypto.subtle.importKey("jwk",{kty:"OKP",crv:"Ed25519",x:key.x}, {name:"Ed25519"},false,["verify"]);
  if(await crypto.subtle.verify("Ed25519",k,bytes(sig),msg))return id;
 }catch{/* key rotation/invalid key */}
 return null;
}
