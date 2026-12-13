import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export const subjects = ['التربية الإسلامية','اللغة العربية','اللغة الإنجليزية','الرياضيات','الأحياء','الكيمياء','الفيزياء','الاجتماعيات','الحاسوب'];
export const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export const hash = s => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export function passwordHash(p){const salt=token();return salt+':'+scryptSync(p,salt,64).toString('hex');}
export function equal(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function verifyPassword(p,h){const [salt,digest]=h.split(':');return equal(scryptSync(p,salt,64).toString('hex'),digest);}
export async function db(table,params={},options={}){
 const url=new URL('/rest/v1/'+table,process.env.NEXT_PUBLIC_SUPABASE_URL);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const r=await fetch(url,{...options,cache:'no-store',redirect:'error',headers:{apikey:process.env.SUPABASE_SECRET_KEY,'Content-Type':'application/json',...options.headers}});
 if(!r.ok)throw Error('Database request failed: '+r.status);const body=await r.text();return body?JSON.parse(body):null;
}
function cookie(req,name){return (req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}
export function isAdmin(req){const p=process.env.COMPUTER_PASSWORD,s=process.env.COMPUTER_SESSION_SECRET,m=/^(\d{10})\.([a-f0-9]{64})$/.exec(cookie(req,'hanan_computer_session'));return Boolean(p&&s?.length>=32&&m&&Number(m[1])>Date.now()/1000&&equal(m[2],createHmac('sha256',s).update(`session:${m[1]}:${p}`).digest('hex')));}
export async function teacher(req){const t=cookie(req,'hanan_teacher');if(!/^[a-f0-9]{64}$/.test(t))return null;const rows=await db('hanan_teacher_sessions',{select:'teacher_id',token_hash:'eq.'+hash(t),expires_at:'gt.'+new Date().toISOString()});if(!rows.length)return null;const [a]=await db('hanan_teachers',{select:'id,name,username,assignments,active',id:'eq.'+rows[0].teacher_id,active:'eq.true'});return a||null;}
export function teacherCookie(req,t,maxAge=28800){return `hanan_teacher=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(req.url).protocol==='https:'?'; Secure':''}`;}
export function allowed(a,s,student){return a.assignments.some(x=>(!s||x.subject===s)&&x.grade===student.grade&&x.section===student.section);}
export async function studentMap(ids){const map=new Map();for(let i=0;i<ids.length;i+=100){const rows=await db('hanan_students',{select:'id,grade,section',id:'in.('+ids.slice(i,i+100).join(',')+')'});for(const r of rows)map.set(String(r.id),r);}return map;}
export function protect(handler,kind){return async function(req){try{
 if(isAdmin(req))return handler(req);
 const a=await teacher(req);if(!a)return reply({error:'سجّل الدخول أولاً.'},401);
 if(kind==='admin')return reply({error:'غير مصرح.'},403);
 if(req.method==='POST'){
 const input=await req.clone().json().catch(()=>null);const entries=input?.entries;
 if(!subjects.includes(input?.subject)||!Array.isArray(entries)||entries.length>250||!entries.length||entries.some(e=>!Number.isSafeInteger(e?.id)||e.id<=0))return reply({error:'طلب غير صالح.'},400);
 const map=await studentMap(entries.map(e=>e.id));if(entries.some(e=>!map.has(String(e.id))||!allowed(a,input.subject,map.get(String(e.id)))))return reply({error:'لا تملك صلاحية لهذه المادة أو الشعبة.'},403);
 return handler(req);
 }
 const subject=new URL(req.url).searchParams.get('subject');if(kind!=='roster'&&(!subject||!a.assignments.some(x=>x.subject===subject)))return reply({error:'المادة غير مصرح بها.'},403);
 const r=await handler(req);if(!r.ok)return r;const rows=await r.json();if(!Array.isArray(rows))return reply({error:'رد غير صالح.'},502);
 if(kind==='roster')return reply(rows.filter(x=>allowed(a,null,x)));
 const map=await studentMap([...new Set(rows.map(x=>x.student_id))]);return reply(rows.filter(x=>map.has(String(x.student_id))&&allowed(a,x.subject,map.get(String(x.student_id)))));
 }catch{return reply({error:'تعذر التحقق من الصلاحيات أو الاتصال بقاعدة البيانات.'},503);}};}
