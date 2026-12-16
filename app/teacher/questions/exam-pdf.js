/* تنزيل ورقة الامتحان PDF مباشرة، بدون نافذة الطباعة.
   المتصفح نفسه يرسم الورقة (نفس HTML ونفس CSS)، فيبقى الخط العربي والمعادلات كما في المعاينة. */

// نفس رابط الخطوط الموجود في أول questions.css
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap';

// مقاس A4 بالبكسل (96 نقطة لكل إنش)
const PAGE_W = 794;
const PAGE_H = 1123;
const MARGIN = 49; // 13 ملم أعلى وأسفل كل صفحة، مثل الطباعة
const BODY_H = PAGE_H - MARGIN * 2 - 10; // احتياط: ارتفاع الأسطر يختلف قليلاً حسب دقة الشاشة
const SCALE = 3; // حوالي 288 نقطة لكل إنش

const EXPORT_CSS = `
.eq-export{min-height:0!important;width:${PAGE_W}px!important;background:#fff!important}
.eq-export .eq-paper{--pad:16mm;--space:0px;width:${PAGE_W}px;max-width:none;margin:0;border:0;border-radius:0;box-shadow:none}
`;

async function toDataUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url);
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// لا نستخدم decode() لأنه قد لا ينتهي داخل إطار مخفي
function imageReady(image) {
  return new Promise((resolve, reject) => {
    if (image.complete && image.naturalWidth) return resolve();
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('تعذّر رسم ورقة الامتحان. أعد المحاولة.'));
  });
}

function rangeCovers(range, codes) {
  return range.split(',').some(item => {
    const [from, to] = item.trim().replace(/^U\+/i, '').split('-');
    const start = parseInt(from.replace(/\?/g, '0'), 16);
    const end = parseInt(to || from.replace(/\?/g, 'F'), 16);
    return codes.some(code => code >= start && code <= end);
  });
}

// يضع داخل الورقة فقط أجزاء الخطوط التي تحتاجها حروفها
async function embedFonts(text) {
  const codes = [...new Set(text)].map(char => char.codePointAt(0));

  try {
    const response = await fetch(FONTS_URL);
    if (!response.ok) throw new Error('fonts');

    const faces = ((await response.text()).match(/@font-face\s*{[^}]*}/g) || []).filter(face => {
      const range = face.match(/unicode-range:\s*([^;}]+)/);
      return !range || rangeCovers(range[1], codes);
    });

    const files = new Map();
    const embedded = await Promise.all(faces.map(async face => {
      const url = face.match(/url\(["']?([^"')]+)["']?\)/)[1];
      if (!files.has(url)) files.set(url, toDataUrl(url));
      return face.replace(url, await files.get(url));
    }));

    return embedded.join('\n');
  } catch {
    throw new Error('تعذّر تحميل خطوط الورقة. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.');
  }
}

function pageStyles() {
  return [...document.styleSheets].map(sheet => {
    try {
      return [...sheet.cssRules]
        .filter(rule => !(rule instanceof CSSImportRule) && !(rule instanceof CSSFontFaceRule))
        .map(rule => rule.cssText)
        .join('\n');
    } catch {
      return ''; // ملف تنسيق من موقع آخر لا يمكن قراءته
    }
  }).join('\n');
}

const BLOCKS = '.eq-paper-head, .eq-student, .eq-paper-title, .eq-q, .eq-paper-foot';
const PIECES = '.eq-q-head, .eq-q-note, .eq-parts > li, .eq-match tr, .eq-question-image';

function boxes(root, selector) {
  const origin = root.getBoundingClientRect().top;
  return [...root.querySelectorAll(selector)].map(element => {
    const { top, bottom } = element.getBoundingClientRect();
    return { top: top - origin, bottom: bottom - origin };
  });
}

// الفراغات بين أسطر النص، لفقرة واحدة أطول من صفحة كاملة
function lineBreaks(root) {
  const origin = root.getBoundingClientRect().top;

  return [...root.querySelectorAll('.eq-q-text, .eq-part-text')].flatMap(element => {
    const range = root.ownerDocument.createRange();
    range.selectNodeContents(element);
    const lines = [...range.getClientRects()].sort((a, b) => a.top - b.top);
    return lines.slice(1)
      .map((line, index) => [lines[index], line])
      .filter(([above, line]) => line.top > above.top + 4)
      .map(([above, line]) => (above.bottom + line.top) / 2 - origin);
  });
}

// السؤال لا ينقسم بين صفحتين، إلا إذا كان أطول من صفحة كاملة فينقسم بين فقراته
function splitPages(root) {
  const total = root.getBoundingClientRect().height;
  const blocks = boxes(root, '.eq-q, .eq-paper-foot').map(box => box.top);
  const pieces = boxes(root, '.eq-parts > li:not(:first-child), .eq-match tbody tr:not(:first-child), .eq-question-image').map(box => box.top);
  const lines = lineBreaks(root);
  const pages = [];
  let start = 0;

  while (total - start > BODY_H) {
    const limit = start + BODY_H;
    const last = list => Math.max(0, ...list.filter(value => value > start + 1 && value <= limit));
    let cut = last(blocks);
    const next = blocks.find(value => value > Math.max(cut, start) + 1) ?? total;

    if (!cut || next - cut > BODY_H) {
      const piece = last(pieces);
      cut = (piece > cut ? piece : Math.max(cut, last(lines))) || limit;
    }

    pages.push([start, cut]);
    start = cut;
  }

  pages.push([start, total]);
  return pages;
}

// نسخة من الورقة فيها محتوى صفحة واحدة فقط
function pageContent(root, [start, end]) {
  const copy = root.cloneNode(true);

  for (const selector of [BLOCKS, PIECES]) {
    const elements = [...copy.querySelectorAll(selector)];
    const shown = boxes(root, selector).map((box, index) => {
      const element = elements[index];
      const visible = box.bottom > start + 1 && box.top < end - 1;

      if (!visible) element.style.setProperty('display', 'none', 'important');
      else if (selector === PIECES) {
        // فقرة بدأت في الصفحة السابقة أو تكمل في التالية
        if (box.bottom > end + 1) Object.assign(element.style, { height: `${end - box.top}px`, overflow: 'hidden' });
        if (box.top < start - 1) Object.assign(element.style, { marginTop: `${box.top - start}px`, clipPath: `inset(${start - box.top}px 0 0 0)` });
      }

      return visible;
    });

    // لا حاجة للخط الفاصل تحت آخر سؤال في الصفحة
    if (selector === BLOCKS) elements[shown.lastIndexOf(true)]?.style.setProperty('border-bottom', '0');
  }

  return copy;
}

async function drawPage(markup, css) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W * SCALE}" height="${PAGE_H * SCALE}" viewBox="0 0 ${PAGE_W} ${PAGE_H}">`
    + `<foreignObject x="0" y="0" width="${PAGE_W}" height="${PAGE_H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${PAGE_W}px;height:${PAGE_H}px;background:#fff">`
    + `${css}<div style="height:${MARGIN}px"></div>${markup}</div></foreignObject></svg>`;

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await imageReady(image);
  // مهلة قصيرة حتى تكتمل الخطوط المضمّنة داخل الصورة
  await new Promise(resolve => setTimeout(resolve, 150));

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const data = canvas.toDataURL('image/jpeg', 0.94);
  canvas.width = canvas.height = 0; // تحرير الذاكرة في الموبايل
  return data;
}

export async function downloadExamPdf(paper, fileName) {
  const frame = document.createElement('iframe');

  try {
    const [{ jsPDF }, fonts] = await Promise.all([import('jspdf'), embedFonts(paper.textContent)]);
    const copy = paper.cloneNode(true);

    await Promise.all([...copy.querySelectorAll('img')].map(async img => {
      if (img.src.startsWith('data:')) return;
      try {
        img.src = await toDataUrl(img.src);
      } catch {
        img.remove();
      }
    }));

    // إطار مخفي بعرض A4، حتى تخرج الورقة بنفس الشكل من الكمبيوتر ومن الموبايل
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;top:0;left:-10000px;width:${PAGE_W}px;height:${PAGE_H}px;border:0;visibility:hidden`;
    document.body.append(frame);

    const page = frame.contentDocument;
    page.open();
    page.write('<!DOCTYPE html><html><head></head><body style="margin:0"></body></html>');
    page.close();

    const style = page.createElement('style');
    style.textContent = `${fonts}\n${pageStyles()}\n${EXPORT_CSS}`;
    page.head.append(style);

    const root = page.createElement('div');
    root.className = 'eq-app eq-export';
    root.dir = 'rtl';
    root.append(page.adoptNode(copy));
    page.body.append(root);

    root.getBoundingClientRect();
    await page.fonts.ready;
    await Promise.all([...root.querySelectorAll('img')].map(img => imageReady(img).catch(() => img.remove())));

    // النص الملصوق من Word قد يحمل رموزاً خفية تُفسد الرسم
    const serialize = node => new XMLSerializer().serializeToString(node)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]|\p{Cs}/gu, '');
    const css = serialize(style);
    const pages = splitPages(root);

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (const [index, range] of pages.entries()) {
      if (index) pdf.addPage();
      pdf.addImage(await drawPage(serialize(pageContent(root, range)), css), 'JPEG', 0, 0, 210, 297);
    }

    pdf.save(`${fileName.replace(/[\\/:*?"<>|]+/g, '-').trim()}.pdf`);
    return pages.length;
  } finally {
    frame.remove();
  }
}
