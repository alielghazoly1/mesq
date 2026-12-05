// دعوة Omar & Habiba (Lily Garden) — بطلب المالك 2026-12-05: "في كلام نزل لتحت ومش في مكانه، المفروض معمول له مكان".
//
// العميل كاتب جملة واحدة في سطرين مضافين ("A small note of love …" / "The kids while the grown-ups celebrate"):
// السطر الأول تحت الساعة في كارت «Time & Venue»، والتاني مربوط بالصفحة اللي قبلها ومتشدود 833 بكسل لتحت —
// فبيقع تحت الكارت فوق الورد. والسطور المضافة في الدعوة دي بالبكسل (layoutVersion 0) والكارت بيكبر ويصغر مع
// عرض الموبايل، فمفيش مكان بالبكسل ينفع لكل الموبايلات (على 360 السطر الأول نفسه بيقع على حرف الورقة، وعلى 430
// السطر التاني تحت الكارت).
//
// الحل (للضيوف بس — المحرر وبيانات الدعوة زي ما هم): الجملة بتتكتب جوه الكارت نفسه تحت الساعة على طول، جزء من
// الكارت (بتكبر وتصغر معاه على أي شاشة)، سطر سطر زي ما العميل قسّمها، بنفس الكلام والخط (Playfair Display،
// 14 بكسل على موبايل 390) والألوان، وبتتحرك مع الساعة بنفس الإزاحة اللي العميل عملها للساعة. الكلام بيتقري من
// بيانات الدعوة وقت الفتح: لو العميل غيّره من المحرر بيتغيّر هنا، ولو مسح السطرين الجملة مابتظهرش. النسختين
// العايمين القديمين بيستخبوا للضيوف بس — ولو القالب اتغيّر ومالقيناش سطر الساعة، الصفحة بترجع زي ما هي بالظبط.
const IDS = ['nmwxhda5gfdei', 'nmwymzfwsaas6'];
const TIME_P_RE = /<p\b[^>]*\bdata-elem-id="lg18"[^>]*>[\s\S]*?<\/p>/;
const COLOR_RE = /^#[0-9a-f]{3,8}$/i;
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const px = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : 0);

/** السطرين زي ما هما في بيانات الدعوة دلوقتي (اللي العميل مامسحوش) */
function noteLines(data) {
  const c = (data && data.customizations) || {};
  const hidden = new Set(c.hidden || []);
  return IDS.map((id) => (c.added || []).find((a) => a && a.id === id))
    .filter((a) => a && !hidden.has('add_' + a.id) && String(a.text || '').trim());
}

module.exports = {
  shortId: 'I5xqPst',

  render() { return {}; },

  transform(html, { editMode, data } = {}) {
    if (editMode) return html;
    const lines = noteLines(data);
    if (!lines.length || !TIME_P_RE.test(html)) return html;
    // نفس إزاحة الساعة (lg18) — العميل شدّها لفوق، والجملة بتفضل تحتها على طول
    const o = ((data.customizations || {}).offsets || {}).lg18 || {};
    const move = o.dx || o.dy ? ` style="translate:${px(o.dx)}px ${px(o.dy)}px"` : '';
    const note = `<p class="i5-note"${move}>${lines.map((a) => `<span style="color:${COLOR_RE.test(a.color || '') ? a.color : '#cd4747'}">${esc(String(a.text).trim())}</span>`).join('')}</p>`;
    const css = '<style id="i5-note-style">'
      + '#wg-invite-3 .wg-vcol>.i5-note{margin:1.2cqw 0 0!important;padding:0;font-family:"Playfair Display",Georgia,serif;font-weight:400;font-size:3.6cqw;line-height:1.5;text-align:center;white-space:nowrap;letter-spacing:0}'
      + '#wg-invite-3 .i5-note>span{display:block}'
      + IDS.map((id) => `[data-elem-id="add_${id}"]`).join(',') + '{display:none!important}'
      + '</style>';
    return html.replace(TIME_P_RE, (m) => m + note).replace(/<\/head>/i, () => css + '</head>');
  },
};
