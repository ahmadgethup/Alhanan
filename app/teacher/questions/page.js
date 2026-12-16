'use client';
import {useTeacher} from '../../components/TeacherGate';
import {useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import {downloadExamPdf} from './exam-pdf';
import './questions.css';
const kinds=['سؤال نصي','أفرع','صح أو خطأ','املأ الفراغات','اختيارات','تعاريف','توصيل','مسائل'];
const prompts=['','أجب عن الأفرع الآتية:','ضع علامة صح أو خطأ أمام العبارات الآتية:','املأ الفراغات الآتية:','اختر الإجابة الصحيحة:','عرّف ما يأتي:','صل بين العمودين:',''];
const letters=['أ','ب','ج','د','هـ','و','ز','ح'];
const blank=()=>({type:0,text:'',marks:20,parts:[{text:'',options:['',''],match:''}],instruction:'',image:''});
const newDoc=(a)=>({subject:a.assignments?.[0]?.subject||'',grade:a.assignments?.[0]?.grade||'',exam:'الشهر الأول',year:'2026 – 2027',duration:'ساعة واحدة',total:100,questions:[],font:15});
async function api(method='GET',data){const r=await fetch('/api/exams',{method,cache:'no-store',...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});const j=await r.json();if(!r.ok)throw Error(j.error);return j;}

/* ورقة الامتحان كما تُطبع */
function PaperQuestion({q,i}){
  const label=j=>q.type===1?(letters[j]||j+1):j+1;
  const parts=q.parts.filter(p=>p.text.trim());
  return (
    <section className="eq-q">
      <div className="eq-q-head">
        <span className="eq-q-no">س{i+1}</span>
        <p className="eq-q-text">{q.text}</p>
        <span className="eq-q-marks">{q.marks} درجة</span>
      </div>
      {q.instruction&&<p className="eq-q-note">{q.instruction}</p>}

      {q.type===6?(
        <table className="eq-match">
          <thead><tr><th>العمود الأول</th><th>العمود الثاني</th></tr></thead>
          <tbody>{q.parts.map((p,j)=>(
            <tr key={j}>
              <td><span className="eq-part-no">{j+1}</span>{p.text}</td>
              <td><span className="eq-part-no">{letters[j]||j+1}</span>{p.match}</td>
            </tr>
          ))}</tbody>
        </table>
      ):![0,7].includes(q.type)&&(
        <ol className="eq-parts">{parts.map((p,j)=>(
          <li key={j} className={q.type===2?'eq-tf':''}>
            <span className="eq-part-no">{label(j)}</span>
            <div className="eq-part-body">
              <span className="eq-part-text">{p.text}</span>
              {q.type===2&&<span className="eq-tf-box" aria-hidden="true">(&emsp;&emsp;)</span>}
              {q.type===4&&(
                <div className="eq-options">{p.options.filter(x=>x.trim()).map((x,k)=>(
                  <span key={k}><b>{letters[k]||k+1}</b>{x}</span>
                ))}</div>
              )}
            </div>
          </li>
        ))}</ol>
      )}

      {q.image&&<img className="eq-question-image" src={q.image} alt="رسم السؤال"/>}
    </section>
  );
}

function Paper({d,name}){
  return (
    <div className="eq-paper" style={{'--eq-size':`${Number(d.font)||15}px`}}>
      {/* الجدول يكرر الهامش العلوي والسفلي في كل صفحة مطبوعة */}
      <table className="eq-sheet">
        <thead><tr><td><div className="eq-sheet-space"/></td></tr></thead>
        <tfoot><tr><td><div className="eq-sheet-space"/></td></tr></tfoot>
        <tbody><tr><td>
          <header className="eq-paper-head">
            <p className="eq-basmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
            <div className="eq-head-grid">
              <div className="eq-head-side">
                <strong>ثانوية حنان الأهلية للبنين</strong>
                <span>العام الدراسي: <b>{d.year}</b></span>
                <span>الامتحان: <b>{d.exam}</b></span>
              </div>
              <img className="eq-head-logo" src="/hanan-logo.png" alt="شعار المدرسة"/>
              <div className="eq-head-side eq-head-end">
                <span>المادة: <b>{d.subject}</b></span>
                <span>الصف: <b>{d.grade}</b></span>
                <span>الوقت: <b>{d.duration}</b></span>
              </div>
            </div>
          </header>

          <div className="eq-student">
            <span>اسم الطالب: <i/></span>
            <span className="eq-student-short">الشعبة: <i/></span>
            <span className="eq-student-short">الدرجة: <i/> / {d.total}</span>
          </div>

          <h2 className="eq-paper-title">أسئلة امتحان {d.exam}</h2>

          {d.questions.map((q,i)=><PaperQuestion key={i} q={q} i={i}/>)}

          <footer className="eq-paper-foot">
            <p>مع تمنياتنا لكم بالنجاح والتوفيق</p>
            <span>مدرس المادة: <b>{name}</b></span>
          </footer>
        </td></tr></tbody>
      </table>
    </div>
  );
}

export default function Questions(){const a=useTeacher();const [d,D]=useState(()=>newDoc(a));const [id,I]=useState('');const [step,S]=useState(1);const [index,X]=useState(0);const [q,Q]=useState(blank);const [library,L]=useState([]);const [msg,M]=useState('');const [status,T]=useState('');const [busy,B]=useState('');const seq=useRef(0);const saving=useRef(Promise.resolve());const latest=useRef(null);
const assignments=a.assignments||[];const subjects=[...new Set(assignments.map(x=>x.subject))];const grades=[...new Set(assignments.filter(x=>x.subject===d.subject).map(x=>x.grade))];const sum=d.questions.reduce((n,x)=>n+Number(x.marks),0);const set=(k,v)=>D(old=>({...old,[k]:v}));const patch=(k,v)=>Q(old=>({...old,[k]:v}));
useEffect(()=>{I(crypto.randomUUID());api().then(L).catch(e=>M(e.message));},[]);
function save(doc,docId=id){if(!docId||!doc.subject||!doc.grade)return Promise.resolve();const n=++seq.current;T('جارٍ الحفظ…');const job=saving.current.catch(()=>{}).then(()=>api('POST',{id:docId,document:doc}));saving.current=job;return job.then(()=>{if(n===seq.current)T('تم حفظ المسودة');}).catch(e=>{if(n===seq.current)T(e.message);});}
useEffect(()=>{if(!id||step===0)return;const payload={...d,editor:{step,index,q}};latest.current=payload;const timer=setTimeout(()=>save(payload,id),900);return ()=>clearTimeout(timer);},[d,q,step,index,id]);
function fresh(){if(!confirm('إنشاء امتحان جديد؟'))return;D(newDoc(a));I(crypto.randomUUID());S(1);X(0);Q(blank());M('');}
function open(row){const {editor,...doc}=row.document;D(doc);I(row.id);S(editor?.step||1);X(editor?.index||0);Q(editor?.q||blank());M('');}
function edit(i){X(i);Q(structuredClone(d.questions[i]));S(2);}
function valid(){if(!q.text.trim()||!Number.isFinite(Number(q.marks))||Number(q.marks)<=0){M('اكتب نص السؤال ودرجته.');return false;}if(![0,7].includes(q.type)&&(!q.parts.length||q.parts.some(p=>!p.text.trim()||(q.type===4&&p.options.filter(x=>x.trim()).length<2)||(q.type===6&&!p.match.trim())))){M('أكمل جميع الفقرات والاختيارات.');return false;}return true;}
function commit(preview=false){if(!valid())return;const questions=[...d.questions];questions[index]={...q,marks:Number(q.marks)};if(questions.reduce((n,x)=>n+x.marks,0)>Number(d.total)){M('مجموع الدرجات يتجاوز الدرجة الكلية.');return;}D({...d,questions});M('');if(preview){S(3);}else{const next=index+1;X(next);Q(questions[next]?structuredClone(questions[next]):blank());}}
function part(i,k,v){patch('parts',q.parts.map((p,j)=>j===i?{...p,[k]:v}:p));}
function choose(t){Q(old=>({...old,type:t,text:prompts[t],parts:[{text:'',options:['',''],match:''}]}));}
function image(e){const f=e.target.files?.[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>450000){M('اختر صورة PNG أو JPEG أو WebP أقل من 450 كيلوبايت.');return;}const r=new FileReader();r.onload=()=>patch('image',r.result);r.readAsDataURL(f);}
async function showLibrary(){try{await save({...d,editor:{step,index,q}});L(await api());S(0);M('');}catch(e){M(e.message);}}
async function remove(row){if(!confirm('حذف هذا الامتحان؟'))return;try{await api('POST',{id:row.id,action:'delete'});L(await api());if(row.id===id){I(crypto.randomUUID());D(newDoc(a));X(0);Q(blank());} }catch(e){M(e.message);}}
/* ننتظر تحميل الخطوط والصور حتى لا تُطبع الورقة بخط بديل */
async function print(){const p=document.querySelector('.eq-paper');if(!p)return;B('print');try{await document.fonts?.ready;await Promise.all([...p.querySelectorAll('img')].map(img=>img.complete?null:new Promise(done=>{img.onload=img.onerror=done;})));}finally{B('');}window.print();}
/* ينزّل الورقة ملف PDF مباشرة بدون نافذة الطباعة */
async function download(){const p=document.querySelector('.eq-paper');if(!p||busy)return;B('pdf');M('');try{await downloadExamPdf(p,`امتحان ${d.exam} - ${d.subject} - ${d.grade}`);}catch(e){M(e.message||'تعذّر تنزيل الملف. أعد المحاولة.');}finally{B('');}}
return <div className="eq-app" dir="rtl"><div className="eq-shell"><header className="eq-top"><Link href="/teacher">← العودة إلى قسم المعلم</Link><div><img src="/hanan-logo.png" alt=""/> ثانوية حنان الأهلية للبنين</div></header><div className="eq-heading"><h1>إنشاء الأسئلة</h1><button onClick={showLibrary}>أسئلتي المحفوظة</button></div><div className="eq-progress">{['معلومات الامتحان','كتابة الأسئلة','المعاينة والطباعة'].map((s,i)=><div key={s} className={step===i+1?'active':''}><b>{i+1}</b>{s}</div>)}</div><div className="eq-status" role="status">{status}</div>{msg&&<div className="eq-error" role="alert">{msg}</div>}
{step===0&&<section className="eq-card"><h2>أسئلتي المحفوظة</h2><button className="eq-primary" onClick={fresh}>+ امتحان جديد</button>{library.map(row=><div className="eq-library" key={row.id}><b>{row.document.exam} — {row.document.subject} — {row.document.grade}</b><button onClick={()=>open(row)}>فتح</button><button onClick={()=>remove(row)}>حذف</button></div>)}</section>}
{step===1&&<section className="eq-card"><h2>معلومات الامتحان</h2><p className="eq-teacher">مدرس المادة: {a.name}</p><div className="eq-fields"><label>المادة<select value={d.subject} onChange={e=>D({...d,subject:e.target.value,grade:assignments.find(x=>x.subject===e.target.value)?.grade||''})}>{subjects.map(x=><option key={x}>{x}</option>)}</select></label><label>الصف<select value={d.grade} onChange={e=>set('grade',e.target.value)}>{grades.map(x=><option key={x}>{x}</option>)}</select></label><label>نوع الامتحان<select value={d.exam} onChange={e=>set('exam',e.target.value)}>{['الشهر الأول','الشهر الثاني','الشهر الثالث','نصف السنة','نهاية السنة','امتحان يومي'].map(x=><option key={x}>{x}</option>)}</select></label><label>السنة الدراسية<input value={d.year} onChange={e=>set('year',e.target.value)}/></label><label>مدة الامتحان<input value={d.duration} onChange={e=>set('duration',e.target.value)}/></label><label>الدرجة الكلية<input type="number" min="1" max="1000" value={d.total} onChange={e=>set('total',e.target.value)}/></label></div><button className="eq-primary" disabled={!d.subject||!d.grade||Number(d.total)<=0||sum>Number(d.total)} onClick={()=>S(2)}>التالي ←</button></section>}
{step===2&&<section className="eq-card"><div className="eq-heading"><h2>السؤال {index+1}</h2><span>{sum} / {d.total} درجة محفوظة</span></div><div className="eq-types">{kinds.map((x,i)=><button key={x} className={q.type===i?'selected':''} onClick={()=>choose(i)}>{x}</button>)}</div><label>نص السؤال<textarea rows={3} value={q.text} onChange={e=>patch('text',e.target.value)} placeholder="اكتب السؤال هنا"/></label>{![0,7].includes(q.type)&&<div>{q.parts.map((p,i)=><div className="eq-part" key={i}><div className="eq-part-row"><b>{q.type===1?letters[i]||i+1:i+1}</b><textarea rows={2} value={p.text} placeholder="اكتب الفقرة" onChange={e=>part(i,'text',e.target.value)}/><button onClick={()=>patch('parts',q.parts.filter((_,j)=>j!==i))}>حذف</button></div>{q.type===4&&<div className="eq-options-edit">{p.options.map((o,j)=><input key={j} placeholder={'اختيار '+(j+1)} value={o} onChange={e=>part(i,'options',p.options.map((v,k)=>k===j?e.target.value:v))}/>)}<button onClick={()=>part(i,'options',[...p.options,''])}>+ اختيار</button></div>}{q.type===6&&<input placeholder="عبارة العمود الثاني" value={p.match} onChange={e=>part(i,'match',e.target.value)}/>}</div>)}<button onClick={()=>patch('parts',[...q.parts,{text:'',options:['',''],match:''}])}>+ إضافة فقرة</button></div>}<label>درجة السؤال<input type="number" min="1" value={q.marks} onChange={e=>patch('marks',e.target.value)}/></label><details><summary>خيارات إضافية</summary><label>تعليمات السؤال (اختياري)<input value={q.instruction} onChange={e=>patch('instruction',e.target.value)} placeholder="أجب عن خمسة فقط"/></label><label>إضافة صورة<input type="file" accept="image/png,image/jpeg,image/webp" onChange={image}/></label>{q.image&&<><img className="eq-thumb" src={q.image} alt=""/><button onClick={()=>patch('image','')}>حذف الصورة</button></>}</details><div className="eq-actions"><button onClick={()=>S(1)}>السابق</button><button className="eq-primary" onClick={()=>commit()}>حفظ السؤال والتالي ←</button><button onClick={()=>commit(true)}>حفظ ومعاينة</button>{d.questions.length>0&&<button onClick={()=>S(3)}>معاينة المحفوظ فقط</button>}</div><div className="eq-saved">{d.questions.map((v,i)=><div className="eq-library" key={i}><b>س{i+1}/ {v.text}</b><span>{v.marks} درجة</span><button onClick={()=>edit(i)}>تعديل</button><button onClick={()=>{if(!confirm('حذف السؤال؟'))return;D({...d,questions:d.questions.filter((_,j)=>j!==i)});X(0);Q(d.questions.filter((_,j)=>j!==i)[0]||blank());}}>حذف</button></div>)}</div></section>}
{step===3&&<section className="eq-card eq-preview"><div className="eq-heading eq-hide-print"><h2>معاينة ورقة الامتحان</h2><span>{sum} / {d.total} درجة</span></div>{sum!==Number(d.total)&&<p className="eq-error eq-hide-print">مجموع درجات الأسئلة لا يساوي الدرجة الكلية.</p>}<div className="eq-actions eq-hide-print"><button onClick={()=>S(2)}>تعديل الأسئلة</button><button onClick={()=>{X(d.questions.length);Q(blank());S(2)}}>+ سؤال جديد</button><label>حجم الخط<select value={d.font} onChange={e=>set('font',Number(e.target.value))}>{[12,14,15,16,18,20].map(n=><option key={n}>{n}</option>)}</select></label><button className="eq-primary" disabled={!!busy||!d.questions.length||sum!==Number(d.total)} onClick={download}>{busy==='pdf'?'جارٍ تجهيز الملف…':'تنزيل PDF'}</button><button disabled={!!busy||!d.questions.length||sum!==Number(d.total)} onClick={print}>{busy==='print'?'جارٍ تجهيز الورقة…':'طباعة'}</button></div><p className="eq-print-tip eq-hide-print">«تنزيل PDF» يحفظ الملف مباشرة. وعند «طباعة» اختر حجم الورق A4 واترك الهوامش على «الافتراضي».</p><Paper d={d} name={a.name}/></section>}
</div></div>}
