'use client';

import Link from 'next/link';
import TeacherManager from '../components/TeacherManager';
import { useEffect, useRef, useState } from 'react';

const subjects = [
  'التربية الإسلامية',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الرياضيات',
  'الأحياء',
  'الكيمياء',
  'الفيزياء',
  'الاجتماعيات',
  'الحاسوب',
];

const emptyNotes = { positive: '', negative: '', notes: '' };

const number = new Intl.NumberFormat('ar-IQ', {
  maximumFractionDigits: 2,
});

const percentage = new Intl.NumberFormat('ar-IQ', {
  style: 'percent',
  maximumFractionDigits: 2,
});

const alphabetical = new Intl.Collator('ar-IQ', {
  sensitivity: 'base',
  numeric: true,
});

function classKey(grade, section) {
  return JSON.stringify([grade, section]);
}

function scoreKey(id, subject) {
  return JSON.stringify([String(id), subject]);
}

function compareNames(a, b) {
  return (
    alphabetical.compare(
      (a.full_name || '').trim(),
      (b.full_name || '').trim()
    ) ||
    alphabetical.compare(a.grade || '', b.grade || '') ||
    alphabetical.compare(a.section || '', b.section || '') ||
    alphabetical.compare(String(a.id), String(b.id))
  );
}

function gradeOrder(value) {
  const name = String(value || '').replace(/[أإآ]/g, 'ا');

  const index = [
    'الاول', 'الثاني', 'الثالث',
    'الرابع', 'الخامس', 'السادس',
  ].findIndex(item => name.includes(item));

  return index === -1 ? 100 : index;
}

function compareClasses(a, b) {
  return (
    gradeOrder(a.grade) - gradeOrder(b.grade) ||
    alphabetical.compare(a.grade || '', b.grade || '') ||
    alphabetical.compare(a.section || '', b.section || '')
  );
}

function sortRoster(rows) {
  return [...rows].sort((a, b) =>
    compareClasses(a, b) || compareNames(a, b)
  );
}

function today() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Baghdad',
  }).format(new Date());
}

function monthLabel(month) {
  return new Intl.DateTimeFormat('ar-IQ', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

function percent(done, total) {
  return percentage.format(total ? done / total : 0);
}

function askExamName() {
  const value = window.prompt(
    'اكتب اسم الشهر أو الامتحان كما تريد ظهوره في الملف:',
    'الشهر الأول'
  );

  if (value === null) throw new Error('تم إلغاء التنزيل.');

  const name = value.trim();

  if (!name) throw new Error('اكتب اسم الامتحان.');
  if (name.length > 60) throw new Error('الاسم يجب ألا يتجاوز ٦٠ حرفاً.');

  return name;
}

function safeFileName(value) {
  return String(value).replace(/[\\/:*?"<>|]/g, '-').trim();
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || data === null) {
    throw new Error(
      data?.error ||
      'تعذّر إكمال الطلب. تحقق من الاتصال وتسجيل الدخول لقسم الحاسبات.'
    );
  }

  return data;
}

async function readList(url, signal) {
  const rows = await request(url, { signal });

  if (!Array.isArray(rows)) {
    throw new Error('البيانات المستلمة غير صالحة.');
  }

  return String(url).startsWith('/api/roster')
    ? sortRoster(rows)
    : rows;
}

function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return;

    function warn(event) {
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

function mergeRows(previous, incoming, getKey) {
  const result = new Map(previous.map(row => [getKey(row), row]));
  for (const row of incoming) result.set(getKey(row), row);
  return [...result.values()];
}

async function loadBrand() {
  await document.fonts.load('400 24px "IBM Plex Sans Arabic"');
  await document.fonts.load('700 24px "IBM Plex Sans Arabic"');
  await document.fonts.ready;

  const logo = new Image();
  logo.src = '/hanan-logo-new.png';

  try {
    await logo.decode();
  } catch {
    throw new Error(
      'تعذّر تحميل الشعار. ضع hanan-logo-new.png داخل مجلد public.'
    );
  }

  return logo;
}

async function loadPdfAssets() {
  const [{ jsPDF }, logo] = await Promise.all([
    import('jspdf'),
    loadBrand(),
  ]);

  return { jsPDF, logo };
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* الدرجات الصالحة فقط، مع احتساب الصفر واستبعاد الخانات الفارغة */
function validGradeEntries(students, rows) {
  const roster = new Map(
    students.map(student => [String(student.id), student])
  );

  const unique = new Map();

  for (const row of rows) {
    const student = roster.get(String(row.student_id));

    if (!student || !subjects.includes(row.subject)) continue;

    if (
      row.score === null ||
      row.score === undefined ||
      (typeof row.score === 'string' && !row.score.trim())
    ) continue;

    if (
      typeof row.score !== 'number' &&
      typeof row.score !== 'string'
    ) continue;

    const score = Number(row.score);

    if (!Number.isFinite(score) || score < 0 || score > 100) continue;

    unique.set(scoreKey(student.id, row.subject), {
      student,
      subject: row.subject,
      score,
    });
  }

  return [...unique.values()];
}

/* حساب بيانات البلاغ */
function buildMissingRows(students, rows) {
  const entered = new Set(
    validGradeEntries(students, rows).map(item =>
      scoreKey(item.student.id, item.subject)
    )
  );

  const groups = new Map();

  for (const student of sortRoster(students)) {
    const key = classKey(student.grade, student.section);

    if (!groups.has(key)) {
      groups.set(key, {
        grade: student.grade,
        section: student.section,
        students: [],
      });
    }

    groups.get(key).students.push(student);
  }

  const result = [];

  for (const group of groups.values()) {
    for (const subject of subjects) {
      const total = group.students.length;

      const completed = group.students.filter(student =>
        entered.has(scoreKey(student.id, subject))
      ).length;

      const missing = total - completed;

      if (missing > 0) {
        result.push({
          key: JSON.stringify([group.grade, group.section, subject]),
          grade: group.grade,
          section: group.section,
          subject,
          total,
          completed,
          missing,
        });
      }
    }
  }

  return result;
}

function sortNoticeRows(rows, order = 'class') {
  return [...rows].sort((a, b) =>
    order === 'subject'
      ? alphabetical.compare(a.subject, b.subject) ||
        compareClasses(a, b)
      : compareClasses(a, b) ||
        subjects.indexOf(a.subject) - subjects.indexOf(b.subject)
  );
}

/* إنشاء صورة البلاغ من السطور المختارة فقط */
async function createNoticeImage(rows, config) {
  if (!rows.length) throw new Error('اختر سطراً واحداً على الأقل.');
  if (!config.examName.trim()) throw new Error('اكتب اسم الامتحان.');
  if (!config.title.trim()) throw new Error('اكتب عنوان البلاغ.');

  const logo = await loadBrand();
  const ordered = sortNoticeRows(rows, config.order);

  const canvas = document.createElement('canvas');
  const imageWidth = 1600;
  const margin = 70;
  const right = imageWidth - margin;
  const tableWidth = imageWidth - margin * 2;
  const font = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';

  canvas.width = imageWidth;

  let ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذّر تجهيز صورة البلاغ.');

  function wrap(value, maxWidth, size) {
    ctx.font = `400 ${size}px ${font}`;
    const lines = [];

    for (const block of String(value || '').split('\n')) {
      let current = '';

      for (const word of block.split(/\s+/).filter(Boolean)) {
        const next = current ? `${current} ${word}` : word;

        if (current && ctx.measureText(next).width > maxWidth) {
          lines.push(current);
          current = word;
        } else {
          current = next;
        }
      }

      if (current) lines.push(current);
    }

    return lines;
  }

  const messageLines = wrap(config.message.trim(), tableWidth, 27);
  const tableTop = 355 + messageLines.length * 43;
  const headerHeight = 72;
  const rowHeight = 72;

  const imageHeight =
    tableTop + headerHeight + ordered.length * rowHeight + 145;

  if (imageHeight > 16000) {
    throw new Error(
      'الصورة طويلة جداً. قلّل عدد السطور المختارة أو نزّل بلاغاً لكل صف.'
    );
  }

  canvas.height = imageHeight;
  ctx = canvas.getContext('2d');

  function text(
    value, x, y, size = 27, bold = false,
    align = 'right', max = tableWidth, color = '#213c4e'
  ) {
    ctx.direction = 'rtl';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${bold ? '700' : '400'} ${size}px ${font}`;
    ctx.fillText(String(value), x, y, max);
  }

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#cddfe9';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, imageWidth - 56, imageHeight - 56);

  ctx.fillStyle = '#edf5fa';
  ctx.fillRect(margin, 65, tableWidth, 180);

  const scale = Math.min(
    135 / logo.naturalWidth,
    135 / logo.naturalHeight
  );

  const logoWidth = logo.naturalWidth * scale;
  const logoHeight = logo.naturalHeight * scale;

  ctx.drawImage(
    logo,
    right - 165 + (135 - logoWidth) / 2,
    85 + (135 - logoHeight) / 2,
    logoWidth,
    logoHeight
  );

  text(
    'ثانوية حنان الأهلية للبنين',
    right - 195, 112, 37, true, 'right', 1150
  );

  text(
    config.title.trim(),
    right - 195, 175, 39, true, 'right', 1150, '#286b94'
  );

  text(
    `الامتحان: ${config.examName.trim()}`,
    right, 285, 30, true, 'right',
    config.showDate ? 1050 : tableWidth
  );

  if (config.showDate) {
    text(`التاريخ: ${today()}`, margin, 285, 24, false, 'left', 350);
  }

  messageLines.forEach((value, index) => {
    text(value, right, 335 + index * 43, 27);
  });

  const columns = config.showCounts
    ? [
        { title: 'الصف', width: 300 },
        { title: 'الشعبة', width: 120 },
        { title: 'المادة', width: 390 },
        { title: 'عدد الطلاب', width: 210 },
        { title: 'المدخلة', width: 210 },
        { title: 'الناقصة', width: 230 },
      ]
    : [
        { title: 'الصف', width: 380 },
        { title: 'الشعبة', width: 140 },
        { title: 'المادة', width: 470 },
        { title: 'الحالة', width: 470 },
      ];

  ctx.fillStyle = '#286b94';
  ctx.fillRect(margin, tableTop, tableWidth, headerHeight);

  let x = right;

  for (const column of columns) {
    text(
      column.title, x - column.width / 2,
      tableTop + headerHeight / 2,
      27, true, 'center', column.width - 20, '#fff'
    );

    x -= column.width;
  }

  ordered.forEach((row, index) => {
    const y = tableTop + headerHeight + index * rowHeight;

    ctx.fillStyle = index % 2 ? '#f1f7fb' : '#fff';
    ctx.fillRect(margin, y, tableWidth, rowHeight);

    const values = config.showCounts
      ? [
          row.grade,
          row.section,
          row.subject,
          number.format(row.total),
          number.format(row.completed),
          number.format(row.missing),
        ]
      : [
          row.grade,
          row.section,
          row.subject,
          row.completed === 0
            ? 'لم تُدخل الدرجات بعد'
            : 'التقييم غير مكتمل',
        ];

    let columnRight = right;

    columns.forEach((column, columnIndex) => {
      const last = columnIndex === columns.length - 1;

      if (last) {
        ctx.fillStyle = '#fff0eb';
        ctx.fillRect(
          columnRight - column.width, y,
          column.width, rowHeight
        );
      }

      text(
        values[columnIndex],
        columnRight - column.width / 2,
        y + rowHeight / 2,
        config.showCounts && columnIndex >= 3 ? 30 : 26,
        last,
        'center',
        column.width - 22,
        last ? '#a54028' : '#213c4e'
      );

      columnRight -= column.width;
    });

    ctx.strokeStyle = '#d5e3ec';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, y + rowHeight);
    ctx.lineTo(right, y + rowHeight);
    ctx.stroke();
  });

  const tableBottom =
    tableTop + headerHeight + ordered.length * rowHeight;

  ctx.strokeStyle = '#b8cfdd';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    margin, tableTop, tableWidth, tableBottom - tableTop
  );

  text(
    'المواد والشعب أعلاه لم يكتمل إدخال درجاتها بعد.',
    right, tableBottom + 48, 27, true
  );

  text(
    'الخانة الفارغة تُحسب ناقصة، أما الصفر فيُحسب درجة مدخلة.',
    right, tableBottom + 96, 22, false, 'right',
    tableWidth, '#607a8c'
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('تعذّر إنشاء صورة البلاغ.'));
    }, 'image/png');
  });
}

/* نافذة تنظيم البلاغ */
function NoticeEditor({ draft, onClose }) {
  const dialogRef = useRef(null);

  const [selected, setSelected] = useState(
    () => new Set(draft.rows.map(row => row.key))
  );

  const [config, setConfig] = useState({
    title: 'بلاغ الدرجات غير المكتملة',
    examName: 'الشهر الأول',
    message: 'يرجى استكمال درجات المواد والشعب المبيّنة أدناه.',
    order: 'class',
    showCounts: true,
    showDate: true,
  });

  const [filterSubject, setFilterSubject] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [preview, setPreview] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) dialog.showModal();

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    setPreview(null);
    setMessage('');
    setError('');
  }, [config, selected]);

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const grades = [...new Set(draft.rows.map(row => row.grade))];
  const materials = subjects.filter(subject =>
    draft.rows.some(row => row.subject === subject)
  );

  const visible = sortNoticeRows(
    draft.rows.filter(row =>
      (!filterSubject || row.subject === filterSubject) &&
      (!filterGrade || row.grade === filterGrade)
    ),
    config.order
  );

  const chosen = sortNoticeRows(
    draft.rows.filter(row => selected.has(row.key)),
    config.order
  );

  const allVisibleSelected =
    visible.length > 0 &&
    visible.every(row => selected.has(row.key));

  function updateConfig(field, value) {
    setConfig(previous => ({ ...previous, [field]: value }));
  }

  function toggle(key) {
    if (generating) return;

    setSelected(previous => {
      const next = new Set(previous);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      return next;
    });
  }

  function selectVisible(include) {
    setSelected(previous => {
      const next = new Set(previous);

      for (const row of visible) {
        if (include) next.add(row.key);
        else next.delete(row.key);
      }

      return next;
    });
  }

  async function generate(download = false) {
    if (generating) return;

    setGenerating(true);
    setError('');
    setMessage('');

    try {
      if (!chosen.length) {
        throw new Error('اختر سطراً واحداً على الأقل.');
      }

      const blob = preview?.blob ||
        await createNoticeImage(chosen, config);

      if (!preview) {
        setPreview({
          blob,
          url: URL.createObjectURL(blob),
        });
      }

      if (download) {
        downloadBlob(
          blob,
          `بلاغ-${safeFileName(config.examName)}-${draft.month}.png`
        );

        setMessage('تم تنزيل الصورة بالسطور المختارة فقط.');
      } else {
        setMessage('هذه معاينة الصورة التي سيتم تنزيلها.');
      }
    } catch (cause) {
      setError(cause.message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="cp-notice-dialog"
      aria-labelledby="notice-editor-title"
      onCancel={event => {
        event.preventDefault();
        if (!generating) onClose();
      }}
    >
      <div className="cp-dialog-header">
        <div>
          <span className="cp-badge">تنظيم الصورة قبل التنزيل</span>
          <h2 id="notice-editor-title">تعديل بلاغ الدرجات الناقصة</h2>
          <p className="cp-muted">
            استبعد أي مادة أو شعبة لا تريد ظهورها. الدرجات الأصلية لا تتغير.
          </p>
        </div>

        <button
          type="button"
          className="cp-quiet"
          disabled={generating}
          onClick={onClose}
        >
          إغلاق
        </button>
      </div>

      <div className="cp-dialog-body">
        <div className="cp-filters">
          <label>
            عنوان البلاغ
            <input
              value={config.title}
              maxLength={100}
              disabled={generating}
              onChange={event => updateConfig('title', event.target.value)}
            />
          </label>

          <label>
            اسم الامتحان
            <input
              value={config.examName}
              maxLength={60}
              disabled={generating}
              onChange={event => updateConfig('examName', event.target.value)}
            />
          </label>

          <label>
            ترتيب الصورة
            <select
              value={config.order}
              disabled={generating}
              onChange={event => updateConfig('order', event.target.value)}
            >
              <option value="class">حسب الصف ثم المادة</option>
              <option value="subject">حسب المادة ثم الصف</option>
            </select>
          </label>
        </div>

        <label>
          النص أعلى الجدول
          <textarea
            rows={2}
            maxLength={400}
            value={config.message}
            disabled={generating}
            onChange={event => updateConfig('message', event.target.value)}
          />
        </label>

        <div className="cp-notice-options">
          <label className="cp-checkbox-label">
            <input
              type="checkbox"
              checked={config.showCounts}
              disabled={generating}
              onChange={event => updateConfig('showCounts', event.target.checked)}
            />
            إظهار أعداد الطلاب والدرجات الناقصة
          </label>

          <label className="cp-checkbox-label">
            <input
              type="checkbox"
              checked={config.showDate}
              disabled={generating}
              onChange={event => updateConfig('showDate', event.target.checked)}
            />
            إظهار تاريخ البلاغ
          </label>
        </div>

        <div className="cp-notice-selection">
          <div className="cp-toolbar">
            <div>
              <h3>اختر ما يظهر داخل الصورة</h3>
              <p className="cp-muted">
                المختار: {number.format(chosen.length)}
                {' من '}
                {number.format(draft.rows.length)} سطر
              </p>
            </div>

            <div className="cp-actions">
              <button
                type="button"
                className="cp-quiet"
                disabled={generating}
                onClick={() => setSelected(new Set(draft.rows.map(row => row.key)))}
              >
                تحديد الكل
              </button>
              <button
                type="button"
                className="cp-quiet"
                disabled={generating}
                onClick={() => setSelected(new Set())}
              >
                إلغاء تحديد الكل
              </button>
            </div>
          </div>

          <div className="cp-filters">
            <label>
              تصفية حسب المادة
              <select
                value={filterSubject}
                disabled={generating}
                onChange={event => setFilterSubject(event.target.value)}
              >
                <option value="">كل المواد</option>
                {materials.map(subject => (
                  <option key={subject}>{subject}</option>
                ))}
              </select>
            </label>

            <label>
              تصفية حسب الصف
              <select
                value={filterGrade}
                disabled={generating}
                onChange={event => setFilterGrade(event.target.value)}
              >
                <option value="">كل الصفوف</option>
                {grades.map(grade => <option key={grade}>{grade}</option>)}
              </select>
            </label>
          </div>

          <div className="cp-actions">
            <button
              type="button"
              className="cp-quiet"
              disabled={generating || !visible.length}
              onClick={() => selectVisible(true)}
            >
              تحديد السطور المعروضة
            </button>
            <button
              type="button"
              className="cp-danger"
              disabled={generating || !visible.length}
              onClick={() => selectVisible(false)}
            >
              استبعاد السطور المعروضة
            </button>
          </div>

          <div className="cp-table cp-notice-table">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="تحديد جميع السطور المعروضة"
                      checked={allVisibleSelected}
                      disabled={generating || !visible.length}
                      onChange={event => selectVisible(event.target.checked)}
                    />
                  </th>
                  <th>الصف</th>
                  <th>الشعبة</th>
                  <th>المادة</th>
                  <th>الطلاب</th>
                  <th>المدخلة</th>
                  <th>الناقصة</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {visible.map(row => {
                  const included = selected.has(row.key);

                  return (
                    <tr key={row.key} className={included ? '' : 'cp-excluded-row'}>
                      <td>
                        <input
                          type="checkbox"
                          checked={included}
                          disabled={generating}
                          aria-label={`إظهار ${row.subject} ${row.grade} ${row.section}`}
                          onChange={() => toggle(row.key)}
                        />
                      </td>
                      <th scope="row">{row.grade}</th>
                      <td>{row.section}</td>
                      <td>{row.subject}</td>
                      <td>{number.format(row.total)}</td>
                      <td>{number.format(row.completed)}</td>
                      <td className="cp-missing-count">{number.format(row.missing)}</td>
                      <td>
                        <button
                          type="button"
                          className={included ? 'cp-danger' : 'cp-quiet'}
                          disabled={generating}
                          onClick={() => toggle(row.key)}
                        >
                          {included ? 'استبعاد' : 'استعادة'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!visible.length && (
            <p className="cp-muted">لا توجد سطور مطابقة للتصفية.</p>
          )}

          <p className="cp-muted">
            التصفية وحدها لا تستبعد السطور. استخدم علامة الاختيار أو زر الاستبعاد.
          </p>
        </div>

        {error && <p className="cp-error" role="alert">{error}</p>}
        {message && <p className="cp-message" role="status">{message}</p>}

        {preview && (
          <section className="cp-notice-preview">
            <h3>معاينة الصورة</h3>
            <img src={preview.url} alt="معاينة بلاغ الدرجات الناقصة بالسطور المختارة" />
          </section>
        )}
      </div>

      <div className="cp-dialog-footer">
        <span>{number.format(chosen.length)} سطر سيظهر بالصورة</span>
        <div className="cp-actions">
          <button
            type="button"
            className="cp-quiet"
            disabled={generating || !chosen.length}
            onClick={() => generate(false)}
          >
            {generating ? 'جارٍ التجهيز…' : 'معاينة الصورة'}
          </button>
          <button
            type="button"
            disabled={generating || !chosen.length}
            onClick={() => generate(true)}
          >
            تنزيل الصورة المختارة
          </button>
        </div>
      </div>
    </dialog>
  );
}

/* حساب الإحصائيات */
function buildExamStats(students, rows) {
  const entries = validGradeEntries(students, rows);

  function summarize(items) {
    let total = 0;
    let passed = 0;
    let highest = -Infinity;
    let lowest = Infinity;

    const bands = [0, 0, 0, 0, 0, 0];

    for (const item of items) {
      total += item.score;
      if (item.score >= 50) passed += 1;
      highest = Math.max(highest, item.score);
      lowest = Math.min(lowest, item.score);

      const band = item.score < 50 ? 0
        : item.score < 60 ? 1
        : item.score < 70 ? 2
        : item.score < 80 ? 3
        : item.score < 90 ? 4
        : 5;

      bands[band] += 1;
    }

    return {
      count: items.length,
      passed,
      failed: items.length - passed,
      rate: passed / items.length,
      average: total / items.length,
      highest,
      lowest,
      bands,
    };
  }

  const materials = subjects.map(subject => {
    const items = entries.filter(item => item.subject === subject);
    return items.length
      ? { subject, items, ...summarize(items) }
      : null;
  }).filter(Boolean);

  const ranked = [...materials].sort((a, b) =>
    b.passed * a.count - a.passed * b.count ||
    alphabetical.compare(a.subject, b.subject)
  );

  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const classes = new Map();

  for (const student of sortRoster(students)) {
    classes.set(classKey(student.grade, student.section), {
      grade: student.grade,
      section: student.section,
    });
  }

  const comparisons = [];

  for (const group of classes.values()) {
    for (const subject of subjects) {
      const items = entries.filter(item =>
        item.student.grade === group.grade &&
        item.student.section === group.section &&
        item.subject === subject
      );

      if (items.length) {
        comparisons.push({ ...group, subject, ...summarize(items) });
      }
    }
  }

  return {
    materials,
    ranked,
    comparisons,
    best: best ? materials.filter(
      item => item.passed * best.count === best.passed * item.count
    ) : [],
    worst: worst ? materials.filter(
      item => item.passed * worst.count === worst.passed * item.count
    ) : [],
  };
}

/* تقرير الإحصائيات PDF مع مقدمة */
async function exportExamStatistics(students, grades, options) {
  const stats = buildExamStats(students, grades);

  if (!stats.materials.length) {
    throw new Error('لا توجد درجات مدخلة لحساب الإحصائيات.');
  }

  const examName = askExamName();
  const { jsPDF, logo } = await loadPdfAssets();

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذّر تجهيز تقرير الإحصائيات.');

  const font = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
  const left = 60;
  const right = 1180;
  const width = right - left;
  const bottom = 1610;

  let y = 0;
  let started = false;
  let pageNumber = 0;

  function text(value, x, top, size = 23, bold = false, align = 'right', max = width) {
    ctx.direction = 'rtl';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = `${bold ? '700' : '400'} ${size}px ${font}`;
    ctx.fillStyle = '#203a4d';
    ctx.fillText(String(value), x, top, max);
  }

  function rule(top) {
    ctx.strokeStyle = '#d4e2ec';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.stroke();
  }

  function flush() {
    rule(1650);
    text(
      'النجاح من ٥٠ من ١٠٠ — الخانات الفارغة مستبعدة من الحسابات',
      right, 1680, 18, false, 'right', 950
    );
    text(`صفحة ${number.format(pageNumber)}`, left, 1680, 18, false, 'left', 160);

    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
  }

  function newPage() {
    if (started) {
      flush();
      pdf.addPage();
    }

    started = true;
    pageNumber += 1;

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#edf5fb';
    ctx.fillRect(left, 45, width, 135);

    const scale = Math.min(100 / logo.naturalWidth, 100 / logo.naturalHeight);

    ctx.drawImage(
      logo, right - 120, 61,
      logo.naturalWidth * scale,
      logo.naturalHeight * scale
    );

    text('ثانوية حنان الأهلية للبنين', right - 145, 80, 29, true, 'right', 930);
    text(`إحصائيات الامتحان — ${examName}`, right - 145, 125, 26, true, 'right', 930);

    const scope = [
      `الصف: ${options.grade || 'كل الصفوف'}`,
      `الشعبة: ${options.section || 'كل الشعب'}`,
      options.search ? `البحث: ${options.search}` : '',
      `الإصدار: ${today()}`,
    ].filter(Boolean).join('   ·   ');

    text(scope, right, 205, 18);
    y = 245;
  }

  function ensure(height) {
    if (y + height > bottom) newPage();
  }

  function section(title) {
    ensure(90);
    ctx.fillStyle = '#eaf3fa';
    ctx.fillRect(left, y, width, 52);
    text(title, right - 16, y + 26, 26, true);
    y += 70;
  }

  function paragraph(value, size = 23, bold = false) {
    ctx.font = `${bold ? '700' : '400'} ${size}px ${font}`;
    const lines = [];
    let current = '';

    for (const word of String(value).split(/\s+/)) {
      const next = current ? `${current} ${word}` : word;

      if (current && ctx.measureText(next).width > width - 40) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }

    if (current) lines.push(current);

    for (const value of lines) {
      ensure(36);
      text(value, right - 20, y + 16, size, bold, 'right', width - 40);
      y += 36;
    }

    y += 8;
  }

  function table(headers, rows, widths, height = 48) {
    function header() {
      ctx.fillStyle = '#dfeef8';
      ctx.fillRect(left, y, width, height);
      let x = right;

      headers.forEach((label, index) => {
        text(label, x - widths[index] / 2, y + height / 2, 20, true, 'center', widths[index] - 14);
        x -= widths[index];
      });

      y += height;
    }

    ensure(height * 2);
    header();

    rows.forEach((row, rowIndex) => {
      if (y + height > bottom) {
        newPage();
        header();
      }

      ctx.fillStyle = rowIndex % 2 ? '#f3f8fc' : '#fff';
      ctx.fillRect(left, y, width, height);

      let x = right;

      row.forEach((value, index) => {
        text(value, x - widths[index] / 2, y + height / 2, 21, false, 'center', widths[index] - 16);
        x -= widths[index];
      });

      rule(y + height);
      y += height;
    });

    y += 24;
  }

  newPage();

  text('بسم الله الرحمن الرحيم', canvas.width / 2, y + 30, 35, true, 'center');
  y += 80;

  section('مقدمة التقرير');

  paragraph('الحمد لله رب العالمين، والصلاة والسلام على سيدنا محمد وعلى آله وصحبه أجمعين.', 23);

  paragraph(
    `بحمد الله وتوفيقه، أنهينا امتحان ${examName}. ` +
    'ونضع بين أيديكم هذا التقرير لعرض النتائج وتحليلها، ومتابعة المستوى الدراسي، وتحديد جوانب القوة والمواد التي تحتاج إلى اهتمام أكبر.',
    23
  );

  section('ماذا يحتوي هذا التقرير؟');

  [
    '١. أعلى وأقل نسبة نجاح: تحديد المواد صاحبة أعلى وأقل نسبة، مع إظهار المواد المتساوية.',
    '٢. إحصائيات المواد: نسب النجاح، ومتوسط الدرجات، وأعلى وأقل درجة، وأعداد الناجحين والراسبين بكل مادة.',
    '٣. الرسوم البيانية: مقارنة نسب النجاح بين المواد بصورة بصرية واضحة.',
    '٤. توزيع الدرجات: عرض الدرجات ضمن فئات تبدأ بأقل من ٥٠ وتنتهي بفئة ٩٠–١٠٠.',
    '٥. مقارنة الصفوف والشعب: مقارنة نسبة النجاح ومتوسط الدرجات في المادة نفسها.',
    '٦. قوائم المتابعة: أسماء الطلاب الراسبين في كل مادة ودرجاتهم لتسهيل المتابعة.',
  ].forEach(value => paragraph(value, 22));

  section('طريقة قراءة النتائج');

  paragraph(
    'درجة ٥٠ فأكثر نجاح، وأقل من ٥٠ رسوب. الخانة الفارغة «لم تُدخل» تعني أن الطالب لم يمتحن، وتُستبعد من الحسابات. أما الصفر فيدخل بوصفه درجة فعلية.',
    22
  );

  paragraph(
    'نسبة النجاح = عدد الناجحين في المادة ÷ عدد الطلاب الذين لديهم درجة مدخلة فيها × ١٠٠.',
    22
  );

  paragraph('مع الشكر والتقدير لأساتذتنا الكرام على جهودهم، ونسأل الله لطلابنا دوام التوفيق والنجاح.', 22);

  newPage();

  section('أعلى نسبة نجاح');
  paragraph(
    `${stats.best.map(item => item.subject).join('، ')} — ${percentage.format(stats.best[0].rate)}`,
    27
  );

  section('أقل نسبة نجاح');
  paragraph(
    `${stats.worst.map(item => item.subject).join('، ')} — ${percentage.format(stats.worst[0].rate)}`,
    27
  );

  paragraph('المواد التي لا تحتوي على درجات مدخلة مستبعدة من المقارنة.', 19);

  section('ترتيب المواد حسب نسبة النجاح');

  table(
    ['المادة', 'نسبة النجاح', 'المتوسط', 'أعلى درجة', 'أقل درجة', 'ناجح', 'راسب'],
    stats.ranked.map(item => [
      item.subject,
      percentage.format(item.rate),
      number.format(item.average),
      number.format(item.highest),
      number.format(item.lowest),
      number.format(item.passed),
      number.format(item.failed),
    ]),
    [300, 180, 150, 135, 135, 110, 110]
  );

  section('مقارنة نسب النجاح بيانياً');

  for (const item of stats.ranked) {
    ensure(56);

    text(item.subject, right, y + 24, 22, false, 'right', 290);

    ctx.fillStyle = '#e8eff5';
    ctx.fillRect(185, y + 10, 660, 28);

    ctx.fillStyle = '#397fa8';
    ctx.fillRect(185 + 660 * (1 - item.rate), y + 10, 660 * item.rate, 28);

    text(percentage.format(item.rate), 155, y + 24, 22, true, 'right', 100);
    y += 54;
  }

  y += 20;

  section('توزيع الدرجات في كل مادة');

  table(
    ['المادة', 'أقل من ٥٠', '٥٠ إلى <٦٠', '٦٠ إلى <٧٠', '٧٠ إلى <٨٠', '٨٠ إلى <٩٠', '٩٠ إلى ١٠٠'],
    stats.materials.map(item => [
      item.subject,
      ...item.bands.map(value => number.format(value)),
    ]),
    [280, 140, 140, 140, 140, 140, 140]
  );

  section('مقارنة الصفوف والشعب في كل مادة');

  table(
    ['المادة', 'الصف', 'الشعبة', 'نسبة النجاح', 'المتوسط', 'ناجح', 'راسب'],
    stats.comparisons.map(item => [
      item.subject,
      item.grade,
      item.section,
      percentage.format(item.rate),
      number.format(item.average),
      number.format(item.passed),
      number.format(item.failed),
    ]),
    [270, 270, 90, 170, 120, 100, 100]
  );

  section('قوائم الطلاب الراسبين حسب المادة');

  for (const material of stats.materials) {
    const failed = material.items
      .filter(item => item.score < 50)
      .sort((a, b) => a.score - b.score || compareNames(a.student, b.student));

    ensure(120);
    paragraph(material.subject, 25);

    if (!failed.length) {
      paragraph('لا يوجد طلاب راسبون ضمن الدرجات المدخلة لهذه المادة.', 21);
      continue;
    }

    table(
      ['اسم الطالب', 'الصف', 'الشعبة', 'الدرجة'],
      failed.map(item => [
        item.student.full_name,
        item.student.grade,
        item.student.section,
        number.format(item.score),
      ]),
      [500, 340, 130, 150]
    );
  }

  flush();

  pdf.save(`إحصائيات-${safeFileName(examName)}-${options.month}.pdf`);
}

/* بطاقات الطلاب: طالبان في ورقة A4 */
async function exportBook(students, options) {
  const monthly = options.kind === 'monthly';
  const ordered = sortRoster(students);

  if (!ordered.length) throw new Error('لا يوجد طلاب لتنزيل بطاقاتهم.');

  const examName = options.examName || askExamName();
  const { jsPDF, logo } = await loadPdfAssets();

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 2263;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذّر تجهيز PDF.');

  const scores = new Map((options.grades || []).map(row => [
    scoreKey(row.student_id, row.subject), row.score,
  ]));

  const ratings = new Map((options.ratings || []).map(row => [
    scoreKey(row.student_id, row.subject), row.rating === 'يحتاج متابعة' ? 'ضعيف' : row.rating,
  ]));

  const notes = new Map((options.notes || []).map(row => [
    String(row.student_id), row,
  ]));

  const advisors = new Map((options.advisors || []).map(row => [
    classKey(row.grade, row.section), row.advisor_name,
  ]));

  const accent = monthly ? '#34799b' : '#27664c';
  const pale = monthly ? '#e5f2f8' : '#e9f3ec';
  const font = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';

  function text(value, x, y, size = 26, bold = false, align = 'right', max = 1300) {
    ctx.direction = 'rtl';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1c303d';
    ctx.font = `${bold ? '700' : '400'} ${size}px ${font}`;
    ctx.fillText(String(value), x, y, max);
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function wrap(value, width, size) {
    ctx.font = `400 ${size}px ${font}`;
    const lines = [];

    for (const block of String(value).split('\n')) {
      let current = '';

      for (const word of block.split(/\s+/).filter(Boolean)) {
        const next = current ? `${current} ${word}` : word;

        if (current && ctx.measureText(next).width > width) {
          lines.push(current);
          current = word;
        } else {
          current = next;
        }
      }

      lines.push(current);
    }

    return lines;
  }

  function paragraph(value, x, y, width, height, initial = 23) {
    const content = String(value ?? '').trim();
    if (!content) return;

    let size = initial;
    let lines = wrap(content, width, size);

    while (size > 10 && lines.length * size * 1.55 > height) {
      size -= 1;
      lines = wrap(content, width, size);
    }

    const spacing = Math.min(size * 1.55, height / Math.max(1, lines.length));

    lines.forEach((value, index) => {
      text(value, x, y + spacing * (index + 0.5), size, false, 'right', width);
    });
  }

  function box(x, y, width, height, title) {
    ctx.fillStyle = pale;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
    text(title, x + width / 2, y + height / 2, 27, true, 'center');
  }

  function draw(student, top) {
    const left = 80;
    const right = 1520;

    ctx.fillStyle = '#fff';
    ctx.fillRect(left, top, right - left, 1000);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;

    ctx.fillStyle = monthly ? '#edf6fb' : '#f0f7f2';

    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left + 140, top);
    ctx.lineTo(left, top + 100);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(right, top + 1000);
    ctx.lineTo(right - 140, top + 1000);
    ctx.lineTo(right, top + 900);
    ctx.closePath();
    ctx.fill();

    ctx.strokeRect(left, top, right - left, 1000);

    const scale = Math.min(135 / logo.naturalWidth, 135 / logo.naturalHeight);
    const logoWidth = logo.naturalWidth * scale;
    const logoHeight = logo.naturalHeight * scale;

    ctx.drawImage(
      logo,
      right - 165 + (135 - logoWidth) / 2,
      top + 30 + (135 - logoHeight) / 2,
      logoWidth,
      logoHeight
    );

    text('ثانوية حنان الأهلية للبنين', 800, top + 65, 39, true, 'center', 1000);
    text(monthly ? 'بطاقة الدرجات الشهرية' : 'تقييم الطالب الشهري', 800, top + 122, 32, false, 'center');

    line(650, top + 158, 950, top + 158);

    text(`اسم الطالب: ${student.full_name}`, right - 30, top + 208, 27, true, 'right', 630);
    text(`الصف والشعبة: ${student.grade} / ${student.section}`, 850, top + 208, 24, false, 'right', 440);
    text(examName, 390, top + 208, 24, false, 'right', 285);

    const tableX = 110;
    const tableRight = monthly ? 925 : 1490;
    const divider = monthly ? 360 : 720;
    const tableTop = top + 260;
    const rowHeight = 57;

    ctx.fillStyle = pale;
    ctx.fillRect(tableX, tableTop, tableRight - tableX, rowHeight);

    text('المادة', (divider + tableRight) / 2, tableTop + 28, 28, true, 'center');
    text(monthly ? 'الدرجة' : 'التقييم', (tableX + divider) / 2, tableTop + 28, 28, true, 'center');

    subjects.forEach((subject, index) => {
      const y = tableTop + (index + 1) * rowHeight;

      if (index % 2) {
        ctx.fillStyle = '#f8fbfd';
        ctx.fillRect(tableX, y, tableRight - tableX, rowHeight);
      }

      text(subject, tableRight - 22, y + 28, 27, false, 'right', tableRight - divider - 42);

      const value = monthly
        ? scores.get(scoreKey(student.id, subject))
        : ratings.get(scoreKey(student.id, subject));

      const missing = value === null || value === undefined || value === '';

      text(
        missing ? monthly ? 'لم تُدخل الدرجة' : 'غير مقيّم حتى الآن' : String(value),
        (tableX + divider) / 2,
        y + 28,
        missing ? 20 : monthly ? 31 : 27,
        !missing,
        'center',
        divider - tableX - 26
      );
    });

    ctx.strokeStyle = accent;
    ctx.strokeRect(tableX, tableTop, tableRight - tableX, rowHeight * 10);
    line(divider, tableTop, divider, tableTop + rowHeight * 10);

    for (let row = 1; row < 10; row += 1) {
      line(tableX, tableTop + row * rowHeight, tableRight, tableTop + row * rowHeight);
    }

    if (monthly) {
      const observation = notes.get(String(student.id)) || emptyNotes;
      const sideX = 965;
      const sideWidth = 525;
      const middle = sideX + sideWidth / 2;

      box(sideX, tableTop, sideWidth, 57, 'السلوك');
      ctx.strokeRect(sideX, tableTop + 57, sideWidth, 180);
      line(middle, tableTop + 57, middle, tableTop + 237);

      text('الموجب', sideX + sideWidth * 0.75, tableTop + 88, 25, true, 'center');
      text('السالب', sideX + sideWidth * 0.25, tableTop + 88, 25, true, 'center');

      paragraph(observation.positive, sideX + sideWidth - 18, tableTop + 112, sideWidth / 2 - 36, 112);
      paragraph(observation.negative, middle - 18, tableTop + 112, sideWidth / 2 - 36, 112);

      const notesTop = tableTop + 260;
      box(sideX, notesTop, sideWidth, 57, 'ملاحظات');
      ctx.strokeRect(sideX, notesTop + 57, sideWidth, 253);

      paragraph(observation.notes, sideX + sideWidth - 20, notesTop + 70, sideWidth - 40, 225, 24);

      const advisor = advisors.get(classKey(student.grade, student.section));

      text(`المرشد: ${advisor || 'لم يُحدد'}`, 1490, top + 910, 26, true, 'right', 515);

      text('ولي الأمر', 1490, top + 965, 26, true);
      line(1010, top + 965, 1355, top + 965);

      text('مدير المدرسة: جودت صالح طالب', 895, top + 910, 26, true);
    
    } else {
      text('الملاحظات:', 1490, top + 872, 26);
      const advisor = advisors.get(classKey(student.grade, student.section));
      text(`المرشد: ${advisor || 'لم يُحدد'}`, 1490, top + 910, 26, true, 'right', 650);
      text('مدير المدرسة: جودت صالح طالب', 1490, top + 950, 26, true);
     
      text('ولي الأمر', 700, top + 950, 26, true);
      line(140, top + 950, 550, top + 950);
    }
  }

  for (let index = 0; index < ordered.length; index += 2) {
    if (index) pdf.addPage();

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    draw(ordered[index], 75);

    if (ordered[index + 1]) {
      ctx.strokeStyle = '#b8cbd5';
      ctx.setLineDash([10, 12]);
      line(80, 1127, 1520, 1127);
      ctx.setLineDash([]);
      draw(ordered[index + 1], 1180);
    }

    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  pdf.save(
    monthly
      ? `بطاقات-${safeFileName(examName)}-${options.month}.pdf`
      : `تقييمات-${safeFileName(examName)}-${options.week}.pdf`
  );
}

/* إدارة الطلاب */
function StudentManager({ students, refresh }) {
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState(false);

  const busy = saving || deletingId !== null;
  useUnsavedWarning(Boolean(draft) || busy);

  const grades = [...new Set(students.map(row => row.grade))];

  const sections = [...new Set(
    students.filter(row => !grade || row.grade === grade)
      .map(row => row.section)
  )].sort(alphabetical.compare);

  const visible = students.filter(row =>
    (!grade || row.grade === grade) &&
    (!section || row.section === section) &&
    row.full_name.includes(search.trim())
  ).sort(compareNames);

  function edit(student) {
    if (busy) return;
    setMessage('');
    setMessageError(false);

    setDraft(student ? {
      id: Number(student.id),
      full_name: student.full_name,
      grade: student.grade,
      section: student.section,
      enrollment_status: student.enrollment_status || '',
    } : {
      id: null,
      full_name: '',
      grade,
      section,
      enrollment_status: '',
    });
  }

  async function save(event) {
    event.preventDefault();
    if (busy || !draft) return;

    setSaving(true);
    setMessage('');
    setMessageError(false);

    try {
      await request('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });

      setDraft(null);

      try {
        await refresh();
        setMessage('تم حفظ بيانات الطالب.');
      } catch {
        setMessage('تم الحفظ، لكن تعذّر تحديث القائمة.');
        setMessageError(true);
      }
    } catch (error) {
      setMessage(error.message);
      setMessageError(true);
    } finally {
      setSaving(false);
    }
  }

  async function deleteStudent(student) {
    if (busy || draft) return;

    if (!window.confirm(
      `هل تريد حذف الطالب "${student.full_name}"؟\n\n` +
      `الصف: ${student.grade} — الشعبة: ${student.section}\n\n` +
      'سيتم حذف الطالب وجميع درجاته وتقييماته وملاحظاته نهائياً.'
    )) return;

    const id = Number(student.id);
    setDeletingId(id);
    setMessage('');
    setMessageError(false);

    try {
      const result = await request('/api/students/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      if (result.deleted !== true) {
        throw new Error('تعذّر التحقق من الحذف. أعد تحميل القائمة.');
      }

      try {
        await refresh(id);
        setMessage(`تم حذف الطالب "${student.full_name}".`);
      } catch {
        setMessage('تم الحذف، لكن تعذّر تحديث بقية القائمة.');
        setMessageError(true);
      }
    } catch (error) {
      setMessage(error.message);
      setMessageError(true);
    } finally {
      setDeletingId(null);
    }
  }

  async function reload() {
    if (busy) return;

    setSaving(true);
    setMessage('');
    setMessageError(false);

    try {
      await refresh();
      setMessage('تم تحديث قائمة الطلاب.');
    } catch (error) {
      setMessage(error.message);
      setMessageError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cp-card">
      <div className="cp-toolbar">
        <div>
          <h2>إدارة الطلاب</h2>
          <p className="cp-muted">
            {number.format(visible.length)} من {number.format(students.length)} طالب · مرتّبة أبجدياً
          </p>
        </div>
        <div className="cp-actions">
          <button type="button" className="cp-quiet" disabled={busy} onClick={reload}>إعادة تحميل القائمة</button>
          <button type="button" disabled={busy || Boolean(draft)} onClick={() => edit()}>＋ إضافة طالب</button>
        </div>
      </div>

      {draft && (
        <form className="cp-editor" onSubmit={save}>
          <h3>{draft.id === null ? 'إضافة طالب' : 'تعديل معلومات الطالب'}</h3>
          <div className="cp-filters">
            {[
              ['full_name', 'اسم الطالب', 160],
              ['grade', 'الصف', 80],
              ['section', 'الشعبة', 20],
              ['enrollment_status', 'الحالة (اختياري)', 60],
            ].map(([field, label, limit]) => (
              <label key={field}>
                {label}
                <input
                  value={draft[field]}
                  required={field !== 'enrollment_status'}
                  maxLength={limit}
                  disabled={busy}
                  onChange={event => {
                    const value = event.target.value;
                    setDraft(previous => ({ ...previous, [field]: value }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className="cp-actions">
            <button type="submit" disabled={busy}>{saving ? 'جارٍ الحفظ…' : 'حفظ بيانات الطالب'}</button>
            <button type="button" className="cp-quiet" disabled={busy} onClick={() => setDraft(null)}>إلغاء</button>
          </div>
        </form>
      )}

      <div className="cp-filters">
        <label>
          البحث بالاسم
          <input type="search" value={search} disabled={busy} onChange={event => setSearch(event.target.value)} />
        </label>
        <label>
          الصف
          <select value={grade} disabled={busy} onChange={event => {
            setGrade(event.target.value);
            setSection('');
          }}>
            <option value="">كل الصفوف</option>
            {grades.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>
          الشعبة
          <select value={section} disabled={busy} onChange={event => setSection(event.target.value)}>
            <option value="">كل الشعب</option>
            {sections.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </div>

      {message && (
        <p className={messageError ? 'cp-error' : 'cp-message'} role={messageError ? 'alert' : 'status'}>{message}</p>
      )}

      <div className="cp-table">
        <table>
          <thead>
            <tr><th>ت</th><th>اسم الطالب</th><th>الصف</th><th>الشعبة</th><th>الحالة</th><th>الإجراءات</th></tr>
          </thead>
          <tbody>
            {visible.map((student, index) => (
              <tr key={student.id}>
                <td>{number.format(index + 1)}</td>
                <th scope="row">{student.full_name}</th>
                <td>{student.grade}</td>
                <td>{student.section}</td>
                <td>{student.enrollment_status || '—'}</td>
                <td>
                  <div className="cp-row-actions">
                    <button type="button" className="cp-quiet" disabled={busy || Boolean(draft)} onClick={() => edit(student)}>تعديل</button>
                    <button type="button" className="cp-danger" disabled={busy || Boolean(draft)} onClick={() => deleteStudent(student)}>
                      {deletingId === Number(student.id) ? 'جارٍ الحذف…' : 'حذف'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!visible.length && <p className="cp-muted">لا يوجد طلاب مطابقون.</p>}
    </section>
  );
}

/* مرشدو الصفوف */
function AdvisorManager({ students, advisors, onSaved }) {
  const [changes, setChanges] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const dirty = Object.keys(changes).length;
  useUnsavedWarning(dirty > 0 || saving);

  const saved = new Map(advisors.map(row => [
    classKey(row.grade, row.section), row.advisor_name,
  ]));

  const classes = new Map();

  for (const student of students) {
    const key = classKey(student.grade, student.section);

    if (!classes.has(key)) {
      classes.set(key, {
        grade: student.grade,
        section: student.section,
        count: 0,
      });
    }

    classes.get(key).count += 1;
  }

  function change(key, value) {
    setMessage('');

    setChanges(previous => {
      const next = { ...previous };
      if (value === (saved.get(key) || '')) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!dirty || saving) return;

    setSaving(true);
    setMessage('');

    try {
      const entries = Object.entries(changes).map(([key, name]) => {
        const [grade, section] = JSON.parse(key);
        return { grade, section, advisor_name: name };
      });

      const result = await request('/api/students/advisors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
      });

      onSaved(result.rows);
      setChanges({});
      setMessage('تم حفظ أسماء المرشدين.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cp-card">
      <span className="cp-badge">إعدادات البطاقات</span>
      <h2>مرشدو الصفوف</h2>
      <p className="cp-muted">الاسم المحفوظ يظهر حسب صف الطالب وشعبته.</p>

      <form onSubmit={save}>
        <div className="cp-table cp-advisors-table">
          <table>
            <thead><tr><th>الصف</th><th>الشعبة</th><th>الطلاب</th><th>اسم المرشد</th></tr></thead>
            <tbody>
              {[...classes.entries()].map(([key, group]) => (
                <tr key={key} className={Object.hasOwn(changes, key) ? 'cp-pending' : ''}>
                  <th scope="row">{group.grade}</th>
                  <td>{group.section}</td>
                  <td>{number.format(group.count)}</td>
                  <td>
                    <input
                      value={changes[key] ?? saved.get(key) ?? ''}
                      maxLength={160}
                      disabled={saving}
                      placeholder="اكتب اسم المرشد"
                      aria-label={`مرشد ${group.grade} الشعبة ${group.section}`}
                      onChange={event => change(key, event.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="cp-save">
          <p role="status">{message || (dirty ? `${dirty} تغييرات غير محفوظة` : 'يمكن تعديل الأسماء في أي وقت.')}</p>
          <button type="submit" disabled={saving || !dirty}>{saving ? 'جارٍ الحفظ…' : 'حفظ أسماء المرشدين'}</button>
        </div>
      </form>
    </section>
  );
}

/* التقييمات الشهرية */
function MonthlyRatingReports({ students }) {
  const [date, setDate] = useState('');
  const [query, setQuery] = useState(null);
  const [ratings, setRatings] = useState(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const week = today().slice(0, 7);
    setDate(week);
    setQuery({ week });
  }, []);

  useEffect(() => {
    if (!query) return;

    const controller = new AbortController();

    readList(
      `/api/ratings?${new URLSearchParams({ month: query.week })}`,
      controller.signal
    ).then(rows => {
      if (!controller.signal.aborted) setRatings(rows);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause.message);
    });

    return () => controller.abort();
  }, [query]);

  const byStudent = new Map();

  for (const row of ratings || []) {
    if (!row.rating || !subjects.includes(row.subject)) continue;

    const id = String(row.student_id);
    if (!byStudent.has(id)) byStudent.set(id, new Set());
    byStudent.get(id).add(row.subject);
  }

  const groups = new Map();
  let done = 0;

  for (const student of students) {
    const key = classKey(student.grade, student.section);

    if (!groups.has(key)) {
      groups.set(key, {
        grade: student.grade,
        section: student.section,
        count: 0,
        counts: new Map(),
      });
    }

    const group = groups.get(key);
    group.count += 1;

    for (const subject of byStudent.get(String(student.id)) || []) {
      group.counts.set(subject, (group.counts.get(subject) || 0) + 1);
      done += 1;
    }
  }

  async function download() {
    if (!students.length || ratings === null || exporting) return;

    setExporting(true);
    setMessage('');

    try {
      const examName = askExamName();
      const [fresh, freshAdvisors] = await Promise.all([
        readList(`/api/ratings?${new URLSearchParams({ month: query.week })}`),
        readList('/api/students/advisors'),
      ]);

      setRatings(fresh);

      await exportBook(students, {
        kind: 'rating',
        week: query.week,
        ratings: fresh,
        advisors: freshAdvisors,
        examName,
      });

      setMessage(`تم تجهيز ${Math.ceil(students.length / 2)} صفحة.`);
    } catch (cause) {
      setMessage(cause.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="cp-card">
      <h2>الإنجاز والتقارير الشهرية</h2>

      <form className="cp-inline" onSubmit={event => {
        event.preventDefault();
        if (!date || exporting) return;
        setRatings(null);
        setError('');
        setMessage('');
        setQuery({ week: date });
      }}>
        <label>
          شهر التقييمات المحفوظة
          <input type="month" dir="ltr" required disabled={exporting} value={date} onChange={event => setDate(event.target.value)} />
        </label>
        <button type="submit" disabled={!date || exporting}>عرض الإنجاز</button>
      </form>

      {error && <p className="cp-error" role="alert">{error}</p>}
      {query && ratings === null && !error && <p role="status">جارٍ التحميل…</p>}

      {ratings !== null && (
        <>
          <div className="cp-metrics">
            <div><span>الطلاب</span><strong>{students.length}</strong></div>
            <div><span>التقييمات</span><strong>{done} / {students.length * subjects.length}</strong></div>
            <div><span>الإنجاز</span><strong>{percent(done, students.length * subjects.length)}</strong></div>
          </div>

          <div className="cp-actions">
            <button type="button" disabled={exporting || !students.length} onClick={download}>
              {exporting ? 'جارٍ تجهيز PDF…' : 'تنزيل كتاب التقييمات PDF'}
            </button>
            <span role="status">{message}</span>
          </div>

          {[...groups.entries()].map(([key, group]) => (
            <details className="cp-group" key={key}>
              <summary>{group.grade} · الشعبة {group.section} · {group.count} طالب</summary>
              <div className="cp-table">
                <table>
                  <thead><tr><th>المادة</th><th>المحفوظ</th><th>الإنجاز</th></tr></thead>
                  <tbody>
                    {subjects.map(subject => {
                      const count = group.counts.get(subject) || 0;
                      return (
                        <tr key={subject}>
                          <th scope="row">{subject}</th>
                          <td>{count} من {group.count}</td>
                          <td>{percent(count, group.count)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </>
      )}
    </section>
  );
}

/* الدرجات الشهرية والكروت والإحصائيات والبلاغ */
function MonthlyCards({ students, advisors, onAdvisorsLoaded }) {
  const [month, setMonth] = useState('');
  const [query, setQuery] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [changes, setChanges] = useState({});
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState('');
  const [message, setMessage] = useState('');
  const [noticeDraft, setNoticeDraft] = useState(null);

  const dirty = Object.keys(changes).length;
  const busy = saving || Boolean(exporting);

  useUnsavedWarning(dirty > 0 || saving);

  useEffect(() => {
    const value = today().slice(0, 7);
    setMonth(value);
    setQuery({ month: value });
  }, []);

  useEffect(() => {
    const existing = new Set(students.map(student => String(student.id)));

    setChanges(previous => {
      const entries = Object.entries(previous);
      const remaining = entries.filter(([id]) => existing.has(id));
      return remaining.length === entries.length
        ? previous
        : Object.fromEntries(remaining);
    });
  }, [students]);

  useEffect(() => {
    if (!query) return;

    const controller = new AbortController();
    const params = new URLSearchParams({ month: query.month });

    Promise.all([
      readList(`/api/grades?${params}`, controller.signal),
      readList(`/api/students/monthly?${params}`, controller.signal),
    ]).then(([grades, notes]) => {
      if (!controller.signal.aborted) {
        setData({ month: query.month, grades, notes });
      }
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause.message);
    });

    return () => controller.abort();
  }, [query]);

  const grades = [...new Set(students.map(row => row.grade))];

  const sections = [...new Set(
    students.filter(row => !grade || row.grade === grade)
      .map(row => row.section)
  )].sort(alphabetical.compare);

  function filterStudents(rows, includeSearch = true) {
    return sortRoster(rows.filter(row =>
      (!grade || row.grade === grade) &&
      (!section || row.section === section) &&
      (!includeSearch || row.full_name.includes(search.trim()))
    ));
  }

  const visible = filterStudents(students);

  const scores = new Map((data?.grades || []).map(row => [
    scoreKey(row.student_id, row.subject), row.score,
  ]));

  const notes = new Map((data?.notes || []).map(row => [
    String(row.student_id), row,
  ]));

  const advisorMap = new Map((advisors || []).map(row => [
    classKey(row.grade, row.section), row.advisor_name,
  ]));

  const completed = data
    ? validGradeEntries(visible, data.grades).length
    : 0;

  function edit(id, field, value) {
    setMessage('');

    setChanges(previous => {
      const saved = notes.get(String(id)) || emptyNotes;

      const draft = {
        positive: saved.positive || '',
        negative: saved.negative || '',
        notes: saved.notes || '',
        ...previous[id],
        [field]: value,
      };

      const next = { ...previous };

      if (['positive', 'negative', 'notes'].every(
        name => draft[name] === (saved[name] || '')
      )) delete next[id];
      else next[id] = draft;

      return next;
    });
  }

  function loadMonth(event) {
    event.preventDefault();
    if (!month || busy) return;
    if (dirty && !window.confirm('عندك تغييرات غير محفوظة. تريد تغيير الشهر؟')) return;

    setChanges({});
    setData(null);
    setError('');
    setMessage('');
    setQuery({ month });
  }

  async function save() {
    if (!data || !dirty || busy) return;

    setSaving(true);
    setMessage('');

    try {
      const existing = new Set(students.map(student => String(student.id)));

      const entries = Object.entries(changes)
        .filter(([id]) => existing.has(id))
        .map(([id, values]) => ({ id: Number(id), ...values }));

      if (!entries.length) {
        setChanges({});
        setMessage('لا توجد تغييرات تخص طلاباً موجودين.');
        return;
      }

      const result = await request('/api/students/monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: data.month, entries }),
      });

      setData(previous => ({
        ...previous,
        notes: mergeRows(previous.notes, result.rows, row => String(row.student_id)),
      }));

      setChanges({});
      setMessage('تم حفظ السلوك والملاحظات.');
    } catch (cause) {
      setMessage(cause.message);
    } finally {
      setSaving(false);
    }
  }

  async function download(kind) {
    if (!data || busy || dirty) return;
    if (kind !== 'notice' && !visible.length) return;

    setExporting(kind);
    setMessage('جارٍ تحميل آخر البيانات…');

    try {
      const params = new URLSearchParams({ month: data.month });

      if (kind === 'notice') {
        const [freshGrades, freshRoster] = await Promise.all([
          readList(`/api/grades?${params}`),
          readList('/api/roster'),
        ]);

        // البحث بالاسم لا يغير العدد الكلي لطلاب الشعبة.
        const selected = filterStudents(freshRoster, false);
        const rows = buildMissingRows(selected, freshGrades);

        setData(previous => ({ ...previous, grades: freshGrades }));

        if (!rows.length) {
          throw new Error('درجات الصفوف والشعب المحددة مكتملة، ولا توجد حالات للبلاغ.');
        }

        setNoticeDraft({
          rows,
          month: data.month,
        });

        setMessage('اختر السطور التي تريد إظهارها من نافذة تنظيم البلاغ.');
        return;
      }

      if (kind === 'statistics') {
        const [freshGrades, freshRoster] = await Promise.all([
          readList(`/api/grades?${params}`),
          readList('/api/roster'),
        ]);

        const selected = filterStudents(freshRoster);

        setData(previous => ({ ...previous, grades: freshGrades }));

        await exportExamStatistics(selected, freshGrades, {
          month: data.month,
          grade,
          section,
          search: search.trim(),
        });

        setMessage('تم تنزيل تقرير إحصائيات الامتحان.');
        return;
      }

      const [freshGrades, freshNotes, freshAdvisors, freshRoster] = await Promise.all([
        readList(`/api/grades?${params}`),
        readList(`/api/students/monthly?${params}`),
        readList('/api/students/advisors'),
        readList('/api/roster'),
      ]);

      const selected = filterStudents(freshRoster);
      onAdvisorsLoaded(freshAdvisors);

      setData(previous => ({
        ...previous,
        grades: freshGrades,
        notes: freshNotes,
      }));

      await exportBook(selected, {
        kind: 'monthly',
        month: data.month,
        grades: freshGrades,
        notes: freshNotes,
        advisors: freshAdvisors,
      });

      setMessage(
        `تم تجهيز ${selected.length} بطاقة في ${Math.ceil(selected.length / 2)} صفحة.`
      );
    } catch (cause) {
      setMessage(cause.message);
    } finally {
      setExporting('');
    }
  }

  return (
    <section className="cp-card cp-monthly">
      <span className="cp-badge">الدرجات والتقارير</span>
      <h2>الدرجات والبطاقات والإحصائيات</h2>
      <p className="cp-muted">
        اختر شهر البيانات والصف والشعبة، ثم نزّل الكروت أو الإحصائيات أو جهّز البلاغ.
      </p>

      <form className="cp-inline" onSubmit={loadMonth}>
        <label>
          شهر البيانات المحفوظة
          <input
            type="month"
            min="1900-01"
            max="2200-12"
            required
            dir="ltr"
            value={month}
            disabled={busy}
            onChange={event => setMonth(event.target.value)}
          />
        </label>
        <button type="submit" disabled={busy || !month}>عرض الدرجات</button>
      </form>

      {error && <p className="cp-error" role="alert">{error}</p>}
      {query && !data && !error && <p role="status">جارٍ تحميل الدرجات…</p>}

      {data && (
        <>
          <div className="cp-filters">
            <label>
              البحث بالاسم
              <input type="search" disabled={busy} value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <label>
              الصف
              <select disabled={busy} value={grade} onChange={event => {
                setGrade(event.target.value);
                setSection('');
              }}>
                <option value="">كل الصفوف</option>
                {grades.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label>
              الشعبة
              <select disabled={busy} value={section} onChange={event => setSection(event.target.value)}>
                <option value="">كل الشعب</option>
                {sections.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
          </div>

          <div className="cp-metrics">
            <div><span>شهر البيانات</span><strong>{monthLabel(data.month)}</strong></div>
            <div><span>الطلاب الظاهرون</span><strong>{visible.length}</strong></div>
            <div><span>الدرجات المدخلة</span><strong>{completed} / {visible.length * subjects.length}</strong></div>
          </div>

          <div className="cp-download-panel">
            <div>
              <h3>تنزيل الملفات وتنظيم البلاغ</h3>
              <p className="cp-muted">البلاغ قابل للتعديل قبل تنزيل الصورة.</p>
            </div>

            <div className="cp-actions">
              <button type="button" disabled={busy || Boolean(dirty) || !visible.length} onClick={() => download('cards')}>
                {exporting === 'cards' ? 'جارٍ تجهيز الكروت…' : 'تنزيل بطاقات الدرجات PDF'}
              </button>

              <button
                type="button"
                className="cp-statistics-button"
                disabled={busy || Boolean(dirty) || !visible.length}
                onClick={() => download('statistics')}
              >
                {exporting === 'statistics' ? 'جارٍ تجهيز الإحصائيات…' : 'تنزيل إحصائيات الامتحان PDF'}
              </button>

              <button
                type="button"
                className="cp-notice-button"
                disabled={busy || Boolean(dirty) || !students.length}
                onClick={() => download('notice')}
              >
                {exporting === 'notice' ? 'جارٍ تجهيز القائمة…' : 'تنظيم بلاغ الدرجات الناقصة'}
              </button>
            </div>

            <p className="cp-statistics-help">
              الإحصائيات والكروت تتبع البحث الحالي. البلاغ يعتمد على كامل طلاب الصف والشعبة دون البحث بالاسم.
            </p>
          </div>

          <div className="cp-table cp-monthly-table">
            <table>
              <thead>
                <tr>
                  <th>اسم الطالب</th><th>المرشد</th>
                  {subjects.map(subject => <th key={subject}>{subject}</th>)}
                  <th>السلوك الموجب</th><th>السلوك السالب</th><th>ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(student => {
                  const id = String(student.id);
                  const observation = changes[id] || notes.get(id) || emptyNotes;

                  return (
                    <tr key={id} className={Object.hasOwn(changes, id) ? 'cp-pending' : ''}>
                      <th scope="row">
                        {student.full_name}
                        <small>{student.grade} · {student.section}</small>
                      </th>

                      <td className="cp-advisor-name">
                        {advisorMap.get(classKey(student.grade, student.section)) || 'لم يُحدد'}
                      </td>

                      {subjects.map(subject => (
                        <td className="cp-score" key={subject}>
                          {scores.get(scoreKey(id, subject)) ?? '—'}
                        </td>
                      ))}

                      {['positive', 'negative', 'notes'].map(field => (
                        <td key={field}>
                          <textarea
                            rows={3}
                            maxLength={field === 'notes' ? 500 : 200}
                            disabled={busy}
                            value={observation[field] || ''}
                            aria-label={`${
                              field === 'positive' ? 'السلوك الموجب'
                                : field === 'negative' ? 'السلوك السالب'
                                  : 'ملاحظات'
                            } للطالب ${student.full_name}`}
                            onChange={event => edit(id, field, event.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!visible.length && <p className="cp-muted">لا يوجد طلاب مطابقون.</p>}

          <div className="cp-save">
            <p role="status">
              {message || (dirty
                ? `${dirty} طالب لديهم تغييرات غير محفوظة`
                : 'احفظ السلوك والملاحظات قبل تنزيل الملفات.')}
            </p>
            <button type="button" disabled={busy || !dirty} onClick={save}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ السلوك والملاحظات'}
            </button>
          </div>
        </>
      )}

      {noticeDraft && (
        <NoticeEditor
          draft={noticeDraft}
          onClose={() => setNoticeDraft(null)}
        />
      )}
    </section>
  );
}

/* الشاشة الرئيسية */


/* الشاشة الرئيسية */

/* قائمة الطلاب PDF: كل شعبة في صفحة مستقلة، والأسماء مرتبة أبجدياً */
async function exportRosterPdf(students, advisors, options) {
  const ordered = sortRoster(students);
  if (!ordered.length) throw new Error('لا يوجد طلاب في الاختيار الحالي.');

  const { jsPDF, logo } = await loadPdfAssets();

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذّر تجهيز PDF.');

  const font = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
  const accent = '#27664c';
  const pale = '#eaf4ee';
  const muted = '#6a8378';
  const left = 70;
  const right = 1170;
  const width = right - left;
  const tableTop = 335;
  const tableBottom = 1625;
  const headerHeight = 58;
  const available = tableBottom - tableTop - headerHeight;

  const advisorMap = new Map((advisors || []).map(row => [
    classKey(row.grade, row.section), row.advisor_name,
  ]));

  /* تجميع الطلاب حسب الصف والشعبة */
  const groups = [];

  for (const student of ordered) {
    const key = classKey(student.grade, student.section);
    const last = groups[groups.length - 1];

    if (last && last.key === key) last.students.push(student);
    else groups.push({ key, grade: student.grade, section: student.section, students: [student] });
  }

  /* ارتفاع السطر يصغر حتى تدخل الشعبة كاملة في صفحة واحدة،
     وإذا كانت كبيرة جداً تُكمل في صفحة ثانية */
  const pages = [];

  for (const group of groups) {
    const rowHeight = Math.min(56, Math.max(30, Math.floor(available / group.students.length)));
    const perPage = Math.floor(available / rowHeight);
    const parts = Math.ceil(group.students.length / perPage);

    for (let part = 0; part < parts; part += 1) {
      pages.push({
        group,
        rowHeight,
        part,
        parts,
        start: part * perPage,
        rows: group.students.slice(part * perPage, (part + 1) * perPage),
      });
    }
  }

  function text(value, x, y, size = 24, weight = 400, align = 'right', max = width, color = '#1c303d') {
    ctx.direction = 'rtl';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillText(String(value), x, y, max);
  }

  function shape(x, y, w, h, radius) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
    else ctx.rect(x, y, w, h);
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const columns = [
    { title: 'ت', width: 90 },
    { title: 'اسم الطالب', width: 0 },
    { title: 'الحالة', width: 190 },
    ...(options.notesColumn ? [{ title: 'ملاحظات', width: 310 }] : []),
  ];

  columns[1].width = width - columns.reduce((sum, column) => sum + column.width, 0);

  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index];
    const { group } = page;

    if (index) pdf.addPage();

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#d3e3da';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

    /* رأس الصفحة */
    ctx.fillStyle = pale;
    shape(left, 52, width, 150, 22);
    ctx.fill();

    ctx.fillStyle = accent;
    shape(right - 7, 76, 7, 102, 4);
    ctx.fill();

    const scale = Math.min(112 / logo.naturalWidth, 112 / logo.naturalHeight);
    const logoWidth = logo.naturalWidth * scale;
    const logoHeight = logo.naturalHeight * scale;

    ctx.drawImage(
      logo,
      right - 142 + (112 - logoWidth) / 2,
      71 + (112 - logoHeight) / 2,
      logoWidth,
      logoHeight
    );

    text('ثانوية حنان الأهلية للبنين', right - 165, 105, 36, 700, 'right', 640);
    text(options.title, right - 165, 157, 29, 500, 'right', 640, accent);
    text(`تاريخ الإصدار: ${today()}`, left + 30, 105, 20, 400, 'left', 330, muted);

    if (page.parts > 1) {
      text(
        `الجزء ${number.format(page.part + 1)} من ${number.format(page.parts)}`,
        left + 30, 155, 21, 700, 'left', 330, '#a0522d'
      );
    }

    /* معلومات الشعبة */
    const gap = 14;
    const info = [
      ['الصف', group.grade, 330],
      ['الشعبة', group.section, 160],
      ['عدد الطلاب', number.format(group.students.length), 190],
      ['المرشد', advisorMap.get(group.key) || 'لم يُحدد', width - 330 - 160 - 190 - gap * 3],
    ];

    let boxRight = right;

    for (const [label, value, boxWidth] of info) {
      ctx.fillStyle = '#f8fbf9';
      shape(boxRight - boxWidth, 222, boxWidth, 82, 16);
      ctx.fill();
      ctx.strokeStyle = '#d9e7df';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      text(label, boxRight - 18, 246, 17, 400, 'right', boxWidth - 36, muted);
      text(value, boxRight - 18, 280, 25, 700, 'right', boxWidth - 36);

      boxRight -= boxWidth + gap;
    }

    /* الجدول */
    const bottom = tableTop + headerHeight + page.rows.length * page.rowHeight;

    ctx.fillStyle = accent;
    shape(left, tableTop, width, headerHeight, [14, 14, 0, 0]);
    ctx.fill();

    let columnRight = right;

    for (const column of columns) {
      text(
        column.title, columnRight - column.width / 2, tableTop + headerHeight / 2,
        22, 700, 'center', column.width - 20, '#fff'
      );
      columnRight -= column.width;
    }

    const size = Math.max(18, Math.min(25, Math.round(page.rowHeight * 0.5)));

    page.rows.forEach((student, rowIndex) => {
      const y = tableTop + headerHeight + rowIndex * page.rowHeight;
      const middle = y + page.rowHeight / 2;

      ctx.fillStyle = rowIndex % 2 ? '#f5faf7' : '#fff';
      ctx.fillRect(left, y, width, page.rowHeight);

      const values = [
        number.format(page.start + rowIndex + 1),
        student.full_name,
        student.enrollment_status || '—',
        '',
      ];

      let cellRight = right;

      columns.forEach((column, columnIndex) => {
        if (columnIndex === 1) {
          text(values[1], cellRight - 18, middle, size, 500, 'right', column.width - 36);
        } else if (values[columnIndex]) {
          text(
            values[columnIndex], cellRight - column.width / 2, middle,
            size - 2, columnIndex === 0 ? 700 : 400, 'center', column.width - 20,
            columnIndex === 0 ? accent : '#4b6357'
          );
        }

        cellRight -= column.width;
      });

      ctx.strokeStyle = '#dfe9e3';
      ctx.lineWidth = 1;
      line(left, y + page.rowHeight, right, y + page.rowHeight);
    });

    ctx.strokeStyle = '#d3e2d9';
    ctx.lineWidth = 1;

    let divider = right;

    for (const column of columns.slice(0, -1)) {
      divider -= column.width;
      line(divider, tableTop + headerHeight, divider, bottom);
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    shape(left, tableTop, width, bottom - tableTop, [14, 14, 8, 8]);
    ctx.stroke();

    /* تذييل الصفحة */
    ctx.strokeStyle = '#d3e3da';
    ctx.lineWidth = 1.5;
    line(left, 1660, right, 1660);

    text(`${options.title} — ${group.grade} / ${group.section}`, right, 1690, 18, 400, 'right', 800, muted);
    text(
      `صفحة ${number.format(index + 1)} من ${number.format(pages.length)}`,
      left, 1690, 18, 400, 'left', 260, muted
    );

    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  pdf.save(options.fileName);

  return { pages: pages.length, sections: groups.length };
}

/* تبويب قوائم الطلاب */
function RosterLists({ students, advisors }) {
  const [grade, setGrade] = useState('');
  const [title, setTitle] = useState('قائمة أسماء الطلاب');
  const [notesColumn, setNotesColumn] = useState(true);
  const [exporting, setExporting] = useState('');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const ordered = sortRoster(students);
  const grades = [...new Set(ordered.map(student => student.grade))];

  const groups = [];

  for (const student of ordered) {
    if (grade && student.grade !== grade) continue;

    const key = classKey(student.grade, student.section);
    const last = groups[groups.length - 1];

    if (last && last.key === key) last.count += 1;
    else groups.push({ key, grade: student.grade, section: student.section, count: 1 });
  }

  const total = groups.reduce((sum, group) => sum + group.count, 0);

  const advisorMap = new Map((advisors || []).map(row => [
    classKey(row.grade, row.section), row.advisor_name,
  ]));

  async function download(target) {
    if (exporting) return;

    if (!title.trim()) {
      setMessage('اكتب عنوان القائمة.');
      setFailed(true);
      return;
    }

    setExporting(target ? target.key : 'all');
    setMessage('جارٍ تحميل آخر البيانات…');
    setFailed(false);

    try {
      const [roster, freshAdvisors] = await Promise.all([
        readList('/api/roster'),
        readList('/api/students/advisors').catch(() => advisors || []),
      ]);

      const chosen = roster.filter(student => target
        ? student.grade === target.grade && student.section === target.section
        : !grade || student.grade === grade
      );

      const label = target
        ? `${target.grade}-${target.section}`
        : grade || 'كل-الصفوف';

      const result = await exportRosterPdf(chosen, freshAdvisors, {
        title: title.trim(),
        notesColumn,
        fileName: `قائمة-الطلاب-${safeFileName(label)}-${today()}.pdf`,
      });

      setMessage(
        `تم تنزيل ${number.format(result.sections)} شعبة في ${number.format(result.pages)} صفحة.`
      );
    } catch (cause) {
      setMessage(cause.message);
      setFailed(true);
    } finally {
      setExporting('');
    }
  }

  return (
    <section className="cp-card">
      <span className="cp-badge">ملفات PDF</span>
      <h2>قوائم الطلاب</h2>
      <p className="cp-muted">
        كل شعبة في صفحة مستقلة، والأسماء مرتبة أبجدياً مع اسم المرشد وعدد الطلاب.
      </p>

      <div className="cp-filters">
        <label>
          عنوان القائمة
          <input
            value={title}
            maxLength={60}
            disabled={Boolean(exporting)}
            onChange={event => setTitle(event.target.value)}
          />
        </label>

        <label>
          الصف
          <select
            value={grade}
            disabled={Boolean(exporting)}
            onChange={event => setGrade(event.target.value)}
          >
            <option value="">كل الصفوف</option>
            {grades.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </div>

      <label className="cp-checkbox-label">
        <input
          type="checkbox"
          checked={notesColumn}
          disabled={Boolean(exporting)}
          onChange={event => setNotesColumn(event.target.checked)}
        />
        إضافة عمود فارغ للملاحظات
      </label>

      <div className="cp-download-panel cp-roster-panel">
        <div>
          <h3>{grade || 'كل الصفوف'}</h3>
          <p className="cp-muted">
            {number.format(groups.length)} شعبة · {number.format(total)} طالب
          </p>
        </div>

        <div className="cp-actions">
          <button
            type="button"
            disabled={Boolean(exporting) || !groups.length}
            onClick={() => download()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="m7 10 5 5 5-5" />
              <path d="M12 15V3" />
            </svg>
            {exporting === 'all' ? 'جارٍ تجهيز PDF…' : 'تنزيل كل الشعب PDF'}
          </button>
        </div>
      </div>

      {message && (
        <p className={failed ? 'cp-error' : 'cp-message'} role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}

      <div className="cp-roster-grid">
        {groups.map((group, index) => (
          <article className="cp-roster-card" key={group.key} style={{ '--i': index }}>
            <div className="cp-roster-top">
              <span className="cp-roster-section">{group.section}</span>
              <div>
                <strong>{group.grade}</strong>
                <small>الشعبة {group.section}</small>
              </div>
            </div>

            <dl>
              <div>
                <dt>الطلاب</dt>
                <dd>{number.format(group.count)}</dd>
              </div>
              <div>
                <dt>المرشد</dt>
                <dd>{advisorMap.get(group.key) || 'لم يُحدد'}</dd>
              </div>
            </dl>

            <button
              type="button"
              className="cp-quiet"
              disabled={Boolean(exporting)}
              onClick={() => download(group)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m7 10 5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
              {exporting === group.key ? 'جارٍ التجهيز…' : 'تنزيل هذه الشعبة'}
            </button>
          </article>
        ))}
      </div>

      {!groups.length && <p className="cp-muted">لا يوجد طلاب.</p>}
    </section>
  );
}

/* الكتب الرسمية: يُملأ قالب الوورد الأصلي نفسه، فيبقى الخط والتنسيق مطابقاً تماماً */
const letterTypes = [
  {
    id: 'taeed',
    title: 'تأييد استمرار بالدوام',
    template: '/templates/taeed.docx',
    subject: 'تأييد',
    to: '',
    year: true,
    recipients: ['دائرة الوقف السني', 'شركة نفط الشمال', 'مديرية تربية كركوك', 'معهد تقنيات الصيدلة / كركوك'],
    preview: shown => (
      <>
        <p className="cp-letter-greet">تحية طيبة:</p>
        <p>نؤيد لكم بأن الطالب({shown('NAME')}) احد طلاب ثانويتنا و</p>
        <p className="cp-letter-gap"> مستمر بالدوام في الصف({shown('GRADE')})</p>
        <p className="cp-letter-gap"> للعام الدراسي ({shown('YEAR')}) وبناءً على طلب ذويه زود بهذا التأييد مع التقدير</p>
      </>
    ),
  },
  {
    id: 'fahs',
    title: 'كتاب فحص طالب (الصحة)',
    template: '/templates/fahs.docx',
    subject: 'فحص الطالب',
    to: 'مركز الصحي التأخي',
    year: false,
    recipients: ['مركز الصحي التأخي', 'دائرة صحة كركوك', 'مستشفى كركوك العام'],
    preview: shown => (
      <>
        <p className="cp-letter-body">
          يرجى فحص و معالجة الطالب( {shown('NAME')} ) في الصف ( {shown('GRADE')} ) وتشخيص حالته الصحية.
        </p>
        <p className="cp-letter-close">مع الشكر و التقدير</p>
      </>
    ),
  },
  {
    id: 'qubool',
    title: 'ورقة قبول',
    template: '/templates/qubool.docx',
    subject: 'ورقة قبول',
    to: '',
    year: true,
    recipients: ['مديرية تربية كركوك', 'المديرية العامة لتربية محافظة كركوك'],
    preview: shown => (
      <>
        <p className="cp-letter-body cp-letter-tall">
          لا مانع لدينا من قبول الطالب ({shown('NAME')}) في الصف ({shown('GRADE')}) للسنة الدراسية ({shown('YEAR')}) نرجو منكم اجراء اللازم.
        </p>
        <p className="cp-letter-close">مع الشكر والتقدير</p>
      </>
    ),
  },
];

function arabicDigits(value) {
  return String(value).replace(/\d/g, digit => '٠١٢٣٤٥٦٧٨٩'[digit]);
}

function academicYear() {
  const [year, month] = today().split('-').map(Number);
  const start = month >= 9 ? year : year - 1;
  return arabicDigits(`${start}-${start + 1}`);
}

function todayLetterDate() {
  const [year, month, day] = today().split('-').map(Number);
  return `${day}/${month}/${year}`;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function createOfficialLetter(template, values) {
  const [{ default: JSZip }, response] = await Promise.all([
    import('jszip'),
    fetch(template, { cache: 'no-store' }),
  ]);

  if (!response.ok) {
    throw new Error(`تعذّر تحميل قالب الكتاب. ضع ملف ${template.split('/').pop()} داخل public/templates.`);
  }

  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const file = zip.file('word/document.xml');
  if (!file) throw new Error('ملف القالب غير صالح.');

  let xml = await file.async('string');

  for (const [key, value] of Object.entries(values)) {
    let text = escapeXml(value.trim());
    // شرطة العام الدراسي لا تنكسر بين سطرين
    if (key === 'YEAR') text = text.split('-').join('</w:t><w:noBreakHyphen/><w:t xml:space="preserve">');
    xml = xml.split(`[[${key}]]`).join(text);
  }

  if (/\[\[[A-Z]+\]\]/.test(xml)) {
    throw new Error('القالب يحتوي حقولاً لم تُملأ.');
  }

  zip.file('word/document.xml', xml);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function OfficialLetters({ students }) {
  const [type, setType] = useState(letterTypes[0].id);
  const [search, setSearch] = useState('');
  const [studentId, setStudentId] = useState('');
  const [values, setValues] = useState(() => ({
    TO: letterTypes[0].to,
    SUBJECT: letterTypes[0].subject,
    NAME: '',
    GRADE: '',
    YEAR: academicYear(),
    NUMBER: '',
    DATE: '',
  }));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const letter = letterTypes.find(item => item.id === type) || letterTypes[0];

  const matches = [...students]
    .filter(student => student.full_name.includes(search.trim()))
    .sort(compareNames)
    .slice(0, 200);

  function update(field, value) {
    setMessage('');
    setValues(previous => ({ ...previous, [field]: value }));
  }

  // عند تغيير نوع الكتاب: يتغير الموضوع، والجهة إذا لم يكتبها المستخدم بنفسه
  function changeType(id) {
    const next = letterTypes.find(item => item.id === id) || letterTypes[0];
    setType(next.id);
    setMessage('');
    setValues(previous => ({
      ...previous,
      SUBJECT: next.subject,
      TO: !previous.TO.trim() || previous.TO === letter.to ? next.to : previous.TO,
    }));
  }

  function pick(id) {
    setStudentId(id);
    const student = students.find(row => String(row.id) === id);
    if (!student) return;

    setMessage('');
    setValues(previous => ({
      ...previous,
      NAME: student.full_name.trim(),
      GRADE: student.grade.trim(),
    }));
  }

  async function download(event) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setMessage('');
    setFailed(false);

    try {
      if (!values.TO.trim()) throw new Error('اكتب الجهة المرسل إليها الكتاب.');
      if (!values.NAME.trim()) throw new Error('اختر الطالب أو اكتب اسمه.');
      if (!values.GRADE.trim()) throw new Error('اكتب صف الطالب.');
      if (letter.year && !values.YEAR.trim()) throw new Error('اكتب العام الدراسي.');

      const blob = await createOfficialLetter(letter.template, values);

      downloadBlob(blob, `${safeFileName(values.SUBJECT || 'كتاب')}-${safeFileName(values.NAME)}.docx`);
      setMessage('تم تنزيل الكتاب. افتحه في Word واطبعه كما هو.');
    } catch (cause) {
      setMessage(cause.message);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const shown = key => values[key].trim() || ' ';

  return (
    <section className="cp-card">
      <span className="cp-badge">ملفات Word</span>
      <h2>الكتب الرسمية</h2>
      <p className="cp-muted">
        يُملأ قالب الكتاب الأصلي نفسه، فيخرج الملف بنفس الخط والإطار والشعار دون أي تغيير.
      </p>

      <div className="cp-letter-layout">
        <form className="cp-letter-form" onSubmit={download}>
          <label>
            نوع الكتاب
            <select value={type} disabled={busy} onChange={event => changeType(event.target.value)}>
              {letterTypes.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>

          <div className="cp-letter-student">
            <label>
              البحث عن طالب
              <input
                type="search"
                value={search}
                disabled={busy}
                placeholder="اكتب جزءاً من الاسم"
                onChange={event => setSearch(event.target.value)}
              />
            </label>

            <label>
              الطالب
              <select value={studentId} disabled={busy} onChange={event => pick(event.target.value)}>
                <option value="">اختر الطالب ({number.format(matches.length)})</option>
                {matches.map(student => (
                  <option key={student.id} value={String(student.id)}>
                    {student.full_name} — {student.grade} / {student.section}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="cp-filters">
            <label>
              اسم الطالب في الكتاب
              <input value={values.NAME} maxLength={120} disabled={busy} onChange={event => update('NAME', event.target.value)} />
            </label>

            <label>
              الصف
              <input value={values.GRADE} maxLength={60} disabled={busy} onChange={event => update('GRADE', event.target.value)} />
            </label>
          </div>

          <label>
            الى (الجهة)
            <input
              list="cp-letter-recipients"
              value={values.TO}
              maxLength={120}
              disabled={busy}
              placeholder={`مثال: ${letter.recipients[0]}`}
              onChange={event => update('TO', event.target.value)}
            />
            <datalist id="cp-letter-recipients">
              {letter.recipients.map(value => <option key={value} value={value} />)}
            </datalist>
          </label>

          <div className="cp-filters">
            <label>
              الموضوع (م/)
              <input value={values.SUBJECT} maxLength={60} disabled={busy} onChange={event => update('SUBJECT', event.target.value)} />
            </label>

            {letter.year && (
              <label>
                العام الدراسي
                <input value={values.YEAR} maxLength={30} disabled={busy} onChange={event => update('YEAR', event.target.value)} />
              </label>
            )}
          </div>

          <div className="cp-filters">
            <label>
              العدد (اختياري)
              <input value={values.NUMBER} maxLength={30} disabled={busy} onChange={event => update('NUMBER', event.target.value)} />
            </label>

            <label>
              التاريخ (اختياري)
              <span className="cp-letter-date">
                <input value={values.DATE} maxLength={30} disabled={busy} onChange={event => update('DATE', event.target.value)} />
                <button type="button" className="cp-quiet" disabled={busy} onClick={() => update('DATE', todayLetterDate())}>
                  اليوم
                </button>
              </span>
            </label>
          </div>

          {message && (
            <p className={failed ? 'cp-error' : 'cp-message'} role={failed ? 'alert' : 'status'}>
              {message}
            </p>
          )}

          <button type="submit" className="cp-letter-download" disabled={busy}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="m7 10 5 5 5-5" />
              <path d="M12 15V3" />
            </svg>
            {busy ? 'جارٍ تجهيز الكتاب…' : 'تنزيل الكتاب (Word)'}
          </button>
        </form>

        <figure className="cp-letter-preview">
          <figcaption>معاينة سريعة — الملف المنزّل هو القالب الأصلي بنفس تنسيقه</figcaption>
          <div className="cp-letter-page" aria-hidden="true">
            <div className="cp-letter-head">
              <div className="cp-letter-org">
                <span>إدارة</span>
                <span>ثانوية الحنان</span>
                <span>الاهلية</span>
              </div>
              <img src="/hanan-logo-new.png" alt="" />
              <div className="cp-letter-meta">
                <span>العدد : {values.NUMBER}</span>
                <span>التاريخ: {values.DATE}</span>
              </div>
            </div>

            <p className="cp-letter-center">الى/ {shown('TO')}</p>
            <p className="cp-letter-center">م/{shown('SUBJECT')}</p>
            {letter.preview(shown)}

            <div className="cp-letter-sign">
              <small>المدير</small>
              <strong>جودت صالح طالب</strong>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}

/* عدّاد يصعد من القيمة السابقة إلى الجديدة */
function AnimatedNumber({ value }) {
  const [shown, setShown] = useState(0);
  const last = useRef(0);

  useEffect(() => {
    const from = last.current;
    last.current = value;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      return;
    }

    let frame;
    const start = performance.now();

    const tick = now => {
      const t = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return number.format(shown);
}

const tabIcons = {
  students: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  lists: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  letters: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h5" />
    </>
  ),
  reports: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 16v-4M12 16V8M17 16V6" />
    </>
  ),
  monthly: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 18v-3M12 18v-6M16 18v-4" />
    </>
  ),
  advisors: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="m16 11 2 2 4-4" />
    </>
  ),
  teachers: (
    <>
      <path d="M22 10 12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </>
  ),
};

const tabs = [
  ['students', 'إدارة الطلاب'],
  ['lists', 'قوائم الطلاب'],
  ['letters', 'الكتب الرسمية'],
  ['reports', 'الإنجاز والتقارير'],
  ['monthly', 'الدرجات والإحصائيات'],
  ['advisors', 'مرشدو الصفوف'],
  ['teachers', 'إدارة المعلمين'],
];

/* رموز خفيفة تتحرك في خلفية الشريط العلوي */
const heroGlyphs = [
  { t: 'π', x: 6, y: 22, s: 44 },
  { t: 'Σx', x: 27, y: 70, s: 30 },
  { t: 'H₂O', x: 46, y: 16, s: 24 },
  { t: '</>', x: 64, y: 72, s: 26 },
  { t: 'ض', x: 90, y: 30, s: 46, ar: true },
  { t: '01101', x: 38, y: 88, s: 16 },
  { t: '∫', x: 58, y: 38, s: 50 },
  { t: 'CO₂', x: 15, y: 82, s: 20 },
  { t: '{ }', x: 96, y: 84, s: 28 },
  { t: '√x', x: 79, y: 10, s: 26 },
].map((g, i) => ({
  ...g,
  d: 8 + ((i * 7) % 7),
  dl: -((i * 1.9) % 8),
  r: (i % 2 ? 1 : -1) * (4 + (i % 4)),
}));

export default function ComputerPage() {
  const [tab, setTab] = useState('students');

  const [opened, setOpened] = useState({
    students: true,
    lists: false,
    letters: false,
    reports: false,
    monthly: false,
    advisors: false,
  });

  const [students, setStudents] = useState(null);
  const [rosterError, setRosterError] = useState('');
  const [rosterRetry, setRosterRetry] = useState(0);

  const [advisors, setAdvisors] = useState(null);
  const [advisorError, setAdvisorError] = useState('');
  const [advisorRetry, setAdvisorRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setRosterError('');

    readList('/api/roster', controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setStudents(rows);
      })
      .catch(error => {
        if (!controller.signal.aborted) setRosterError(error.message);
      });

    return () => controller.abort();
  }, [rosterRetry]);

  useEffect(() => {
    const controller = new AbortController();
    setAdvisorError('');

    readList('/api/students/advisors', controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setAdvisors(rows);
      })
      .catch(error => {
        if (!controller.signal.aborted) setAdvisorError(error.message);
      });

    return () => controller.abort();
  }, [advisorRetry]);

  async function refreshStudents(deletedId) {
    if (Number.isSafeInteger(deletedId)) {
      setStudents(previous =>
        previous
          ? previous.filter(student => String(student.id) !== String(deletedId))
          : previous
      );
    }

    const rows = await readList('/api/roster');
    setStudents(rows);
    setRosterError('');
  }

  function open(value) {
    setOpened(previous => ({ ...previous, [value]: true }));
    setTab(value);
  }

  function advisorsSaved(rows) {
    setAdvisors(previous => mergeRows(
      previous || [],
      rows,
      row => classKey(row.grade, row.section)
    ));
  }

  const classCount = students
    ? new Set(students.map(student => classKey(student.grade, student.section))).size
    : 0;

  return (
    <section className="computer-page" dir="rtl" lang="ar">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
        precedence="computer-font"
      />

      <div className="cp-shell">
        <header className="cp-hero">
          <div className="cp-hero-sky" aria-hidden="true">
            {heroGlyphs.map((g, i) => (
              <span
                key={i}
                className={`cp-glyph${g.ar ? ' cp-glyph-ar' : ''}`}
                style={{
                  '--x': `${g.x}%`,
                  '--y': `${g.y}%`,
                  '--s': `${g.s}px`,
                  '--d': `${g.d}s`,
                  '--dl': `${g.dl}s`,
                  '--r': `${g.r}deg`,
                }}
              >
                {g.t}
              </span>
            ))}
          </div>

          <div className="cp-topbar">
            <div className="cp-brand">
              <span className="cp-logo">
                <img src="/hanan-logo-new.png" alt="" width={54} height={46} />
              </span>
              <strong>ثانوية حنان الأهلية للبنين</strong>
            </div>

            <form action="/computer/logout" method="post">
              <button className="cp-logout" type="submit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 21h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-4" />
                  <path d="m8 17-5-5 5-5" />
                  <path d="M3 12h12" />
                </svg>
                تسجيل الخروج
              </button>
            </form>
          </div>

          <div className="cp-hero-main">
            <div className="cp-intro">
              <span className="cp-badge cp-badge-dark">إدارة المنصة</span>
              <h1>قسم <span>الحاسبات</span></h1>
              <p>إدارة الطلاب والتقييمات والبطاقات والإحصائيات والبلاغات.</p>
            </div>

            <dl className="cp-stats">
              <div>
                <dt>الطلاب</dt>
                <dd>{students ? <AnimatedNumber value={students.length} /> : '—'}</dd>
              </div>
              <div>
                <dt>الصفوف والشعب</dt>
                <dd>{students ? <AnimatedNumber value={classCount} /> : '—'}</dd>
              </div>
              <div>
                <dt>المواد</dt>
                <dd><AnimatedNumber value={subjects.length} /></dd>
              </div>
            </dl>
          </div>
        </header>

        <nav className="cp-nav" aria-label="أقسام الحاسبات">
          {tabs.map(([value, label]) => (
            <button
              type="button"
              key={value}
              className="cp-tab"
              aria-pressed={tab === value}
              onClick={() => open(value)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {tabIcons[value]}
              </svg>
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {rosterError && (
          <div className="cp-notice" role="alert">
            <span>{rosterError}</span>
            <button type="button" className="cp-quiet" onClick={() => setRosterRetry(value => value + 1)}>
              إعادة تحميل الطلاب
            </button>
          </div>
        )}

        {!students && !rosterError && (
          <div className="cp-loading" role="status">
            <div className="cp-loading-head">
              <span className="cp-spinner" aria-hidden="true" />
              جارٍ تحميل الطلاب…
            </div>
            <div className="cp-skeleton" aria-hidden="true">
              <span /><span /><span /><span />
            </div>
          </div>
        )}

        {students && (
          <>
            <div className="cp-panel" hidden={tab !== 'teachers'}>
              {opened.teachers && <TeacherManager students={students} />}
            </div>

            <div className="cp-panel" hidden={tab !== 'students'}>
              <StudentManager students={students} refresh={refreshStudents} />
            </div>

            <div className="cp-panel" hidden={tab !== 'lists'}>
              {opened.lists && <RosterLists students={students} advisors={advisors} />}
            </div>

            <div className="cp-panel" hidden={tab !== 'letters'}>
              {opened.letters && <OfficialLetters students={students} />}
            </div>

            <div className="cp-panel" hidden={tab !== 'reports'}>
              {opened.reports && <MonthlyRatingReports students={students} />}
            </div>

            <div className="cp-panel" hidden={tab !== 'monthly'}>
              {opened.monthly && (
                <MonthlyCards
                  students={students}
                  advisors={advisors}
                  onAdvisorsLoaded={rows => {
                    setAdvisors(rows);
                    setAdvisorError('');
                  }}
                />
              )}
            </div>

            <div className="cp-panel" hidden={tab !== 'advisors'}>
              {advisorError && (
                <div className="cp-notice" role="alert">
                  <span>{advisorError}</span>
                  <button type="button" className="cp-quiet" onClick={() => setAdvisorRetry(value => value + 1)}>
                    إعادة تحميل المرشدين
                  </button>
                </div>
              )}

              {advisors === null && !advisorError && <p role="status">جارٍ تحميل أسماء المرشدين…</p>}

              {opened.advisors && advisors !== null && (
                <AdvisorManager students={students} advisors={advisors} onSaved={advisorsSaved} />
              )}
            </div>
          </>
        )}
      </div>

      <style jsx global>{`
        .computer-page {
          --cp-ink: #192e27;
          --cp-green: #225f49;
          --cp-green-2: #163f31;
          --cp-gold: #e2bd66;
          --cp-border: #dce6e1;
          --cp-ease: cubic-bezier(.16, 1, .3, 1);
          width: 100%;
          max-width: none;
          min-height: 100vh;
          margin: 0;
          background:
            radial-gradient(1100px 480px at 100% 0, #e2eee8, transparent 62%),
            radial-gradient(900px 420px at 0 100%, #e9f0ea, transparent 60%),
            #f3f6f4;
          color: var(--cp-ink);
          font: 16px/1.7 'IBM Plex Sans Arabic', Tahoma, sans-serif;
        }

        .computer-page,
        .computer-page * { box-sizing: border-box; }
        .computer-page [hidden] { display: none !important; }

        .computer-page .cp-shell {
          width: min(100%, 1440px);
          margin-inline: auto;
          padding: 14px clamp(10px, 3vw, 32px) 48px;
        }

        /* ───────── الشريط العلوي ───────── */
        .computer-page .cp-hero {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          margin-bottom: 16px;
          padding: 16px clamp(16px, 3vw, 32px) clamp(22px, 3vw, 32px);
          border-radius: 24px;
          color: #f4f8f2;
          background:
            radial-gradient(ellipse at 12% 0%, #2d6c50, transparent 55%),
            radial-gradient(ellipse at 100% 100%, #4b5a3255, transparent 50%),
            linear-gradient(135deg, #0d271d, #143a2b 55%, #0b2118);
          box-shadow: 0 22px 50px -26px #0b2118aa;
          animation: cp-drop .7s var(--cp-ease) both;
        }

        .computer-page .cp-hero::before {
          content: '';
          position: absolute;
          inset: -40px;
          z-index: -2;
          background-image:
            linear-gradient(#8fe3b00c 1px, transparent 1px),
            linear-gradient(90deg, #8fe3b00c 1px, transparent 1px);
          background-size: 40px 40px;
          -webkit-mask-image: radial-gradient(ellipse at 70% 40%, #000 10%, transparent 70%);
          mask-image: radial-gradient(ellipse at 70% 40%, #000 10%, transparent 70%);
          animation: cp-grid 26s linear infinite;
        }

        .computer-page .cp-hero::after {
          content: '';
          position: absolute;
          inset-inline: 0;
          bottom: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--cp-gold), transparent);
          background-size: 35% 100%;
          background-repeat: no-repeat;
          opacity: .7;
          animation: cp-scan 6s ease-in-out infinite;
        }

        .computer-page .cp-hero-sky {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          user-select: none;
          color: #8fe3b0;
        }

        .computer-page .cp-glyph {
          position: absolute;
          left: var(--x);
          top: var(--y);
          font: italic 600 var(--s) / 1 'Cambria Math', 'Times New Roman', serif;
          direction: ltr;
          white-space: nowrap;
          opacity: .12;
          animation: cp-float var(--d) ease-in-out var(--dl) infinite alternate;
        }

        .computer-page .cp-glyph-ar {
          font-family: 'Traditional Arabic', 'Amiri', serif;
          font-style: normal;
          font-weight: 700;
          opacity: .1;
        }

        .computer-page .cp-topbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 14px;
          border-bottom: 1px solid #ffffff1a;
        }

        .computer-page .cp-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: clamp(14px, 1.8vw, 17px);
        }

        .computer-page .cp-logo {
          display: grid;
          place-items: center;
          width: 52px;
          height: 52px;
          flex-shrink: 0;
          border-radius: 16px;
          background: #ffffff10;
          border: 1px solid #ffffff22;
        }

        .computer-page .cp-logo img {
          width: 40px;
          height: 34px;
          object-fit: contain;
        }

        .computer-page .cp-hero .cp-logout {
          min-height: 40px;
          border: 1px solid #ffffff30;
          background: #ffffff0f;
          color: #f4f8f2;
          box-shadow: none;
        }

        .computer-page .cp-hero .cp-logout svg { width: 18px; height: 18px; }

        .computer-page .cp-hero-main {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: 22px;
          margin-top: clamp(16px, 3vw, 28px);
        }

        .computer-page .cp-intro > * { animation: cp-up .7s var(--cp-ease) both; }
        .computer-page .cp-intro > :nth-child(2) { animation-delay: .08s; }
        .computer-page .cp-intro > :nth-child(3) { animation-delay: .16s; }

        .computer-page .cp-intro h1 {
          margin: 8px 0 2px;
          color: #fff;
          font-size: clamp(32px, 4.4vw, 50px);
          font-weight: 700;
          line-height: 1.3;
        }

        .computer-page .cp-intro h1 span {
          background: linear-gradient(100deg, #f2cc78 30%, #fff3cf 50%, #f2cc78 70%);
          background-size: 250% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: cp-shine 6s linear infinite;
        }

        .computer-page .cp-intro p {
          margin: 0;
          color: #c3d6ca;
        }

        .computer-page .cp-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(108px, 1fr));
          gap: 10px;
          margin: 0;
        }

        .computer-page .cp-stats div {
          padding: 12px 16px;
          border: 1px solid #ffffff1c;
          border-radius: 16px;
          background: #ffffff0d;
          -webkit-backdrop-filter: blur(6px);
          backdrop-filter: blur(6px);
          animation: cp-up .7s .2s var(--cp-ease) both;
        }

        .computer-page .cp-stats div:nth-child(2) { animation-delay: .28s; }
        .computer-page .cp-stats div:nth-child(3) { animation-delay: .36s; }

        .computer-page .cp-stats dt {
          color: #b9cdc1;
          font-size: 12.5px;
        }

        .computer-page .cp-stats dd {
          margin: 0;
          color: #fff;
          font-size: clamp(22px, 2.6vw, 30px);
          font-weight: 700;
          line-height: 1.4;
          font-variant-numeric: tabular-nums;
        }

        /* ───────── التبويبات ───────── */
        .computer-page .cp-nav {
          position: sticky;
          top: 8px;
          z-index: 20;
          display: flex;
          gap: 6px;
          margin-bottom: 18px;
          padding: 6px;
          overflow-x: auto;
          border: 1px solid var(--cp-border);
          border-radius: 18px;
          background: #ffffffe0;
          -webkit-backdrop-filter: blur(12px);
          backdrop-filter: blur(12px);
          box-shadow: 0 12px 30px -20px #192e2780;
          scrollbar-width: none;
          animation: cp-up .6s .1s var(--cp-ease) both;
        }

        .computer-page .cp-nav::-webkit-scrollbar { display: none; }

        .computer-page .cp-nav .cp-tab {
          flex: 1 0 auto;
          min-height: 46px;
          padding: 9px 16px;
          border: 0;
          border-radius: 13px;
          background: transparent;
          color: #4c6659;
          white-space: nowrap;
          box-shadow: none;
        }

        .computer-page .cp-tab svg {
          width: 19px;
          height: 19px;
          flex-shrink: 0;
          transition: transform .35s var(--cp-ease);
        }

        .computer-page .cp-nav .cp-tab[aria-pressed='true'] {
          background: linear-gradient(135deg, #2a7559, #163f31);
          color: #fff;
          box-shadow: 0 8px 18px -8px #163f31cc, inset 0 1px 0 #ffffff26;
        }

        .computer-page .cp-tab[aria-pressed='true'] svg { transform: scale(1.1) rotate(-6deg); }

        .computer-page .cp-panel:not([hidden]) { animation: cp-up .45s var(--cp-ease) both; }

        /* ───────── البطاقات والعناوين ───────── */
        .computer-page h1 { margin: 7px 0; line-height: 1.35; }
        .computer-page h2 { margin: 0; font-size: clamp(21px, 2.4vw, 27px); line-height: 1.5; }
        .computer-page h3 { margin: 0; font-size: 18px; }
        .computer-page .cp-muted { margin: 4px 0 0; color: #607369; font-size: 14.5px; }

        .computer-page .cp-card {
          position: relative;
          min-width: 0;
          padding: clamp(16px, 2.5vw, 26px);
          border: 1px solid var(--cp-border);
          border-radius: 20px;
          background: #fff;
          box-shadow: 0 1px 2px #192e270a, 0 14px 34px -22px #192e2740;
        }

        .computer-page .cp-card::before {
          content: '';
          position: absolute;
          inset-inline: 28px;
          top: -1px;
          height: 3px;
          border-radius: 0 0 4px 4px;
          background: linear-gradient(90deg, transparent, var(--cp-green), var(--cp-gold), var(--cp-green), transparent);
          opacity: .8;
        }

        .computer-page .cp-badge {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 3px 11px;
          border: 1px solid #d3e2d9;
          border-radius: 999px;
          background: color-mix(in srgb, var(--cp-green) 6%, #fff);
          color: var(--cp-green);
          font-size: 12px;
          font-weight: 600;
        }

        .computer-page .cp-badge::before {
          content: '';
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
          animation: cp-ping 2.2s ease-out infinite;
        }

        .computer-page .cp-badge-dark {
          border-color: #ffffff26;
          background: #ffffff12;
          color: var(--cp-gold);
        }

        .computer-page .cp-header,
        .computer-page .cp-toolbar,
        .computer-page .cp-actions,
        .computer-page .cp-save,
        .computer-page .cp-row-actions,
        .computer-page .cp-dialog-header,
        .computer-page .cp-dialog-footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .computer-page .cp-header,
        .computer-page .cp-toolbar,
        .computer-page .cp-save,
        .computer-page .cp-dialog-header,
        .computer-page .cp-dialog-footer {
          justify-content: space-between;
        }

        .computer-page .cp-row-actions { flex-wrap: nowrap; gap: 8px; }
        .computer-page .cp-row-actions button { min-height: 36px; padding: 6px 12px; white-space: nowrap; }

        .computer-page .cp-back {
          padding: 8px 12px;
          border: 1px solid var(--cp-border);
          border-radius: 10px;
          background: #fff;
          color: var(--cp-green);
          text-decoration: none;
          font-size: 14px;
        }

        /* ───────── الأزرار ───────── */
        .computer-page button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 42px;
          padding: 9px 16px;
          border: 1px solid transparent;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--cp-green), var(--cp-green-2));
          color: #fff;
          cursor: pointer;
          font: inherit;
          font-size: 14px;
          font-weight: 600;
          box-shadow: 0 6px 14px -9px var(--cp-green), inset 0 1px 0 #ffffff26;
          transition: transform .2s var(--cp-ease), box-shadow .2s, background-color .2s,
            border-color .2s, color .2s, filter .2s;
        }

        .computer-page button.cp-quiet {
          border-color: var(--cp-border);
          background: #fff;
          color: var(--cp-green);
          box-shadow: 0 1px 2px #192e270d;
        }

        .computer-page button.cp-danger {
          border-color: #efc7c3;
          background: #fff3f2;
          color: #a43129;
          box-shadow: none;
        }

        .computer-page button.cp-statistics-button { background: linear-gradient(135deg, #34587d, #1d3349); box-shadow: 0 6px 14px -9px #1d3349; }
        .computer-page button.cp-notice-button { background: linear-gradient(135deg, #b46a3d, #8a4720); box-shadow: 0 6px 14px -9px #8a4720; }

        .computer-page button:not(:disabled):active { transform: scale(.97); }

        .computer-page button:disabled {
          opacity: .5;
          cursor: not-allowed;
          filter: grayscale(.2);
        }

        @media (hover: hover) {
          .computer-page button:not(:disabled):hover {
            transform: translateY(-1px);
            filter: brightness(1.07);
            box-shadow: 0 10px 20px -10px var(--cp-green), inset 0 1px 0 #ffffff26;
          }

          .computer-page button.cp-quiet:not(:disabled):hover {
            filter: none;
            border-color: color-mix(in srgb, var(--cp-green) 35%, #fff);
            background: color-mix(in srgb, var(--cp-green) 7%, #fff);
          }

          .computer-page button.cp-danger:not(:disabled):hover {
            filter: none;
            border-color: #e5aaa4;
            background: #ffe7e4;
            box-shadow: 0 8px 16px -10px #a43129;
          }

          .computer-page .cp-nav .cp-tab:not([aria-pressed='true']):hover {
            transform: none;
            filter: none;
            background: #eef5f1;
            color: var(--cp-green);
            box-shadow: none;
          }

          .computer-page .cp-nav .cp-tab:not([aria-pressed='true']):hover svg { transform: translateY(-2px); }

          .computer-page .cp-hero .cp-logout:not(:disabled):hover {
            border-color: var(--cp-gold);
            background: #ffffff1c;
            color: var(--cp-gold);
            box-shadow: none;
          }

          .computer-page tbody tr:hover { background: color-mix(in srgb, var(--cp-green) 5%, #fff); }
        }

        /* ───────── الحقول ───────── */
        .computer-page label {
          display: grid;
          gap: 6px;
          min-width: 0;
          color: #2f4a3f;
          font-size: 14px;
          font-weight: 600;
        }

        .computer-page input,
        .computer-page select,
        .computer-page textarea {
          width: 100%;
          min-width: 0;
          min-height: 44px;
          padding: 9px 12px;
          border: 1px solid #cad9d1;
          border-radius: 11px;
          background: #fbfdfc;
          color: var(--cp-ink);
          font: inherit;
          font-size: 15px;
          transition: border-color .2s, box-shadow .2s, background-color .2s;
        }

        .computer-page select {
          -webkit-appearance: none;
          appearance: none;
          padding-inline-end: 36px;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23607369' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: left 12px center;
          background-size: 15px;
        }

        .computer-page input:hover,
        .computer-page select:hover,
        .computer-page textarea:hover { border-color: #b3c9bd; }

        .computer-page input:focus,
        .computer-page select:focus,
        .computer-page textarea:focus {
          outline: none;
          border-color: var(--cp-green);
          background-color: #fff;
          box-shadow: 0 0 0 4px color-mix(in srgb, var(--cp-green) 15%, transparent);
        }

        .computer-page input:disabled,
        .computer-page select:disabled,
        .computer-page textarea:disabled { opacity: .6; cursor: not-allowed; }

        .computer-page textarea { min-height: 95px; resize: vertical; }
        .computer-page .cp-monthly-table textarea { min-width: 190px; }

        .computer-page input[type='checkbox'] {
          width: 19px;
          height: 19px;
          min-height: 0;
          padding: 0;
          box-shadow: none;
          accent-color: var(--cp-green);
          cursor: pointer;
          flex-shrink: 0;
        }

        .computer-page .cp-filters {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 14px;
          margin-block: 18px;
        }

        .computer-page .cp-inline {
          display: flex;
          flex-wrap: wrap;
          align-items: end;
          gap: 12px;
          margin-block: 18px;
        }

        .computer-page .cp-editor {
          margin-top: 18px;
          padding: 18px;
          border: 1px dashed #e0c48e;
          border-radius: 16px;
          background: linear-gradient(160deg, #fffdf8, #fff6e6);
          animation: cp-up .4s var(--cp-ease) both;
        }

        /* ───────── الجداول ───────── */
        .computer-page .cp-table {
          max-height: 63vh;
          overflow: auto;
          margin-top: 16px;
          border: 1px solid var(--cp-border);
          border-radius: 14px;
          background: #fff;
          scrollbar-width: thin;
        }

        .computer-page table {
          width: 100%;
          min-width: 560px;
          border-collapse: separate;
          border-spacing: 0;
        }

        .computer-page th,
        .computer-page td {
          padding: 11px 14px;
          border-bottom: 1px solid #e8efeb;
          text-align: start;
          vertical-align: middle;
        }

        .computer-page thead {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #edf4ef;
          color: #355547;
        }

        .computer-page thead th {
          font-size: 13px;
          font-weight: 700;
          white-space: nowrap;
          border-bottom-color: #d6e4dc;
        }

        .computer-page tbody th { font-weight: 500; }
        .computer-page tbody tr { transition: background-color .15s; }
        .computer-page tbody tr:nth-child(even) { background: #fafcfb; }
        .computer-page tbody tr:last-child > * { border-bottom: 0; }

        .computer-page tbody tr.cp-pending { background: #fff7eb; }
        .computer-page tbody tr.cp-pending > :first-child { box-shadow: inset -3px 0 0 #e0a84a; }

        .computer-page .cp-table small {
          display: block;
          margin-top: 4px;
          color: #718178;
          font-size: 12px;
        }

        .computer-page .cp-advisors-table td:last-child { width: 43%; min-width: 240px; }

        /* ───────── شريط الحفظ والرسائل ───────── */
        .computer-page .cp-save {
          position: sticky;
          bottom: 12px;
          z-index: 5;
          margin-top: 16px;
          padding: 12px 16px;
          border: 1px solid var(--cp-border);
          border-radius: 16px;
          background: #ffffffeb;
          -webkit-backdrop-filter: blur(10px);
          backdrop-filter: blur(10px);
          box-shadow: 0 14px 32px -16px #192e2750;
        }

        .computer-page .cp-save p { margin: 0; font-size: 14px; }

        .computer-page .cp-notice {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
          padding: 14px 16px;
          border: 1px solid #ebd6b8;
          border-radius: 14px;
          background: #fff8ed;
          color: #865224;
          animation: cp-up .4s var(--cp-ease) both;
        }

        .computer-page .cp-error {
          padding: 10px 14px;
          border: 1px solid #f3d3c1;
          border-radius: 12px;
          background: #fff5ef;
          color: #9a481d;
          animation: cp-shake .45s ease;
        }

        .computer-page .cp-message {
          padding: 10px 14px;
          border: 1px solid color-mix(in srgb, var(--cp-green) 20%, #fff);
          border-radius: 12px;
          background: color-mix(in srgb, var(--cp-green) 7%, #fff);
          color: var(--cp-green);
          animation: cp-up .35s var(--cp-ease) both;
        }

        .computer-page .cp-card > p[role='status']:not([class]),
        .computer-page .cp-panel > p[role='status']:not([class]) {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #4c6659;
          font-weight: 600;
        }

        .computer-page .cp-card > p[role='status']:not([class])::before,
        .computer-page .cp-panel > p[role='status']:not([class])::before {
          content: '';
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 2.5px solid #d7e6de;
          border-top-color: var(--cp-green);
          animation: cp-spin .8s linear infinite;
        }

        /* ───────── الأرقام ───────── */
        .computer-page .cp-metrics {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 12px;
          margin-block: 18px;
        }

        .computer-page .cp-metrics div {
          position: relative;
          overflow: hidden;
          display: grid;
          gap: 2px;
          padding: 16px 18px;
          border: 1px solid var(--cp-border);
          border-radius: 16px;
          background: linear-gradient(160deg, #fff, color-mix(in srgb, var(--cp-green) 6%, #fff));
          animation: cp-up .5s var(--cp-ease) both;
        }

        .computer-page .cp-metrics div:nth-child(2) { animation-delay: .07s; }
        .computer-page .cp-metrics div:nth-child(3) { animation-delay: .14s; }

        .computer-page .cp-metrics div::after {
          content: '';
          position: absolute;
          top: -40px;
          inset-inline-end: -30px;
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: radial-gradient(circle, color-mix(in srgb, var(--cp-green) 18%, transparent), transparent 70%);
        }

        .computer-page .cp-metrics span { color: #687c70; font-size: 13px; }

        .computer-page .cp-metrics strong {
          color: var(--cp-green-2);
          font-size: 24px;
          font-variant-numeric: tabular-nums;
        }

        /* ───────── المجموعات القابلة للفتح ───────── */
        .computer-page .cp-group {
          margin-top: 12px;
          overflow: hidden;
          border: 1px solid var(--cp-border);
          border-radius: 14px;
          background: #fff;
          transition: box-shadow .25s;
        }

        .computer-page .cp-group[open] { box-shadow: 0 12px 26px -20px #192e2780; }

        .computer-page .cp-group summary {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px 16px;
          cursor: pointer;
          font-weight: 600;
          list-style: none;
          transition: background-color .2s;
        }

        .computer-page .cp-group summary::-webkit-details-marker { display: none; }

        .computer-page .cp-group summary::before {
          content: '';
          width: 8px;
          height: 8px;
          flex-shrink: 0;
          border-left: 2px solid var(--cp-green);
          border-bottom: 2px solid var(--cp-green);
          transform: rotate(45deg);
          transition: transform .25s var(--cp-ease);
        }

        .computer-page .cp-group[open] summary {
          border-bottom: 1px solid var(--cp-border);
          background: color-mix(in srgb, var(--cp-green) 5%, #fff);
        }

        .computer-page .cp-group[open] summary::before { transform: rotate(-45deg); }
        .computer-page .cp-group[open] .cp-table { animation: cp-up .35s var(--cp-ease) both; }
        .computer-page .cp-group .cp-table { margin: 0; border: 0; border-radius: 0; }

        /* ───────── قسم الدرجات (اللون الأزرق) ───────── */
        .computer-page .cp-monthly {
          --cp-green: #286b94;
          --cp-green-2: #1c4e6d;
          --cp-border: #dce7ef;
        }

        .computer-page .cp-monthly thead { background: #ebf4fa; color: #315b74; }
        .computer-page .cp-monthly-table table { min-width: 2100px; }
        .computer-page .cp-monthly-table tbody th { min-width: 190px; }
        .computer-page .cp-advisor-name { min-width: 140px; color: #286b94; font-weight: 600; }
        .computer-page .cp-score { text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }

        .computer-page .cp-download-panel {
          position: relative;
          overflow: hidden;
          display: grid;
          gap: 15px;
          margin-block: 18px;
          padding: 20px;
          border: 1px solid #cddfeb;
          border-radius: 18px;
          background:
            radial-gradient(circle at 0 0, #d9eaf6, transparent 45%),
            linear-gradient(120deg, #f1f7fc, #fff 70%);
        }

        .computer-page .cp-statistics-help { margin: 0; color: #577184; font-size: 13px; }

        /* ───────── نافذة البلاغ ───────── */
        .computer-page .cp-notice-dialog {
          --cp-green: #286b94;
          --cp-green-2: #1c4e6d;
          --cp-border: #dce7ef;
          width: min(1180px, calc(100vw - 28px));
          max-width: none;
          max-height: calc(100dvh - 32px);
          padding: 0;
          border: 1px solid #cbdce7;
          border-radius: 22px;
          background: #fff;
          color: #203a4d;
          font: 15px/1.7 'IBM Plex Sans Arabic', Tahoma, sans-serif;
          box-shadow: 0 30px 100px #0e233b4d;
        }

        .computer-page .cp-notice-dialog[open] { animation: cp-dialog .4s var(--cp-ease) both; }

        .computer-page .cp-notice-dialog::backdrop {
          background: #14283e8c;
          -webkit-backdrop-filter: blur(4px);
          backdrop-filter: blur(4px);
        }

        .computer-page .cp-dialog-header {
          padding: 20px;
          border-bottom: 1px solid #dce7ef;
          background: linear-gradient(120deg, #eef5fb, #f8fbfd);
        }

        .computer-page .cp-dialog-body { padding: 20px; }

        .computer-page .cp-dialog-footer {
          position: sticky;
          bottom: 0;
          z-index: 3;
          padding: 15px 20px;
          border-top: 1px solid #dce7ef;
          background: #ffffffef;
          -webkit-backdrop-filter: blur(8px);
          backdrop-filter: blur(8px);
          box-shadow: 0 -5px 20px #203a4d0a;
        }

        .computer-page .cp-notice-options {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
          margin-block: 16px;
        }

        .computer-page label.cp-checkbox-label {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
        }

        .computer-page .cp-notice-selection {
          padding: 16px;
          border: 1px solid #dce7ef;
          border-radius: 14px;
          background: #fbfdff;
        }

        .computer-page .cp-notice-table { max-height: 400px; background: #fff; }
        .computer-page .cp-notice-table table { min-width: 800px; }

        .computer-page tbody tr.cp-excluded-row { background: #f2f3f5; color: #87919a; }
        .computer-page .cp-excluded-row td,
        .computer-page .cp-excluded-row th { opacity: .7; }
        .computer-page .cp-excluded-row td:last-child { opacity: 1; }

        .computer-page .cp-missing-count { color: #a54028; font-weight: 700; }

        .computer-page .cp-notice-preview {
          margin-top: 20px;
          padding: 16px;
          border: 1px solid #dce7ef;
          border-radius: 14px;
          background: #edf2f7;
          animation: cp-up .45s var(--cp-ease) both;
        }

        .computer-page .cp-notice-preview img {
          display: block;
          width: min(100%, 760px);
          height: auto;
          margin: 15px auto 0;
          border-radius: 6px;
          background: #fff;
          box-shadow: 0 8px 26px #203a4d22;
        }

        /* ───────── قوائم الطلاب ───────── */
        .computer-page .cp-roster-panel {
          grid-template-columns: 1fr auto;
          align-items: center;
          border-color: #cfe2d7;
          background:
            radial-gradient(circle at 0 0, #d8ebe0, transparent 45%),
            linear-gradient(120deg, #eff7f2, #fff 70%);
        }

        .computer-page .cp-roster-panel h3 { color: #163f31; }

        .computer-page button svg {
          width: 18px;
          height: 18px;
          flex-shrink: 0;
        }

        .computer-page .cp-roster-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
          gap: 12px;
          margin-top: 16px;
        }

        .computer-page .cp-roster-card {
          position: relative;
          overflow: hidden;
          display: grid;
          gap: 12px;
          padding: 16px;
          border: 1px solid var(--cp-border);
          border-radius: 16px;
          background: linear-gradient(160deg, #fff, #f3f8f5);
          animation: cp-up .5s var(--cp-ease) both;
          animation-delay: calc(min(var(--i), 12) * 40ms);
          transition: transform .25s var(--cp-ease), box-shadow .25s, border-color .25s;
        }

        .computer-page .cp-roster-card::after {
          content: '';
          position: absolute;
          top: -46px;
          inset-inline-start: -40px;
          width: 120px;
          height: 120px;
          border-radius: 50%;
          background: radial-gradient(circle, #2a755922, transparent 70%);
          pointer-events: none;
        }

        .computer-page .cp-roster-top {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .computer-page .cp-roster-section {
          display: grid;
          place-items: center;
          width: 48px;
          height: 48px;
          flex-shrink: 0;
          border-radius: 14px;
          background: linear-gradient(135deg, #2a7559, #163f31);
          color: #fff;
          font-size: 20px;
          font-weight: 700;
          box-shadow: 0 8px 16px -8px #163f31;
        }

        .computer-page .cp-roster-top strong { display: block; font-size: 16px; line-height: 1.4; }
        .computer-page .cp-roster-top small { color: #687c70; font-size: 13px; }

        .computer-page .cp-roster-card dl {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          gap: 8px;
          margin: 0;
        }

        .computer-page .cp-roster-card dl div {
          min-width: 0;
          padding: 7px 11px;
          border: 1px solid #e3ece7;
          border-radius: 11px;
          background: #fff;
        }

        .computer-page .cp-roster-card dt { color: #687c70; font-size: 12px; }

        .computer-page .cp-roster-card dd {
          margin: 0;
          overflow: hidden;
          font-weight: 600;
          white-space: nowrap;
          text-overflow: ellipsis;
        }

        .computer-page .cp-roster-card button { width: 100%; }

        @media (hover: hover) {
          .computer-page .cp-roster-card:hover {
            transform: translateY(-3px);
            border-color: #b9d3c5;
            box-shadow: 0 16px 30px -20px #163f3199;
          }
        }

        @media (max-width: 650px) {
          .computer-page .cp-roster-panel { grid-template-columns: 1fr; }
          .computer-page .cp-roster-panel .cp-actions button { width: 100%; }
        }

        /* ───────── الكتب الرسمية ───────── */
        .computer-page .cp-letter-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(280px, 460px);
          align-items: start;
          gap: clamp(16px, 3vw, 32px);
          margin-top: 18px;
        }

        .computer-page .cp-letter-form {
          display: grid;
          gap: 14px;
          min-width: 0;
        }

        .computer-page .cp-letter-form .cp-filters { margin: 0; }

        .computer-page .cp-letter-student {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 14px;
          padding: 14px;
          border: 1px dashed #c9dcd1;
          border-radius: 14px;
          background: #f6faf8;
        }

        .computer-page .cp-letter-date {
          display: flex;
          gap: 8px;
        }

        .computer-page .cp-letter-date button { flex-shrink: 0; min-height: 44px; }

        .computer-page button.cp-letter-download {
          min-height: 52px;
          font-size: 16px;
        }

        .computer-page .cp-letter-preview {
          position: sticky;
          top: 84px;
          margin: 0;
          animation: cp-up .5s .1s var(--cp-ease) both;
        }

        .computer-page .cp-letter-preview figcaption {
          margin-bottom: 8px;
          color: #687c70;
          font-size: 12.5px;
          text-align: center;
        }

        .computer-page .cp-letter-page {
          container-type: inline-size;
          aspect-ratio: 210 / 297;
          padding: 5.5cqw 5cqw;
          border: .6cqw solid #4f81bd;
          border-radius: 4px;
          background: #fff;
          color: #000;
          font-family: Arial, Tahoma, sans-serif;
          font-weight: 700;
          box-shadow: 0 20px 40px -24px #192e2780, 0 0 0 1px #e2e9e5;
          overflow: hidden;
        }

        .computer-page .cp-letter-page p { margin: 0; font-size: 4cqw; line-height: 1.15; }

        .computer-page .cp-letter-head {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          margin-bottom: 9cqw;
          padding: 2cqw 4cqw;
          border: .4cqw solid #385d8a;
          border-radius: 1.2cqw;
          background: #bdd7ee;
          box-shadow: 0 .8cqw 1cqw #0003;
          font-size: 2.7cqw;
        }

        .computer-page .cp-letter-org,
        .computer-page .cp-letter-meta {
          display: grid;
          gap: 2.4cqw;
        }

        .computer-page .cp-letter-meta { justify-items: end; padding-inline-end: 8cqw; }
        .computer-page .cp-letter-head img { width: 14cqw; height: 14cqw; object-fit: contain; }
        .computer-page .cp-letter-center { text-align: center; }
        .computer-page .cp-letter-greet { margin-top: 6cqw !important; }
        .computer-page .cp-letter-gap { margin-top: 1.6cqw !important; }
        .computer-page .cp-letter-body { margin-top: 6cqw !important; text-align: justify; }
        .computer-page .cp-letter-page p.cp-letter-tall { line-height: 1.7; }
        .computer-page .cp-letter-close { margin-top: 9cqw !important; text-align: left; }

        .computer-page .cp-letter-sign {
          display: grid;
          justify-items: center;
          width: max-content;
          margin-top: 58cqw;
          margin-inline-start: auto;
          margin-inline-end: 6cqw;
        }

        .computer-page .cp-letter-sign small { font-size: 3cqw; font-weight: 400; }
        .computer-page .cp-letter-sign strong { font-size: 3.9cqw; }

        @media (max-width: 900px) {
          .computer-page .cp-letter-layout { grid-template-columns: 1fr; }
          .computer-page .cp-letter-preview { position: static; width: min(100%, 420px); margin-inline: auto; }
        }

        /* ───────── التحميل ───────── */
        .computer-page .cp-loading {
          padding: 20px;
          border: 1px solid var(--cp-border);
          border-radius: 20px;
          background: #fff;
          animation: cp-up .45s var(--cp-ease) both;
        }

        .computer-page .cp-loading-head {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #4c6659;
          font-weight: 600;
        }

        .computer-page .cp-spinner {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          border: 3px solid #d7e6de;
          border-top-color: var(--cp-green);
          animation: cp-spin .8s linear infinite;
        }

        .computer-page .cp-skeleton { display: grid; gap: 10px; margin-top: 16px; }

        .computer-page .cp-skeleton span {
          height: 46px;
          border-radius: 12px;
          background: linear-gradient(90deg, #eaf1ed 25%, #f6faf8 50%, #eaf1ed 75%);
          background-size: 200% 100%;
          animation: cp-shimmer 1.3s linear infinite;
        }

        .computer-page .cp-skeleton span:first-child { width: 45%; }

        .computer-page :is(a, button, summary):focus-visible {
          outline: 3px solid #76aa93;
          outline-offset: 3px;
        }

        /* ───────── الحركات ───────── */
        @keyframes cp-up {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes cp-drop {
          from { opacity: 0; transform: translateY(-14px) scale(.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes cp-dialog {
          from { opacity: 0; transform: translateY(20px) scale(.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes cp-float {
          from { transform: translateY(8px) rotate(calc(var(--r) * -1)); }
          to { transform: translateY(-10px) rotate(var(--r)); }
        }

        @keyframes cp-grid { to { transform: translate3d(40px, 40px, 0); } }
        @keyframes cp-scan { from { background-position: 120% 0; } to { background-position: -20% 0; } }
        @keyframes cp-shine { from { background-position: 100% 0; } to { background-position: 0% 0; } }
        @keyframes cp-spin { to { transform: rotate(360deg); } }
        @keyframes cp-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

        @keyframes cp-ping {
          0% { box-shadow: 0 0 0 0 currentColor; }
          80%, 100% { box-shadow: 0 0 0 6px transparent; }
        }

        @keyframes cp-shake {
          20%, 60% { transform: translateX(-5px); }
          40%, 80% { transform: translateX(5px); }
        }

        /* ───────── موبايل ───────── */
        @media (max-width: 650px) {
          .computer-page .cp-hero { border-radius: 20px; }
          .computer-page .cp-brand strong { font-size: 14px; }
          .computer-page .cp-logo { width: 44px; height: 44px; border-radius: 13px; }
          .computer-page .cp-logo img { width: 34px; height: 29px; }
          .computer-page .cp-hero .cp-logout { min-height: 38px; padding: 7px 12px; font-size: 13px; }
          .computer-page .cp-hero-main { gap: 16px; }
          .computer-page .cp-intro { width: 100%; }

          .computer-page .cp-stats {
            width: 100%;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 8px;
          }

          .computer-page .cp-stats div { padding: 10px 12px; border-radius: 14px; }
          .computer-page .cp-stats dt { font-size: 11.5px; }

          .computer-page .cp-nav { top: 6px; border-radius: 16px; }
          .computer-page .cp-nav .cp-tab { flex: 0 0 auto; padding-inline: 13px; font-size: 13px; }

          .computer-page .cp-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }

          .computer-page .cp-save button,
          .computer-page .cp-download-panel .cp-actions button,
          .computer-page .cp-dialog-footer .cp-actions button { width: 100%; }

          .computer-page .cp-card { border-radius: 18px; }
          .computer-page .cp-dialog-body { padding: 12px; }
          .computer-page .cp-dialog-footer .cp-actions { width: 100%; }
          .computer-page .cp-dialog-header h2 { font-size: 21px; }
          .computer-page .cp-glyph:nth-child(2n) { display: none; }
        }

        @media (prefers-reduced-motion: reduce) {
          .computer-page *,
          .computer-page *::before,
          .computer-page *::after {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </section>
  );
}
