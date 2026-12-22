// Holiday theme (Christmas and the winter holidays): the logo with a Santa hat. Self-contained: to remove it, delete this file, the two
// *-xmas.svg logos and the one <script src="/holiday.js"> line in index.html and m.html. It also switches itself off after HOLIDAY_END,
// so a late removal changes nothing for visitors.
(() => {
    const HOLIDAY_END = Date.UTC(2027, 0, 7);   // 7 January 2027, 00:00 UTC
    if (Date.now() >= HOLIDAY_END) return;
    // the same logo with the hat (v4 on the desktop page, v5 on the phone page)
    const swap = () => document.querySelectorAll('img[src$="boldbot-logo-v4.svg"], img[src$="boldbot-logo-v5.svg"]')
        .forEach(img => { img.src = img.getAttribute('src').replace('.svg', '-xmas.svg'); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', swap); else swap();
})();
