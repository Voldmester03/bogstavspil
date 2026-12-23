const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const enc=new TextEncoder(),dec=new TextDecoder();
const rnd=n=>{const a=crypto.getRandomValues(new Uint8Array(n));return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')};
const unb=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
function link(room,keyText,sub,pub,on,onLink){
 let ws,up=false,b=0,buf=new Uint8Array(),last=0,dead=false,wait=0,seq=Promise.resolve();
 const key=crypto.subtle.importKey('raw',unb(keyText),'AES-GCM',false,['encrypt','decrypt']);
 const str=x=>{const a=enc.encode(x);return [a.length>>8,a.length&255,...a]};
 const pkt=(h,body)=>{const n=[];let k=body.length;do{let d=k%128;k=k>>7;n.push(k?d|128:d)}while(k);return new Uint8Array([h,...n,...body])};
 const raw=p=>{if(ws?.readyState==1)ws.send(p)};
 const again=()=>{if(dead)return;clearTimeout(wait);wait=setTimeout(open,1200)};
 const drop=()=>{const o=ws;ws=null;if(o){o.onclose=o.onmessage=o.onerror=o.onopen=null;try{o.close()}catch{}}if(up){up=false;onLink(false)}b=(b+1)%BROKERS.length;again()};
 function open(){
  buf=new Uint8Array();last=Date.now();
  try{ws=new WebSocket(BROKERS[b],'mqtt')}catch{return drop()}
  ws.binaryType='arraybuffer';
  ws.onopen=()=>raw(pkt(0x10,[...str('MQTT'),4,2,0,30,...str('n'+rnd(9))]));
  ws.onclose=ws.onerror=drop;
  ws.onmessage=e=>{const a=new Uint8Array(e.data),j=new Uint8Array(buf.length+a.length);j.set(buf);j.set(a,buf.length);buf=j;last=Date.now();
   for(;;){let i=1,len=0,m=1,d;do{if(i>=buf.length)return;d=buf[i++];len+=(d&127)*m;m*=128}while(d&128);
    if(buf.length<i+len)return;const h=buf[0],body=buf.slice(i,i+len);buf=buf.slice(i+len);
    if(h>>4==2){if(body[1])return drop();raw(pkt(0x82,[0,1,...str(`bogstavspil/${room}/${sub}`),0]))}
    else if(h>>4==9){up=true;onLink(true)}
    else if(h>>4==3){const t=(body[0]<<8|body[1])+2;seq=seq.then(async()=>{try{on(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:body.slice(t,t+12)},await key,body.slice(t+12)))))}catch(e){if(e.name!='OperationError')console.warn(e)}})}
   }};
 }
 const beat=setInterval(()=>{if(!ws)return;if(Date.now()-last>(up?40000:7000))return drop();if(up)raw(new Uint8Array([0xC0,0]))},7000);
 open();
 let ud=Promise.resolve();
 return {next:drop,close(){dead=true;clearInterval(beat);clearTimeout(wait);if(ws){ws.onclose=null;ws.close()}},
  send(o){return ud=ud.then(()=>this.nu(o)).catch(()=>{})},
  async nu(o){if(!up)return;const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key,enc.encode(JSON.stringify(o))));raw(pkt(0x30,[...str(`bogstavspil/${room}/${pub}`),...iv,...c]))}};
}
