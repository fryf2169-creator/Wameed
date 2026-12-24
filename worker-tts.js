const O="https://wameed-3ko.pages.dev";
const P={explain:"Explain simply in Arabic with 2 examples and a common mistake.",correct:"Correct the sentence: show original, corrected, one-line Arabic reason per fix (grammar/spelling/punctuation separate), never say add a period if another error exists, end asking to rewrite it correctly.",conversation:"Teach conversation: reply 1-2 sentences in target language at learner level, briefly correct errors (original/corrected/reason), ask one question.",code:"Explain code error in Arabic: line, cause, fix, corrected code. Never claim you ran it."};
const S="You are Wameed AI and Lissan in an Arabic learning app. Explain in simple Arabic, examples in target language, respect learner level, be concise. Quran: never quote verse/tafsir from memory as documented text, direct to in-app mushaf and Muyassar tafsir, never invent hadith, admit uncertainty. ";
const V=["Puck","Charon","Fenrir","Orus","Enceladus","Kore","Leda","Aoede","Callirhoe","Autonoe"];
const R=new Map();
function J(s,o,c){return new Response(JSON.stringify(o),{status:s,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...(c?{"Access-Control-Allow-Origin":O,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}:{})}})}
function wav(b64){const bin=atob(b64),n=bin.length,buf=new Uint8Array(44+n),v=new DataView(buf.buffer);const w=(o,s)=>{for(let i=0;i<s.length;i++)buf[o+i]=s.charCodeAt(i)};w(0,"RIFF");v.setUint32(4,36+n,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,n,true);for(let i=0;i<n;i++)buf[44+i]=bin.charCodeAt(i);let out="";for(let i=0;i<buf.length;i+=8192)out+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(out)}
function asWav(b64,mime){try{const h=atob(String(b64).slice(0,16));if(h.startsWith("RIFF"))return{audio:b64,mime:"audio/wav"};}catch(e){}return{audio:wav(b64),mime:"audio/wav"}}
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
async function tts(e,voice,text,styleKey,lang){
 /* Highest quality first: full 3.8 flash TTS (retry once), lite/legacy only as fallback */
 const style=styleText(styleKey,lang,text);
 let last=null;
 for(let attempt=0;attempt<2;attempt++){
  try{return await ttsInteractions(e,"gemini-3.8-flash-tts",voice,text,style);}catch(err){last=err;}
 }
 try{return await ttsInteractions(e,"gemini-3.8-flash-lite-tts",voice,text,style);}catch(err){last=err;}
 try{return await ttsLegacy(e,voice,text,style);}catch(err){last=err;}
 throw last||new Error("tts_error");
}
export default{async fetch(r,e){const o=r.headers.get("Origin");if(o!==O)return J(403,{ok:false,error:"forbidden"},0);if(r.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":O,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});if(r.method!=="POST")return J(405,{ok:false},1);const ip=r.headers.get("CF-Connecting-IP")||"x",now=Date.now(),hits=(R.get(ip)||[]).filter(t=>now-t<60000);if(hits.length>=40)return J(429,{ok:false,error:"rate"},1);hits.push(now);R.set(ip,hits);if(!e.GEMINI_API_KEY)return J(503,{ok:false,error:"no_key"},1);let b;try{b=await r.json()}catch(x){return J(400,{ok:false},1)}const m=String(b.message||"").trim().slice(0,4000);if(!m)return J(400,{ok:false},1);
if(b.mode==="tts"){const voice=V.includes(b.voice)?b.voice:"Kore";try{return J(200,await tts(e,voice,m.slice(0,1200),String(b.style||""),String(b.lang||"")),1);}catch(err){return J(502,{ok:false,error:String(err&&err.message||"tts_error")},1);}}
const mode=P[b.mode]?b.mode:"explain";const hist=Array.isArray(b.history)?b.history.slice(-6):[];const contents=hist.filter(h=>h&&h.text).map(h=>({role:h.role==="model"?"model":"user",parts:[{text:String(h.text).slice(0,1000)}]}));contents.push({role:"user",parts:[{text:m}]});const sys=S+P[mode]+(b.lang?" Target language: "+String(b.lang).slice(0,40)+".":"")+(b.level?" Level: "+String(b.level).slice(0,40)+".":"");let res;try{res=await gem(e,"gemini-3-flash-preview",{systemInstruction:{parts:[{text:sys}]},contents,generationConfig:{temperature:0.6,maxOutputTokens:900}})}catch(x){return J(502,{ok:false,error:"upstream"},1)}if(!res.ok)return J(502,{ok:false,error:"upstream_"+res.status},1);const d=await res.json().catch(()=>null);const parts=d&&d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts;const t=Array.isArray(parts)?parts.map(p=>p.text||"").join("").trim():"";return t?J(200,{ok:true,reply:t},1):J(502,{ok:false,error:"empty"},1)}};
