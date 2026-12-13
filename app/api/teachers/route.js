import {db,reply,isAdmin,passwordHash,subjects} from '../../lib/auth';
const fields='id,name,username,active,assignments';
export async function GET(req){if(!isAdmin(req))return reply({error:'غير مصرح.'},403);try{return reply(await db('hanan_teachers',{select:fields,order:'name.asc'}));}catch{return reply({error:'تعذر تحميل الحسابات. نفّذ ملف SQL أولاً.'},503);}}
export async function POST(req){if(!isAdmin(req))return reply({error:'غير مصرح.'},403);if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'صيغة غير مدعومة.'},415);try{
 const b=await req.json(),name=String(b.name||'').trim(),username=String(b.username||'').trim().toLowerCase();
 if(!name||name.length>160||!/^[a-z0-9_.-]{3,64}$/.test(username)||typeof b.active!=='boolean'||!Array.isArray(b.assignments)||b.assignments.length>500||b.assignments.some(x=>!subjects.includes(x?.subject)||typeof x.grade!=='string'||!x.grade||x.grade.length>80||typeof x.section!=='string'||!x.section||x.section.length>20))return reply({error:'تحقق من بيانات الحساب والصلاحيات.'},400);
 if(b.id&&!/^[0-9a-f-]{36}$/.test(b.id))return reply({error:'رقم الحساب غير صحيح.'},400);
 if((!b.id||b.password)&&(typeof b.password!=='string'||b.password.length<8||b.password.length>256))return reply({error:'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'},400);
 const data={name,username,active:b.active,assignments:b.assignments};if(b.password)data.password_hash=passwordHash(b.password);
 if(b.id){await db('hanan_teachers',{id:'eq.'+b.id},{method:'PATCH',body:JSON.stringify(data)});await db('hanan_teacher_sessions',{teacher_id:'eq.'+b.id},{method:'DELETE'});}else await db('hanan_teachers',{}, {method:'POST',body:JSON.stringify(data)});
 return reply({ok:true});
 }catch{return reply({error:'تعذر حفظ الحساب. تأكد أن اسم المستخدم غير مكرر وأن الجداول موجودة.'},400);}}
