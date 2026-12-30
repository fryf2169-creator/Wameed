const O="https://wameed-3ko.pages.dev";
const PREVIEW_RE=/^https:\/\/[a-z0-9-]+\.wameed-3ko\.pages\.dev$/i;

function allowedOrigin(r,e){const o=r.headers.get("Origin")||"";if(o===O||PREVIEW_RE.test(o))return o;const extra=String((e&&e.ALLOWED_ORIGINS)||"").split(",").map(x=>x.trim()).filter(Boolean);return extra.includes(o)?o:"";}
const P={explain:"Explain simply in Arabic with 2 examples and a common mistake.",correct:"Correct the sentence: show original, corrected, one-line Arabic reason per fix (grammar/spelling/punctuation separate), never say add a period if another error exists, end asking to rewrite it correctly.",conversation:"Teach conversation: reply 1-2 sentences in target language at learner level, briefly correct errors (original/corrected/reason), ask one question.",code:"Explain code error in Arabic: line, cause, fix, corrected code. Never claim you ran it."};
const S="You are Wameed AI and Lissan in an Arabic learning app. Explain in simple Arabic, examples in target language, respect learner level, be concise. Quran: never quote verse/tafsir from memory as documented text, direct to in-app mushaf and Muyassar tafsir, never invent hadith, admit uncertainty. ";
const V=["Puck","Charon","Fenrir","Orus","Enceladus","Kore","Leda","Aoede","Callirhoe","Autonoe"];
const R=new Map();
function J(s,o,origin){return new Response(JSON.stringify(o),{status:s,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...(origin?{"Access-Control-Allow-Origin":origin,"Access-Control-Max-Age":"86400","Vary":"Origin","Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}:{})}})}
function wav(b64,rate,channels,bits){const bin=atob(b64),n=bin.length,buf=new Uint8Array(44+n),v=new DataView(buf.buffer);const w=(o,s)=>{for(let i=0;i<s.length;i++)buf[o+i]=s.charCodeAt(i)};const bytesPerSample=Math.max(1,Math.round(bits/8)),blockAlign=channels*bytesPerSample;w(0,"RIFF");v.setUint32(4,36+n,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*blockAlign,true);v.setUint16(32,blockAlign,true);v.setUint16(34,bits,true);w(36,"data");v.setUint32(40,n,true);for(let i=0;i<n;i++)buf[44+i]=bin.charCodeAt(i);let out="";for(let i=0;i<buf.length;i+=8192)out+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(out)}
/* S79: respect the upstream mime instead of assuming PCM 24k/16/mono.
   Real containers (wav/mp3/ogg/...) pass through untouched; raw PCM
   (audio/L16, audio/pcm, or unknown) is wrapped using rate/channels/
   bits parsed from the mime, defaulting to Gemini's 24kHz/16-bit/mono. */
function asWav(b64,mime){
 const m=String(mime||"").toLowerCase();
 try{const h=atob(String(b64).slice(0,16));if(h.startsWith("RIFF"))return{audio:b64,mime:"audio/wav"};if(h.startsWith("ID3")||h.startsWith("OggS"))return{audio:b64,mime:m.split(";")[0]||"audio/mpeg"};}catch(e){}
 if(m&&!/(^|\/)l?16|pcm|raw/.test(m)&&m.indexOf("audio/")===0)return{audio:b64,mime:m.split(";")[0]};
 const rate=parseInt((m.match(/rate=(\d+)/)||[])[1],10)||24000;
 const channels=parseInt((m.match(/channels=(\d+)/)||[])[1],10)||1;
 const bits=/l8|8-bit/.test(m)?8:16;
 return{audio:wav(b64,rate,channels,bits),mime:"audio/wav"};
}
async function gem(e,model,body){return fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":e.GEMINI_API_KEY},body:JSON.stringify(body)})}
const STYLES={
 makhraj:"Highest quality clear Modern Standard Arabic (fusha) teacher voice. Very slow, deliberate pace. Articulate every letter precisely from its correct articulation point (makhraj), especially throat and emphatic letters. Respect every diacritic (tashkeel) exactly as written. Pause clearly between words. Calm, warm, crystal-clear pronunciation. Read only the given text, add nothing.",
 egyptian:"Speak like a real Egyptian person in natural connected Egyptian Arabic (masri), warm and friendly like a tutor sitting with the learner. Normal conversational speed, smooth connected sentences with natural intonation, never word-by-word, never slow or choppy, never robotic. Short natural pauses only at punctuation. Pronounce Egyptian dialect words the Egyptian way. Respect diacritics as written. Read only the given text, add nothing, no English, no fusha newsreader tone.",
 saudi:"Speak like a real Saudi person in natural connected Saudi Arabic (Najdi-leaning everyday Saudi), warm and friendly like a tutor. Normal conversational speed, smooth connected sentences, natural Saudi intonation and pronunciation of dialect words (وش، أبغى، مرة، زين) the Saudi way, never Egyptian or Levantine accent, never word-by-word or robotic. Short pauses only at punctuation. Read only the given text, add nothing, no English.",
 levantine:"Speak like a real Levantine person in natural connected Levantine Arabic (Syrian/Lebanese everyday speech), warm and friendly like a tutor. Normal conversational speed, smooth connected sentences, natural Levantine intonation and pronunciation of dialect words (شو، بدي، هلق، كتير، منيح) the Levantine way, never Egyptian or Gulf accent, never word-by-word or robotic. Short pauses only at punctuation. Read only the given text, add nothing, no English.",
 moroccan:"Speak like a real Moroccan person in natural connected Moroccan Darija, warm and friendly like a tutor. Normal conversational speed, smooth connected sentences, natural Moroccan intonation and pronunciation of Darija words (كيداير، لاباس، بغيت، بزاف، مزيان، غادي) the Moroccan way, never Egyptian or Levantine accent, never word-by-word or robotic. Short pauses only at punctuation. Read only the given text, add nothing, no English.",
 fusha:"Speak in clear Modern Standard Arabic (fusha) like a warm professional teacher: correct grammar and endings, natural connected sentences at a calm conversational pace, precise articulation of emphatic and throat letters, respect diacritics as written, never dialectal, never word-by-word or robotic. Short pauses only at punctuation. Read only the given text, add nothing, no English.",
 arabic:"Warm, natural human Arabic teacher voice with an Egyptian-friendly tone, friendly and encouraging like a real tutor. Natural conversational pace in connected sentences, never word-by-word or robotic: gentle intonation, short pauses at punctuation. Respect every diacritic (tashkeel) exactly as written; articulate emphatic and throat letters precisely. Read only the given text, add nothing, no English.",
 "":"natural, clear, friendly reading pace"
};
function styleText(style,lang,text){
 if(STYLES[style])return STYLES[style];
 const ar=String(lang||"").toLowerCase().startsWith("ar")||/[\u0600-\u06FF]/.test(String(text||""));
 return ar?STYLES.egyptian:STYLES[""];
}
async function ttsInteractions(e,model,voice,text,style){
 const res=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":e.GEMINI_API_KEY},body:JSON.stringify({model,store:false,input:[{type:"user_input",content:[{type:"text",text,annotations:[{type:"speech_metadata",style:style}]}]}],response_format:{type:"audio"},generation_config:{speech_config:[{voice}]}})});
 if(!res.ok)throw new Error("tts_"+res.status);
 const d=await res.json().catch(()=>null);
 let found=null;
 const steps=(d&&d.steps)||[];
 for(const st of steps){for(const c of (st.content||[])){if(c&&c.data&&(c.type==="audio"||c.mime_type||c.mimeType))found=c;}}
 if(!found&&d&&d.output_audio&&d.output_audio.data)found=d.output_audio;
 if(!found||!found.data)throw new Error("tts_empty");
 const out=asWav(found.data,found.mime_type||found.mimeType);
 return{ok:true,audio:out.audio,mime:out.mime,voice,model};
}
async function ttsLegacy(e,voice,text,style){
 const res=await gem(e,"gemini-2.5-flash-preview-tts",{contents:[{role:"user",parts:[{text:style+" Text: "+text}]}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}});
 if(!res.ok)throw new Error("tts_"+res.status);
 const d=await res.json().catch(()=>null);
 const part=d&&d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts&&d.candidates[0].content.parts.find(p=>p.inlineData);
 if(!part)throw new Error("tts_empty");
 const out=asWav(part.inlineData.data,part.inlineData.mimeType);
 return{ok:true,audio:out.audio,mime:out.mime,voice,model:"gemini-2.5-flash-preview-tts"};
}
function ttsStatus(err){const m=String(err&&err.message||"").match(/^tts_(\d+)$/);return m?parseInt(m[1],10):0;}
/* Same-model retry only when transient (network/empty/429/5xx).
   Fallback to another model also on 404 (model unavailable).
   400/401/403 fail fast: same key+request would fail on every model. */
function ttsRetryable(err){const s=ttsStatus(err);return s===0||s===429||s>=500;}
function ttsFallbackable(err){const s=ttsStatus(err);return s===0||s===404||s===429||s>=500;}
async function tts(e,voice,text,styleKey,lang){
 /* Highest quality first: full 3.8 flash TTS (retry once if transient), lite/legacy only as fallback */
 const style=styleText(styleKey,lang,text);
 let last=null;
 for(let attempt=0;attempt<2;attempt++){
  try{return await ttsInteractions(e,"gemini-3.8-flash-tts",voice,text,style);}
  catch(err){last=err;if(!ttsRetryable(err))break;}
 }
 if(ttsFallbackable(last)){
  try{return await ttsInteractions(e,"gemini-3.8-flash-lite-tts",voice,text,style);}catch(err){last=err;}
 }
 if(ttsFallbackable(last)){
  try{return await ttsLegacy(e,voice,text,style);}catch(err){last=err;}
 }
 throw last||new Error("tts_error");
}

/* ===== WAMEED S85 backend (fixed): cloud auth/sync, leaderboard, push registry,
   server code-run, pronunciation. Requires D1 binding DB + AUTH_SECRET secret.
   Without them these routes return 503 honestly; AI/TTS above keep working.
   Push SEND is NOT implemented (no VAPID keys/sender yet) - subscriptions are
   only stored; /api/push/status says so plainly. Do not claim Push works. */
function b64urlBytes(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function b64url(str){return b64urlBytes(new TextEncoder().encode(str));} // UTF-8 safe: Arabic names OK
function fromB64url(str){str=String(str).replace(/-/g,"+").replace(/_/g,"/");while(str.length%4)str+="=";const bin=atob(str);return Uint8Array.from(bin,c=>c.charCodeAt(0));}
function toHex(buf){return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");}
async function hashPassword(pw,salt){const enc=new TextEncoder();const key=await crypto.subtle.importKey("raw",enc.encode(pw),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:100000,hash:"SHA-256"},key,256);return toHex(bits);}
async function signToken(payload,secret){const data=b64url(JSON.stringify({alg:"HS256",typ:"JWT"}))+"."+b64url(JSON.stringify(payload));const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(data));return data+"."+b64urlBytes(new Uint8Array(sig));}
async function verifyToken(token,secret){try{const p=String(token||"").split(".");if(p.length!==3)return null;const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);const ok=await crypto.subtle.verify("HMAC",key,fromB64url(p[2]),new TextEncoder().encode(p[0]+"."+p[1]));if(!ok)return null;const payload=JSON.parse(new TextDecoder().decode(fromB64url(p[1])));if(payload.exp&&Date.now()>payload.exp)return null;return payload;}catch(e){return null;}}
async function requireAuth(req,env){if(!env.AUTH_SECRET)return null;const m=(req.headers.get("Authorization")||"").match(/^Bearer\s+(.+)$/i);return m?verifyToken(m[1],env.AUTH_SECRET):null;}
function weekKey(){const d=new Date();const j=new Date(d.getUTCFullYear(),0,1);const w=Math.ceil((((d-j)/86400000)+j.getUTCDay()+1)/7);return d.getUTCFullYear()+"-W"+String(w).padStart(2,"0");}
const LOGIN_FAIL=new Map();
async function handleS85(path,req,env,origin,url){
 const now=Date.now();
 if(path==="/api/push/status"&&req.method==="GET")return J(200,{ok:true,pushSend:false,note:"Push sending not configured yet (no VAPID sender). Subscriptions can be stored only."},origin);
 if(path==="/api/leaderboard"&&req.method==="GET"){
   if(!env.DB)return J(503,{ok:false,error:"db_not_configured"},origin);
   const period=url.searchParams.get("period")==="week"?"week":"all";
   const limit=Math.max(5,Math.min(100,parseInt(url.searchParams.get("limit")||"50",10)||50));
   const stmt=period==="week"?env.DB.prepare("SELECT name,avatar,weekly_xp AS xp,streak FROM users WHERE week_key=? ORDER BY weekly_xp DESC,streak DESC LIMIT ?").bind(weekKey(),limit)
     :env.DB.prepare("SELECT name,avatar,xp,streak FROM users ORDER BY xp DESC,streak DESC LIMIT ?").bind(limit);
   const r=await stmt.all();return J(200,{ok:true,period,leaderboard:r.results||[]},origin);
 }
 if(req.method!=="POST")return J(405,{ok:false,error:"method_not_allowed"},origin);
 const b=await req.json().catch(()=>({}));
 if(path==="/api/auth/register"||path==="/api/auth/login"){
   if(!env.DB||!env.AUTH_SECRET)return J(503,{ok:false,error:"db_or_secret_not_configured"},origin);
   const email=String(b.email||"").trim().toLowerCase(),password=String(b.password||"");
   if(path.endsWith("register")){
     const name=String(b.name||"متعلم وميض").trim().slice(0,60)||"متعلم وميض";
     if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||password.length<8)return J(400,{ok:false,error:"invalid_email_or_password_min8"},origin);
     const id=crypto.randomUUID(),salt=toHex(crypto.getRandomValues(new Uint8Array(16)));
     try{await env.DB.prepare("INSERT INTO users (id,email,name,password_hash,password_salt,week_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)").bind(id,email,name,await hashPassword(password,salt),salt,weekKey(),now,now).run();}
     catch(e){return J(409,{ok:false,error:"email_exists"},origin);}
     return J(201,{ok:true,token:await signToken({sub:id,email,name,exp:now+14*86400000},env.AUTH_SECRET),user:{id,email,name,xp:0,streak:0,gems:20,hearts:5}},origin);
   }
   const failKey=email+"|"+(req.headers.get("CF-Connecting-IP")||"x");
   const fails=(LOGIN_FAIL.get(failKey)||[]).filter(t=>now-t<900000);
   if(fails.length>=8)return J(429,{ok:false,error:"too_many_attempts"},origin);
   const row=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
   if(!row||await hashPassword(password,row.password_salt)!==row.password_hash){fails.push(now);LOGIN_FAIL.set(failKey,fails);return J(401,{ok:false,error:"invalid_credentials"},origin);}
   LOGIN_FAIL.delete(failKey);
   return J(200,{ok:true,token:await signToken({sub:row.id,email:row.email,name:row.name,exp:now+14*86400000},env.AUTH_SECRET),user:{id:row.id,email:row.email,name:row.name,xp:row.xp,streak:row.streak,gems:row.gems,hearts:row.hearts}},origin);
 }
 // everything below costs money/compute or writes user data: auth required
 const u=await requireAuth(req,env);
 if(!u)return J(401,{ok:false,error:"unauthorized"},origin);
 if(path==="/api/progress/get"){
   if(!env.DB)return J(503,{ok:false,error:"db_not_configured"},origin);
   const p=await env.DB.prepare("SELECT data_json,updated_at FROM progress WHERE user_id=?").bind(u.sub).first();
   return J(200,{ok:true,data:p?JSON.parse(p.data_json):null,updatedAt:p?p.updated_at:0},origin);
 }
 if(path==="/api/progress/save"){
   if(!env.DB)return J(503,{ok:false,error:"db_not_configured"},origin);
   const data=(b.data&&typeof b.data==="object")?b.data:{};
   const prev=await env.DB.prepare("SELECT xp,weekly_xp,week_key,gems FROM users WHERE id=?").bind(u.sub).first();
   if(!prev)return J(404,{ok:false,error:"user_not_found"},origin);
   // anti-cheat caps: XP can only grow <=1000 per save, total <=1,000,000; gems <=+200/save
   const claimedXp=Math.max(0,Math.min(1000000,parseInt(data.xp||0,10)||0));
   const xp=Math.max(prev.xp||0,Math.min(claimedXp,(prev.xp||0)+1000));
   const delta=xp-(prev.xp||0),wk=weekKey();
   const weeklyXp=prev.week_key===wk?(prev.weekly_xp||0)+delta:delta;
   const gems=Math.max(0,Math.min(100000,Math.min(parseInt(data.gems||0,10)||0,(prev.gems||0)+200)));
   const streak=Math.max(0,Math.min(5000,parseInt(data.streak||0,10)||0));
   const hearts=Math.max(0,Math.min(10,parseInt(data.hearts??5,10)||0));
   const clean=Object.assign({},data,{xp,gems,streak,hearts});
   await env.DB.batch([
     env.DB.prepare("INSERT INTO progress (user_id,data_json,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data_json=excluded.data_json,updated_at=excluded.updated_at").bind(u.sub,JSON.stringify(clean).slice(0,200000),now),
     env.DB.prepare("UPDATE users SET xp=?,streak=?,gems=?,hearts=?,weekly_xp=?,week_key=?,updated_at=? WHERE id=?").bind(xp,streak,gems,hearts,weeklyXp,wk,now,u.sub)]);
   return J(200,{ok:true,xp,weeklyXp,streak,updatedAt:now},origin);
 }
 if(path==="/api/push/subscribe"||path==="/api/push/unsubscribe"){
   if(!env.DB)return J(503,{ok:false,error:"db_not_configured"},origin);
   if(path.endsWith("subscribe")){
     const sub=b.subscription||{};
     if(!String(sub.endpoint||"").startsWith("https://")||!sub.keys||!sub.keys.p256dh||!sub.keys.auth)return J(400,{ok:false,error:"invalid_subscription"},origin);
     await env.DB.prepare("INSERT INTO push_subscriptions (id,user_id,endpoint,p256dh,auth,tz,created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth WHERE push_subscriptions.user_id IS NULL OR push_subscriptions.user_id=excluded.user_id")
       .bind(crypto.randomUUID(),u.sub,String(sub.endpoint).slice(0,1000),String(sub.keys.p256dh).slice(0,500),String(sub.keys.auth).slice(0,500),String(b.tz||"Africa/Cairo").slice(0,60),now).run();
     return J(200,{ok:true,pushSend:false,note:"stored only; sending not configured yet"},origin);
   }
   await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?").bind(String(b.endpoint||""),u.sub).run();
   return J(200,{ok:true},origin);
 }
 if(path==="/api/run-code"){
   const LANG={python:["python","3.10.0"],javascript:["javascript","18.15.0"],js:["javascript","18.15.0"],cpp:["c++","10.2.0"],"c++":["c++","10.2.0"],c:["c","10.2.0"],java:["java","15.0.2"]};
   const spec=LANG[String(b.language||"").toLowerCase()],code=String(b.code||"").slice(0,12000);
   if(!spec||!code.trim())return J(400,{ok:false,error:"unsupported_lang_or_empty_code"},origin);
   const res=await fetch(env.CODE_RUNNER_URL||"https://emkc.org/api/v2/piston/execute",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({language:spec[0],version:spec[1],files:[{content:code}],stdin:String(b.stdin||"").slice(0,2000),run_timeout:3000,compile_timeout:10000})});
   if(!res.ok)return J(502,{ok:false,error:"runner_"+res.status},origin);
   const d=await res.json().catch(()=>null);
   return J(200,{ok:true,stdout:String(d&&d.run&&d.run.stdout||"").slice(0,8000),stderr:String(d&&d.run&&d.run.stderr||"").slice(0,4000),exitCode:d&&d.run?d.run.code:-1},origin);
 }
 if(path==="/api/pronounce"){
   if(!env.AZURE_SPEECH_KEY||!env.AZURE_SPEECH_REGION)return J(503,{ok:false,error:"azure_speech_not_configured"},origin);
   const text=String(b.text||"").trim().slice(0,400),audio=String(b.audio||"");
   const locale=/^(ar-EG|ar-SA|en-US|en-GB|fr-FR|de-DE|es-ES|it-IT|tr-TR)$/.test(String(b.locale||""))?b.locale:"ar-EG";
   if(!text||!audio||audio.length>2800000)return J(400,{ok:false,error:"missing_or_oversized_audio"},origin);
   let bytes;try{bytes=fromB64url(audio.replace(/\+/g,"-").replace(/\//g,"_"));}catch(e){return J(400,{ok:false,error:"bad_audio_b64"},origin);}
   const pa=b64url(JSON.stringify({ReferenceText:text,GradingSystem:"HundredMark",Granularity:"Phoneme",Dimension:"Comprehensive",EnableMiscue:true})); // UTF-8 safe for Arabic
   const res=await fetch("https://"+env.AZURE_SPEECH_REGION+".stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language="+encodeURIComponent(locale)+"&format=detailed",
     {method:"POST",headers:{"Ocp-Apim-Subscription-Key":env.AZURE_SPEECH_KEY,"Content-Type":String(b.mime||"audio/wav; codecs=audio/pcm; samplerate=16000").slice(0,100),"Pronunciation-Assessment":pa,"Accept":"application/json"},body:bytes});
   if(!res.ok)return J(502,{ok:false,error:"azure_"+res.status},origin);
   const d=await res.json().catch(()=>null),best=d&&d.NBest&&d.NBest[0];
   return J(200,{ok:true,transcript:best?best.Display||"":"",scores:best?best.PronunciationAssessment||{}:{},words:((best&&best.Words)||[]).map(w=>({word:w.Word,score:w.PronunciationAssessment?w.PronunciationAssessment.AccuracyScore:0,errorType:w.PronunciationAssessment?w.PronunciationAssessment.ErrorType:"None"}))},origin);
 }
 return J(404,{ok:false,error:"not_found"},origin);
}

export default{async fetch(r,e){const o=allowedOrigin(r,e);if(!o)return J(403,{ok:false,error:"forbidden"},null);const url=new URL(r.url);if(url.pathname.startsWith("/api/"))return handleS85(url.pathname,r,e,o,url);if(r.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":o,"Access-Control-Max-Age":"86400","Vary":"Origin","Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"}});if(r.method!=="POST")return J(405,{ok:false},o);const ip=r.headers.get("CF-Connecting-IP")||"x",now=Date.now();if(R.size>500){for(const [k,v] of R){if(!v.length||now-v[v.length-1]>=60000)R.delete(k);}}const hits=(R.get(ip)||[]).filter(t=>now-t<60000);if(hits.length>=40)return J(429,{ok:false,error:"rate"},o);hits.push(now);R.set(ip,hits);if(!e.GEMINI_API_KEY)return J(503,{ok:false,error:"no_key"},o);let b;try{b=await r.json()}catch(x){return J(400,{ok:false},o)}const m=String(b.message||"").trim().slice(0,4000);if(!m)return J(400,{ok:false},o);
if(b.mode==="tts"){const voice=V.includes(b.voice)?b.voice:"Kore";try{return J(200,await tts(e,voice,m.slice(0,1200),String(b.style||""),String(b.lang||"")),o);}catch(err){return J(502,{ok:false,error:String(err&&err.message||"tts_error")},o);}}
const mode=P[b.mode]?b.mode:"explain";const hist=Array.isArray(b.history)?b.history.slice(-6):[];const contents=[];for(const h of hist){if(!h||!h.text)continue;const role=h.role==="model"?"model":"user";const text=String(h.text).slice(0,1000);if(contents.length&&contents[contents.length-1].role===role)contents[contents.length-1].parts[0].text+="\n"+text;else contents.push({role,parts:[{text}]});}while(contents.length&&contents[0].role!=="user")contents.shift();if(contents.length&&contents[contents.length-1].role==="user")contents[contents.length-1].parts[0].text+="\n"+m;else contents.push({role:"user",parts:[{text:m}]});const LANGS=["english","french","german","spanish","italian","turkish","arabic","الإنجليزية","الفرنسية","الألمانية","الإسبانية","الإيطالية","التركية","العربية"];const langRaw=String(b.lang||"").trim().toLowerCase();const lang=LANGS.find(l=>langRaw===l||langRaw.startsWith(l))||"";const level=/^(a1|a2|b1|b2|c1|c2|beginner|intermediate|advanced|مبتدئ|متوسط|متقدم)$/i.test(String(b.level||"").trim())?String(b.level).trim():"";const sys=S+P[mode]+(lang?" Target language: "+lang+".":"")+(level?" Level: "+level+".":"");let res;try{res=await gem(e,"gemini-3-flash-preview",{systemInstruction:{parts:[{text:sys}]},contents,generationConfig:{temperature:0.6,maxOutputTokens:900}})}catch(x){return J(502,{ok:false,error:"upstream"},o)}if(!res.ok)return J(502,{ok:false,error:"upstream_"+res.status},o);const d=await res.json().catch(()=>null);const parts=d&&d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts;const t=Array.isArray(parts)?parts.map(p=>p.text||"").join("").trim():"";return t?J(200,{ok:true,reply:t},o):J(502,{ok:false,error:"empty"},o)}};
