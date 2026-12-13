import {db,reply,teacher,teacherCookie,token,hash,verifyPassword} from '../../lib/auth';
export async function GET(req){try{const a=await teacher(req);return a?reply(a):reply({error:'سجّل الدخول.'},401);}catch{return reply({error:'تعذر الاتصال بخدمة الحسابات.'},503);}}
export async function POST(req){if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return reply({error:"صيغة غير مدعومة."},415);try{
 const b=await req.json();if(b.action==='logout'){const t=(req.headers.get('cookie')||'').match(/(?:^|;\s*)hanan_teacher=([a-f0-9]{64})(?:;|$)/)?.[1];if(t)await db('hanan_teacher_sessions',{token_hash:'eq.'+hash(t)},{method:'DELETE'});const r=reply({ok:true});r.headers.set('Set-Cookie',teacherCookie(req,'',0));return r;}
 const u=String(b.username||'').trim().toLowerCase(),p=b.password;if(!/^[a-z0-9_.-]{3,64}$/.test(u)||typeof p!=='string'||p.length>256)return reply({error:'بيانات الدخول غير صحيحة.'},401);
 const permitted=await db('rpc/hanan_login_allow',{}, {method:'POST',body:JSON.stringify({login_key:u})});if(!permitted)return reply({error:'محاولات كثيرة. حاول بعد 15 دقيقة.'},429);
 const [a]=await db('hanan_teachers',{username:'eq.'+u,active:'eq.true',select:'id,password_hash'});if(!a||!verifyPassword(p,a.password_hash))return reply({error:'بيانات الدخول غير صحيحة.'},401);
 const t=token();await db('hanan_teacher_sessions',{}, {method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({teacher_id:a.id,token_hash:hash(t),expires_at:new Date(Date.now()+28800000).toISOString()})});
 const r=reply({ok:true});r.headers.set('Set-Cookie',teacherCookie(req,t));r.headers.append('Set-Cookie','hanan_computer_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return r;
 }catch{return reply({error:'تعذر تسجيل الدخول. تحقق من إعداد قاعدة البيانات.'},503);}}
