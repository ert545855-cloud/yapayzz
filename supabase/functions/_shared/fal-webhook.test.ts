import {verifyFal} from "./fal-webhook.ts";
Deno.test("signed webhook validates, tampered body and stale timestamp fail",async()=>{
 const kp=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]) as CryptoKeyPair;
 const key=await crypto.subtle.exportKey("jwk",kp.publicKey);
 const id="00000000-0000-4000-8000-000000000001", user="fixture",ts=String(Math.floor(Date.now()/1000));
 const body=new TextEncoder().encode('{"status":"OK"}');
 const hex=(b:Uint8Array)=>Array.from(b,v=>v.toString(16).padStart(2,"0")).join("");
 const hash=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",body)));
 const message=new TextEncoder().encode([id,user,ts,hash].join("\n"));
 const signature=hex(new Uint8Array(await crypto.subtle.sign("Ed25519",kp.privateKey,message)));
 const headers=new Headers({"x-fal-webhook-request-id":id,"x-fal-webhook-user-id":user,"x-fal-webhook-timestamp":ts,"x-fal-webhook-signature":signature});
 if(await verifyFal(headers,body,[key])!==id)throw Error("valid signature rejected");
 if(await verifyFal(headers,new TextEncoder().encode('{"status":"ERROR"}'),[key])!==null)throw Error("tampered body accepted");
 if(await verifyFal(headers,body,[key],Date.now()+600000)!==null)throw Error("expired signature accepted");
});
