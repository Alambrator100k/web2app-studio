/* ============================================================
   Web2App Studio - App + Wizard UI
   ============================================================ */
(function () {
    'use strict';

    const $ = (s) => document.querySelector(s);
    const $$ = (s) => document.querySelectorAll(s);
    const Studio = window.W2AStudio;
    const Gen = window.W2AGen;

    /* ---------- default state ---------- */

    const DEFAULTS = {
        url: '',
        platforms: { pwa: true, android: true },
        appName: '', shortName: '', description: '',
        packageId: '', versionName: '1.0.0', versionCode: 1,
        appLang: 'ar', appDir: 'rtl',
        icon: { mode: 'generate', letter: 'A', shape: 'rounded', bgType: 'gradient', c1: '#6c5ce7', c2: '#a29bfe', padding: 0.12, image: null, imageDataUrl: null, textColor: '#ffffff' },
        theme: { bg: '#0b0d12', accent: '#6c5ce7', display: 'standalone', orientation: 'any', splashMs: 1200, statusbar: 'dark' },
        perms: { location: false, camera: false, mic: false, notifications: false },
        features: { js: true, dom: true, zoom: false, fileUpload: true, downloads: true, pullRefresh: true, offlinePage: true, backConfirm: false, injectCss: false, injectJs: false, customUA: false, cleartext: false, externalPolicy: 'browser' },
        css: '', js: '', uaSuffix: '', pwaCache: 'cache-first'
    };

    const state = {
        step: 0,
        building: false,
        built: null,
        data: JSON.parse(JSON.stringify(DEFAULTS)),
        steps: [
            { id: 'url', title: 'الرابط' },
            { id: 'platform', title: 'المنصة' },
            { id: 'identity', title: 'الهوية' },
            { id: 'icon', title: 'الأيقونة' },
            { id: 'splash', title: 'الافتتاحية' },
            { id: 'perms', title: 'الصلاحيات' },
            { id: 'advanced', title: 'متقدم' },
            { id: 'build', title: 'البناء' }
        ]
    };

    /* ---------- theme ---------- */

    function setTheme(t) {
        document.documentElement.setAttribute('data-theme', t);
        $('#themeToggle').textContent = t === 'dark' ? '🌙' : '☀️';
        try { localStorage.setItem('w2a.theme', t); } catch (e) {}
    }
    setTheme(localStorage.getItem('w2a.theme') || 'dark');
    $('#themeToggle').addEventListener('click', () => {
        setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });

    /* ---------- header / nav / reveal ---------- */

    window.addEventListener('scroll', () => {
        $('#header').classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
    $('#mobileMenuBtn').addEventListener('click', () => $('#nav').classList.toggle('open'));
    $$('#nav a').forEach(a => a.addEventListener('click', () => $('#nav').classList.remove('open')));

    const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(el => io.observe(el));

    /* hero counters + splash loop */
    $$('.hero-stat .num').forEach(el => {
        const target = parseInt(el.dataset.count, 10), suffix = el.dataset.suffix || '';
        let cur = 0;
        const tick = () => {
            cur = Math.min(target, cur + Math.max(1, Math.round(target / 40)));
            el.textContent = cur + suffix;
            if (cur < target) requestAnimationFrame(tick);
        };
        setTimeout(tick, 400);
    });
    setInterval(() => {
        const splash = $('#phoneSplash');
        splash.style.display = 'flex';
        setTimeout(() => { splash.style.display = 'none'; }, 2600);
    }, 6000);
    setTimeout(() => { $('#phoneSplash').style.display = 'none'; }, 2600);

    /* ---------- toast ---------- */

    function toast(msg, type) {
        const el = document.createElement('div');
        el.className = 'toast ' + (type || 'info');
        el.textContent = ({ success: '✅ ', error: '❌ ', info: 'ℹ️ ' })[type || 'info'] + msg;
        $('#toastContainer').appendChild(el);
        setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, 3200);
    }

    /* ---------- wizard open/close ---------- */

    const overlay = $('#builderOverlay');
    function openBuilder() {
        overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        renderStepper();
        renderStep();
    }
    function closeBuilder() {
        overlay.classList.remove('open');
        document.body.style.overflow = '';
    }
    $$('.open-builder').forEach(b => b.addEventListener('click', openBuilder));
    $('#closeBuilder').addEventListener('click', closeBuilder);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeBuilder(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBuilder(); });

    /* ---------- stepper ---------- */

    function renderStepper() {
        const el = $('#stepper');
        el.innerHTML = state.steps.map((s, i) => {
            const cls = i === state.step ? 'active' : (i < state.step ? 'done' : '');
            return '<button class="step-dot ' + cls + '" data-i="' + i + '" role="tab" aria-selected="' + (i === state.step) + '">' +
                '<span class="n">' + (i < state.step ? '✓' : (i + 1)) + '</span><span class="t">' + s.title + '</span></button>' +
                (i < state.steps.length - 1 ? '<span class="step-divider"></span>' : '');
        }).join('');
        el.querySelectorAll('.step-dot').forEach(d => d.addEventListener('click', () => {
            const i = parseInt(d.dataset.i, 10);
            if (i <= state.step || validateUpTo(i)) { state.step = i; renderStepper(); renderStep(); }
        }));
    }

    function validateUpTo(target) {
        if (target >= 1 && !state.data.url) {
            toast('أدخل رابط الموقع أولا', 'error');
            state.step = 0; return false;
        }
        if (target >= 2 && !state.data.platforms.pwa && !state.data.platforms.android) {
            toast('اختر منصة واحدة على الأقل', 'error');
            state.step = 1; return false;
        }
        if (target >= 3 && !state.data.appName.trim()) {
            toast('أدخل اسم التطبيق', 'error');
            state.step = 2; return false;
        }
        return true;
    }

    /* ---------- step templates ---------- */

    function input(id, label, val, ph, hint, type) {
        return '<div class="form-group"><label class="form-label" for="' + id + '">' + label + '</label>' +
            '<input class="form-input" id="' + id + '" type="' + (type || 'text') + '" value="' + Gen.escHtml(val) + '" placeholder="' + (ph || '') + '" />' +
            (hint ? '<div class="form-hint">' + hint + '</div>' : '') + '</div>';
    }

    function toggle(id, title, desc, checked) {
        return '<label class="toggle-item"><span class="info"><b>' + title + '</b><span>' + desc + '</span></span>' +
            '<span class="toggle-switch"><input type="checkbox" id="' + id + '" ' + (checked ? 'checked' : '') + ' /><span class="track"></span></span></label>';
    }

    const templates = {
        url() {
            const d = state.data;
            return '<h2>ما رابط موقعك؟</h2><p class="section-sub" style="margin-bottom:22px;">أدخل الرابط وسنجهز كل شيء تلقائيا</p>' +
                '<div class="form-group"><label class="form-label">رابط الموقع</label>' +
                '<div class="url-input-row"><input class="form-input" id="urlInput" type="url" placeholder="https://example.com" value="' + Gen.escHtml(d.url) + '" />' +
                '<button class="btn-primary" id="checkUrlBtn" style="padding:13px 24px;white-space:nowrap;">فحص الرابط</button></div>' +
                '<div class="form-hint" id="urlStatus">اكتب الرابط بصيغة https:// وسنتحقق منه ونجلب أيقونة الموقع</div></div>' +
                '<div class="preview-box" id="urlPreview"><span>المعاينة الحية ستظهر هنا بعد الفحص 👀</span></div>';
        },

        platform() {
            const d = state.data;
            return '<h2>ما الذي تريد بناءه؟</h2><p class="section-sub" style="margin-bottom:22px;">اختر منصة أو كليهما، كل حزمة ملفاتها حقيقية ومستقلة</p>' +
                '<div class="platform-grid">' +
                '<button class="platform-card ' + (d.platforms.pwa ? 'selected' : '') + '" data-p="pwa"><span class="check">✓</span>' +
                '<div class="ic">📲</div><h3>تطبيق ويب PWA</h3>' +
                '<p>قابل للتثبيت من المتصفح مباشرة، يعمل بملء الشاشة، ويجتاز فحص PWABuilder للحصول على APK سحابي.</p>' +
                '<span class="tag">الأسرع: ثوانٍ وتحمله</span></button>' +
                '<button class="platform-card ' + (d.platforms.android ? 'selected' : '') + '" data-p="android"><span class="check">✓</span>' +
                '<div class="ic">🤖</div><h3>مشروع أندرويد أصلي</h3>' +
                '<p>مشروع Android Studio كامل بـ WebView متقدم: إشعارات، رفع وتنزيل ملفات، صفحة عدم اتصال.</p>' +
                '<span class="tag">الأقوى: APK/AAB عبر Android Studio</span></button>' +
                '</div>' +
                '<div class="guide-box" style="margin-top:22px;margin-bottom:0;"><h4>💡 أيهما تختار؟</h4>' +
                '<p style="color:var(--text-secondary);font-size:0.88rem;line-height:1.9;">اختر الاثنين: الـ PWA يعطيك تطبيقا فوريا وطريقا سحابيا سهلا إلى APK،' +
                ' ومشروع الأندرويد يعطيك تحكما كاملا وملف APK تبنيه بنفسك مجانا.</p></div>';
        },

        identity() {
            const d = state.data;
            return '<h2>هوية التطبيق</h2><p class="section-sub" style="margin-bottom:22px;">الاسم والحزمة والإصدار، كلها مقترحة تلقائيا وقابلة للتعديل</p>' +
                '<div class="form-row">' +
                input('appNameInput', 'اسم التطبيق', d.appName, 'تطبيقي الرائع') +
                input('shortNameInput', 'الاسم المختصر <span class="opt">اختياري</span>', d.shortName, 'تطبيقي', 'يظهر تحت الأيقونة في الشاشة الرئيسية') +
                '</div>' +
                '<div class="form-row">' +
                input('packageInput', 'معرّف الحزمة (Package ID)', d.packageId, 'com.example.myapp', 'حروف إنجليزية صغيرة ونقاط فقط، مثال: com.myname.app') +
                '<div class="form-row">' +
                input('versionNameInput', 'رقم الإصدار', d.versionName, '1.0.0') +
                input('versionCodeInput', 'كود الإصدار', d.versionCode, '1', 'رقم صحيح يزيد مع كل تحديث', 'number') +
                '</div></div>' +
                '<div class="form-group"><label class="form-label">وصف التطبيق <span class="opt">اختياري</span></label>' +
                '<input class="form-input" id="descInput" value="' + Gen.escHtml(d.description) + '" placeholder="تطبيق موقعي المفضل" /></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label class="form-label">لغة واجهة التطبيق</label>' +
                '<select class="form-select" id="appLangSelect">' +
                '<option value="ar" ' + (d.appLang === 'ar' ? 'selected' : '') + '>العربية (RTL)</option>' +
                '<option value="en" ' + (d.appLang === 'en' ? 'selected' : '') + '>English (LTR)</option></select></div>' +
                '<div class="form-group"><label class="form-label">استراتيجية التخزين المؤقت (PWA)</label>' +
                '<select class="form-select" id="cacheSelect">' +
                '<option value="cache-first" ' + (d.pwaCache === 'cache-first' ? 'selected' : '') + '>الأسرع: من الذاكرة أولا</option>' +
                '<option value="network-first" ' + (d.pwaCache === 'network-first' ? 'selected' : '') + '>الأحدث: من الشبكة أولا</option></select></div>' +
                '</div>';
        },

        icon() {
            const d = state.data, ic = d.icon;
            const grads = Studio.GRADIENTS.map((g, i) =>
                '<div class="grad-preset ' + (ic.c1 === g[0] && ic.c2 === g[1] ? 'selected' : '') + '" data-i="' + i + '" style="background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ');"></div>').join('');
            const shapes = ['rounded', 'squircle', 'circle', 'square'].map(s =>
                '<button class="shape-btn ' + (ic.shape === s ? 'active' : '') + '" data-s="' + s + '"><span class="demo ' + s + '"></span>' +
                ({ rounded: 'دائري', squircle: 'ناعم', circle: 'دائرة', square: 'مربع' })[s] + '</button>').join('');
            return '<h2>أيقونة التطبيق</h2><p class="section-sub" style="margin-bottom:22px;">ولّد أيقونة بحرف تطبيقك أو ارفع صورتك الخاصة</p>' +
                '<div class="icon-studio">' +
                '<div>' +
                '<div class="form-group"><div class="seg" id="iconModeSeg">' +
                '<button data-m="generate" class="' + (ic.mode === 'generate' ? 'active' : '') + '">🎨 توليد تلقائي</button>' +
                '<button data-m="upload" class="' + (ic.mode === 'upload' ? 'active' : '') + '">📁 رفع صورة</button></div></div>' +
                '<div id="iconGenPane" style="display:' + (ic.mode === 'generate' ? 'block' : 'none') + ';">' +
                '<div class="form-group"><label class="form-label">حرف الأيقونة</label>' +
                '<input class="form-input" id="iconLetter" maxlength="2" value="' + Gen.escHtml(ic.letter) + '" style="text-align:center;font-size:1.3rem;font-weight:800;" /></div>' +
                '<div class="form-group"><label class="form-label">التدرج اللوني</label><div class="grad-presets">' + grads + '</div></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label class="form-label">لون 1</label><input type="color" class="form-input" id="iconC1" value="' + ic.c1 + '" /></div>' +
                '<div class="form-group"><label class="form-label">لون 2</label><input type="color" class="form-input" id="iconC2" value="' + ic.c2 + '" /></div>' +
                '</div></div>' +
                '<div id="iconUploadPane" style="display:' + (ic.mode === 'upload' ? 'block' : 'none') + ';">' +
                '<div class="drop-zone" id="iconDrop">📁 اسحب صورة هنا أو اضغط للاختيار<br><small style="color:var(--text-muted);">PNG أو JPG بخلفية شفافة أو ملونة، يفضل 512×512</small>' +
                '<input type="file" id="iconFile" accept="image/png,image/jpeg,image/webp" style="display:none;" /></div></div>' +
                '<div class="form-group"><label class="form-label">شكل الأيقونة</label><div class="shape-row">' + shapes + '</div></div>' +
                '<div class="form-group"><label class="form-label">حجم المحتوى: <span id="padVal">' + Math.round((1 - ic.padding * 2) * 100) + '%</span></label>' +
                '<input type="range" id="iconPad" min="0" max="30" value="' + Math.round(ic.padding * 100) + '" /></div>' +
                '</div>' +
                '<div class="icon-canvas-wrap">' +
                '<canvas id="iconCanvas" width="512" height="512"></canvas>' +
                '<div class="icon-sizes"><canvas class="s1" width="24" height="24"></canvas><canvas class="s2" width="36" height="36"></canvas>' +
                '<canvas class="s3" width="48" height="48"></canvas><canvas class="s4" width="64" height="64"></canvas></div>' +
                '<span class="form-hint">معاينة حية بكل المقاسات، وستولّد 25 أيقونة PNG حقيقية عند البناء</span>' +
                '</div></div>';
        },

        splash() {
            const d = state.data, t = d.theme;
            return '<h2>الشاشة الافتتاحية والمظهر</h2><p class="section-sub" style="margin-bottom:22px;">أول ما يراه المستخدم عند فتح التطبيق</p>' +
                '<div class="form-row">' +
                '<div class="form-group"><label class="form-label">لون الخلفية</label><input type="color" class="form-input" id="splashBg" value="' + t.bg + '" /></div>' +
                '<div class="form-group"><label class="form-label">اللون الرئيسي</label><input type="color" class="form-input" id="splashAccent" value="' + t.accent + '" /></div>' +
                '</div>' +
                '<div class="form-group"><label class="form-label">مدة الافتتاحية: <span id="splashMsVal">' + (t.splashMs / 1000).toFixed(1) + '</span> ثانية</label>' +
                '<input type="range" id="splashMs" min="0" max="5000" step="250" value="' + t.splashMs + '" /></div>' +
                '<div class="form-row-3">' +
                '<div class="form-group"><label class="form-label">وضع العرض</label>' +
                '<select class="form-select" id="displaySelect">' +
                '<option value="standalone" ' + (t.display === 'standalone' ? 'selected' : '') + '>مستقل (مع شريط الحالة)</option>' +
                '<option value="fullscreen" ' + (t.display === 'fullscreen' ? 'selected' : '') + '>ملء الشاشة</option></select></div>' +
                '<div class="form-group"><label class="form-label">الاتجاه</label>' +
                '<select class="form-select" id="orientSelect">' +
                '<option value="any" ' + (t.orientation === 'any' ? 'selected' : '') + '>تلقائي</option>' +
                '<option value="portrait" ' + (t.orientation === 'portrait' ? 'selected' : '') + '>طولي فقط</option>' +
                '<option value="landscape" ' + (t.orientation === 'landscape' ? 'selected' : '') + '>عرضي فقط</option></select></div>' +
                '<div class="form-group"><label class="form-label">أيقونات شريط الحالة</label>' +
                '<select class="form-select" id="statusbarSelect">' +
                '<option value="dark" ' + (t.statusbar === 'dark' ? 'selected' : '') + '>فاتحة (لخلفية داكنة)</option>' +
                '<option value="light" ' + (t.statusbar === 'light' ? 'selected' : '') + '>داكنة (لخلفية فاتحة)</option></select></div>' +
                '</div>' +
                '<div class="form-group"><label class="form-label">معاينة الافتتاحية</label>' +
                '<div class="splash-preview" id="splashPreview" style="background:' + t.bg + ';"></div></div>';
        },

        perms() {
            const d = state.data, p = d.perms, f = d.features;
            return '<h2>الصلاحيات والميزات</h2><p class="section-sub" style="margin-bottom:22px;">فعّل فقط ما يحتاجه موقعك (أندرويد)</p>' +
                '<h3 style="font-size:0.95rem;margin-bottom:12px;color:var(--text-secondary);">الصلاحيات</h3>' +
                '<div class="toggle-list" style="margin-bottom:26px;">' +
                toggle('permLocation', '📍 الموقع الجغرافي', 'يسمح للموقع بطلب موقع المستخدم (خرائط، توصيل)', p.location) +
                toggle('permCamera', '📷 الكاميرا', 'يسمح للموقع باستخدام الكاميرا داخل الصفحات', p.camera) +
                toggle('permMic', '🎤 الميكروفون', 'يسمح بتسجيل الصوت ومكالمات الصوت من الموقع', p.mic) +
                toggle('permNotif', '🔔 الإشعارات', 'يطلب إذن الإشعارات على أندرويد 13 فأحدث', p.notifications) +
                '</div>' +
                '<h3 style="font-size:0.95rem;margin-bottom:12px;color:var(--text-secondary);">ميزات التطبيق</h3>' +
                '<div class="toggle-list">' +
                toggle('featPull', '🔄 سحب للتحديث', 'اسحب من الأعلى لإعادة تحميل الصفحة', f.pullRefresh) +
                toggle('featDownloads', '⬇️ تنزيل الملفات', 'حفظ الملفات عبر مدير تنزيلات النظام', f.downloads) +
                toggle('featUpload', '📤 رفع الملفات', 'اختيار ملفات من الجهاز داخل نماذج الموقع', f.fileUpload) +
                toggle('featZoom', '🔍 التكبير باللمس', 'تكبير وتصغير الصفحة بإصبعين', f.zoom) +
                toggle('featOffline', '📡 صفحة عدم الاتصال', 'صفحة مخصصة بألوانك مع زر إعادة محاولة', f.offlinePage) +
                toggle('featBack', '🚪 تأكيد الخروج', 'رسالة تأكيد قبل إغلاق التطبيق بزر الرجوع', f.backConfirm) +
                '</div>';
        },

        advanced() {
            const d = state.data, f = d.features;
            return '<h2>تخصيص متقدم</h2><p class="section-sub" style="margin-bottom:22px;">اختياري بالكامل، للمحترفين (يؤثر على تطبيق أندرويد)</p>' +
                '<div class="toggle-list" style="margin-bottom:22px;">' +
                toggle('featInjectCss', '🎨 حقن CSS مخصص', 'أنماط تضاف لكل صفحة داخل التطبيق', f.injectCss) +
                toggle('featInjectJs', '⚙️ حقن JavaScript مخصص', 'كود ينفذ بعد تحميل كل صفحة', f.injectJs) +
                toggle('featUA', '🏷️ توقيع المتصفح', 'إضافة اسم تطبيقك لتعريف المتصفح User-Agent', f.customUA) +
                toggle('featCleartext', '🔓 السماح بـ HTTP', 'للمواقع التي لا تستخدم HTTPS (غير مستحسن)', f.cleartext) +
                '</div>' +
                '<div class="form-group" id="cssPane" style="display:' + (f.injectCss ? 'block' : 'none') + ';">' +
                '<label class="form-label">كود CSS</label>' +
                '<textarea class="form-textarea" id="cssInput" placeholder="body { direction: rtl; }">' + Gen.escHtml(d.css) + '</textarea></div>' +
                '<div class="form-group" id="jsPane" style="display:' + (f.injectJs ? 'block' : 'none') + ';">' +
                '<label class="form-label">كود JavaScript</label>' +
                '<textarea class="form-textarea" id="jsInput" placeholder="console.log(\'hello\');">' + Gen.escHtml(d.js) + '</textarea></div>' +
                '<div class="form-group" id="uaPane" style="display:' + (f.customUA ? 'block' : 'none') + ';">' +
                '<label class="form-label">توقيع التطبيق</label>' +
                '<input class="form-input" id="uaInput" value="' + Gen.escHtml(d.uaSuffix) + '" placeholder="MyApp/1.0" style="direction:ltr;" /></div>' +
                '<div class="form-group"><label class="form-label">الروابط الخارجية (خارج موقعك)</label>' +
                '<div class="seg" id="extSeg">' +
                '<button data-v="browser" class="' + (f.externalPolicy === 'browser' ? 'active' : '') + '">تفتح في المتصفح 🌐</button>' +
                '<button data-v="app" class="' + (f.externalPolicy === 'app' ? 'active' : '') + '">تفتح داخل التطبيق 📱</button></div></div>';
        },

        build() {
            const d = state.data;
            const host = Gen.hostOf(d.url || 'https://example.com');
            return '<h2>المراجعة والبناء</h2><p class="section-sub" style="margin-bottom:22px;">راجع إعداداتك ثم اضغط بناء، الملفات ستتولد أمامك الآن</p>' +
                '<div class="summary-grid">' +
                '<div class="summary-card"><h4>التطبيق</h4><div class="val">' + Gen.escHtml(d.appName || 'بدون اسم') + '<small>' + Gen.escHtml(host) + '</small></div></div>' +
                '<div class="summary-card"><h4>المنصات</h4><div class="val">' +
                ((d.platforms.pwa ? '📲 PWA ' : '') + (d.platforms.android ? '🤖 أندرويد' : '') || 'لم يختر شيئا') +
                '<small>الإصدار ' + Gen.escHtml(d.versionName) + ' (' + d.versionCode + ')</small></div></div>' +
                '<div class="summary-card"><h4>الحزمة</h4><div class="val" style="direction:ltr;text-align:end;">' + Gen.escHtml(Gen.sanitizePackageId(d.packageId, d.url)) + '</div></div>' +
                '<div class="summary-card"><h4>الأيقونة</h4><div class="val">' + (d.icon.mode === 'upload' ? '📁 صورة مرفوعة' : '🎨 حرف «' + Gen.escHtml(d.icon.letter || 'A') + '» مولدة') + '</div></div>' +
                '</div>' +
                '<button class="btn-primary" id="buildBtn" style="width:100%;justify-content:center;font-size:1.1rem;padding:17px;">🚀 ابنِ التطبيق الآن</button>' +
                '<div class="terminal" id="terminal"></div>' +
                '<div class="result-box" id="resultBox"></div>';
        }
    };

    /* ---------- icon live preview ---------- */

    function refreshIconPreview() {
        const d = state.data;
        const main = $('#iconCanvas');
        if (!main) return;
        const src = Studio.drawIcon(512, d.icon, {});
        main.getContext('2d').drawImage(src, 0, 0);
        [[24, '.s1'], [36, '.s2'], [48, '.s3'], [64, '.s4']].forEach(([s, sel]) => {
            const c = $(sel);
            if (c) { const small = Studio.drawIcon(s, d.icon, {}); c.getContext('2d').drawImage(small, 0, 0); }
        });
    }

    function refreshSplashPreview() {
        const d = state.data, el = $('#splashPreview');
        if (!el) return;
        const c = Studio.drawIcon(128, d.icon, {});
        el.style.background = d.theme.bg;
        el.innerHTML = '<img alt="" />' +
            '<b style="color:#fff;">' + Gen.escHtml(d.appName || 'تطبيقي') + '</b>' +
            '<div class="spinner" style="border-top-color:' + d.theme.accent + ';"></div>';
        const img = el.querySelector('img');
        img.src = c.toDataURL();
    }

    /* ---------- bindings per step ---------- */

    function bind(id) {
        const d = state.data;
        if (id === 'url') {
            const inputEl = $('#urlInput');
            const doCheck = () => {
                let u = inputEl.value.trim();
                if (!u) { toast('اكتب الرابط أولا', 'error'); return; }
                if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
                try { new URL(u); } catch (e) { toast('الرابط غير صحيح', 'error'); inputEl.classList.add('error'); return; }
                inputEl.classList.remove('error');
                d.url = u;
                const host = Gen.hostOf(u);
                $('#urlStatus').innerHTML = '<span class="badge-ok">رابط صحيح: ' + Gen.escHtml(host) + '</span>';
                $('#urlPreview').innerHTML = '<iframe src="' + Gen.escHtml(u) + '" sandbox="allow-scripts allow-same-origin" loading="lazy"></iframe>';
                /* auto-fill identity from the domain */
                if (!d.appName) {
                    const name = host.replace(/^www\./, '').split('.')[0];
                    d.appName = name.charAt(0).toUpperCase() + name.slice(1);
                    d.icon.letter = name.charAt(0).toUpperCase();
                }
                if (!d.packageId) d.packageId = Gen.sanitizePackageId('', u);
                /* favicon hint */
                toast('تم فحص الرابط بنجاح ✅', 'success');
                persist();
            };
            $('#checkUrlBtn').addEventListener('click', doCheck);
            inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') doCheck(); });
            if (d.url) {
                const host = Gen.hostOf(d.url);
                $('#urlStatus').innerHTML = '<span class="badge-ok">رابط صحيح: ' + Gen.escHtml(host) + '</span>';
            }
        }

        if (id === 'platform') {
            $$('.platform-card').forEach(card => card.addEventListener('click', () => {
                const p = card.dataset.p;
                d.platforms[p] = !d.platforms[p];
                if (!d.platforms.pwa && !d.platforms.android) d.platforms[p] = true;
                card.classList.toggle('selected', d.platforms[p]);
                persist();
            }));
        }

        if (id === 'identity') {
            const bindInput = (sel, fn) => { const el = $(sel); if (el) el.addEventListener('input', () => { fn(el.value); persist(); }); };
            bindInput('#appNameInput', v => { d.appName = v; if (!d.icon._touched) d.icon.letter = (v.trim().charAt(0) || 'A'); });
            bindInput('#shortNameInput', v => d.shortName = v);
            bindInput('#packageInput', v => d.packageId = v);
            bindInput('#versionNameInput', v => d.versionName = v);
            bindInput('#versionCodeInput', v => d.versionCode = parseInt(v, 10) || 1);
            bindInput('#descInput', v => d.description = v);
            $('#appLangSelect').addEventListener('change', (e) => {
                d.appLang = e.target.value;
                d.appDir = d.appLang === 'ar' ? 'rtl' : 'ltr';
                persist();
            });
            $('#cacheSelect').addEventListener('change', (e) => { d.pwaCache = e.target.value; persist(); });
        }

        if (id === 'icon') {
            const ic = d.icon;
            $$('#iconModeSeg button').forEach(b => b.addEventListener('click', () => {
                ic.mode = b.dataset.m;
                $$('#iconModeSeg button').forEach(x => x.classList.toggle('active', x === b));
                $('#iconGenPane').style.display = ic.mode === 'generate' ? 'block' : 'none';
                $('#iconUploadPane').style.display = ic.mode === 'upload' ? 'block' : 'none';
                refreshIconPreview(); persist();
            }));
            $('#iconLetter').addEventListener('input', (e) => {
                ic.letter = e.target.value || 'A'; ic._touched = true;
                refreshIconPreview(); persist();
            });
            $$('.grad-preset').forEach(g => g.addEventListener('click', () => {
                const gr = Studio.GRADIENTS[parseInt(g.dataset.i, 10)];
                ic.c1 = gr[0]; ic.c2 = gr[1]; ic.bgType = 'gradient';
                $$('.grad-preset').forEach(x => x.classList.toggle('selected', x === g));
                $('#iconC1').value = gr[0]; $('#iconC2').value = gr[1];
                refreshIconPreview(); persist();
            }));
            const cbind = (sel, key) => $(sel).addEventListener('input', (e) => { ic[key] = e.target.value; ic.bgType = 'gradient'; refreshIconPreview(); persist(); });
            cbind('#iconC1', 'c1'); cbind('#iconC2', 'c2');
            $$('.shape-btn').forEach(b => b.addEventListener('click', () => {
                ic.shape = b.dataset.s;
                $$('.shape-btn').forEach(x => x.classList.toggle('active', x === b));
                refreshIconPreview(); persist();
            }));
            $('#iconPad').addEventListener('input', (e) => {
                ic.padding = parseInt(e.target.value, 10) / 100;
                $('#padVal').textContent = (100 - parseInt(e.target.value, 10) * 2) + '%';
                refreshIconPreview(); persist();
            });
            const dz = $('#iconDrop'), fi = $('#iconFile');
            dz.addEventListener('click', () => fi.click());
            dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
            dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
            dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); if (e.dataTransfer.files[0]) loadIconFile(e.dataTransfer.files[0]); });
            fi.addEventListener('change', () => { if (fi.files[0]) loadIconFile(fi.files[0]); });
            function loadIconFile(file) {
                if (!file.type.startsWith('image/')) { toast('اختر ملف صورة', 'error'); return; }
                const reader = new FileReader();
                reader.onload = () => {
                    const img = new Image();
                    img.onload = () => {
                        ic.image = img; ic.imageDataUrl = reader.result; ic.mode = 'upload';
                        $$('#iconModeSeg button').forEach(x => x.classList.toggle('active', x.dataset.m === 'upload'));
                        $('#iconGenPane').style.display = 'none';
                        $('#iconUploadPane').style.display = 'block';
                        refreshIconPreview(); persist();
                        toast('تم تحميل الأيقونة ✅', 'success');
                    };
                    img.src = reader.result;
                };
                reader.readAsDataURL(file);
            }
            if (ic.imageDataUrl && !ic.image) {
                const img = new Image();
                img.onload = () => { ic.image = img; refreshIconPreview(); };
                img.src = ic.imageDataUrl;
            }
            refreshIconPreview();
        }

        if (id === 'splash') {
            const t = d.theme;
            $('#splashBg').addEventListener('input', (e) => { t.bg = e.target.value; refreshSplashPreview(); persist(); });
            $('#splashAccent').addEventListener('input', (e) => { t.accent = e.target.value; d.icon.c1 = e.target.value; refreshSplashPreview(); persist(); });
            $('#splashMs').addEventListener('input', (e) => {
                t.splashMs = parseInt(e.target.value, 10);
                $('#splashMsVal').textContent = (t.splashMs / 1000).toFixed(1);
                persist();
            });
            $('#displaySelect').addEventListener('change', (e) => { t.display = e.target.value; persist(); });
            $('#orientSelect').addEventListener('change', (e) => { t.orientation = e.target.value; persist(); });
            $('#statusbarSelect').addEventListener('change', (e) => { t.statusbar = e.target.value; persist(); });
            refreshSplashPreview();
        }

        if (id === 'perms') {
            const b = (sel, obj, key) => $(sel).addEventListener('change', (e) => { obj[key] = e.target.checked; persist(); });
            b('#permLocation', d.perms, 'location');
            b('#permCamera', d.perms, 'camera');
            b('#permMic', d.perms, 'mic');
            b('#permNotif', d.perms, 'notifications');
            b('#featPull', d.features, 'pullRefresh');
            b('#featDownloads', d.features, 'downloads');
            b('#featUpload', d.features, 'fileUpload');
            b('#featZoom', d.features, 'zoom');
            b('#featOffline', d.features, 'offlinePage');
            b('#featBack', d.features, 'backConfirm');
        }

        if (id === 'advanced') {
            const f = d.features;
            const b = (sel, key, pane) => $(sel).addEventListener('change', (e) => {
                f[key] = e.target.checked;
                if (pane) $(pane).style.display = e.target.checked ? 'block' : 'none';
                persist();
            });
            b('#featInjectCss', 'injectCss', '#cssPane');
            b('#featInjectJs', 'injectJs', '#jsPane');
            b('#featUA', 'customUA', '#uaPane');
            b('#featCleartext', 'cleartext');
            $('#cssInput').addEventListener('input', (e) => { d.css = e.target.value; persist(); });
            $('#jsInput').addEventListener('input', (e) => { d.js = e.target.value; persist(); });
            $('#uaInput').addEventListener('input', (e) => { d.uaSuffix = e.target.value; persist(); });
            $$('#extSeg button').forEach(btn => btn.addEventListener('click', () => {
                f.externalPolicy = btn.dataset.v;
                $$('#extSeg button').forEach(x => x.classList.toggle('active', x === btn));
                persist();
            }));
        }

        if (id === 'build') {
            $('#buildBtn').addEventListener('click', runBuild);
        }
    }

    /* ---------- build & result ---------- */

    function runBuild() {
        if (state.building) return;
        const d = state.data;
        if (!d.url) { toast('أدخل رابط الموقع أولا', 'error'); state.step = 0; renderStepper(); renderStep(); return; }
        if (!d.appName.trim()) { toast('أدخل اسم التطبيق', 'error'); state.step = 2; renderStepper(); renderStep(); return; }
        state.building = true;
        const btn = $('#buildBtn');
        btn.disabled = true; btn.style.opacity = 0.6;
        const term = $('#terminal');
        term.classList.add('show');
        term.innerHTML = '';
        $('#resultBox').classList.remove('show');
        const log = (msg, cls) => {
            const line = document.createElement('div');
            line.className = 'line ' + (cls || '');
            line.textContent = msg;
            term.appendChild(line);
            term.scrollTop = term.scrollHeight;
        };
        const cfg = JSON.parse(JSON.stringify(d));
        Studio.buildAll(cfg, log).then((result) => {
            state.built = { result, cfg };
            showResult(result, cfg);
            toast('اكتمل البناء بنجاح 🎉', 'success');
        }).catch((err) => {
            log('❌ خطأ: ' + err.message, 'warn');
            toast('حدث خطأ أثناء البناء', 'error');
        }).finally(() => {
            state.building = false;
            btn.disabled = false; btn.style.opacity = 1;
        });
    }

    function showResult(result, cfg) {
        const box = $('#resultBox');
        const slug = Gen.appSlug(cfg.appName);
        const parts = [];
        if (result.pwaZip) {
            parts.push('<div class="summary-card" style="text-align:center;">' +
                '<div style="font-size:1.9rem;margin-bottom:8px;">📲</div><h4 style="font-size:1rem;">حزمة PWA</h4>' +
                '<div class="meta" style="margin:6px 0 14px;">' + result.pwaFiles.length + ' ملف · ' + Studio.fmtBytes(result.pwaZip.length) + '</div>' +
                '<button class="btn-primary" id="dlPwa" style="width:100%;justify-content:center;">⬇️ تحميل PWA.zip</button></div>');
        }
        if (result.androidZip) {
            parts.push('<div class="summary-card" style="text-align:center;">' +
                '<div style="font-size:1.9rem;margin-bottom:8px;">🤖</div><h4 style="font-size:1rem;">مشروع أندرويد</h4>' +
                '<div class="meta" style="margin:6px 0 14px;">' + result.androidFiles.length + ' ملف · ' + Studio.fmtBytes(result.androidZip.length) + '</div>' +
                '<button class="btn-primary" id="dlAndroid" style="width:100%;justify-content:center;">⬇️ تحميل Android.zip</button></div>');
        }
        const allFiles = (result.pwaFiles || []).concat(result.androidFiles || []);
        const tree = allFiles.slice(0, 60).map(f => {
            const name = f.name || f.path;
            const size = f.data ? f.data.length : (f.bytes ? f.bytes.length : 0);
            return '<div>' + Gen.escHtml(name) + ' <span class="sz">' + Studio.fmtBytes(size) + '</span></div>';
        }).join('');

        box.innerHTML =
            '<div class="result-icon">🎉</div>' +
            '<h3>تطبيقك جاهز!</h3>' +
            '<p>هذه ملفات حقيقية تولدت الآن على جهازك. حمّلها وافحصها بنفسك.</p>' +
            '<div class="download-grid">' + parts.join('') + '</div>' +
            '<div class="guide-box"><h4>🏭 الطريق الأسهل: ابنِ APK على GitHub مجانا</h4><ol>' +
            '<li>افتح مستودع <a href="https://github.com/Alambrator100k/web2app-apk-builder" target="_blank" rel="noopener">Web2App APK Factory</a> واعمل Fork له (زر Fork أعلى الصفحة).</li>' +
            '<li>في نسختك افتح تبويب <code>Actions</code>، اختر <code>بناء APK</code> ثم اضغط <code>Run workflow</code> واملأ بيانات تطبيقك.</li>' +
            '<li>خلال دقائق حمّل ملف APK من قسم <code>Artifacts</code> أو <code>Releases</code> وثبّته على جهازك مباشرة. 🎉</li>' +
            '</ol></div>' +
            '<div class="guide-box"><h4>📲 أو للنشر على Google Play (AAB موقّع)</h4><ol>' +
            '<li>فك ضغط حزمة <code>PWA.zip</code> وارفعها على أي استضافة HTTPS (أسهلها: اسحب المجلد في <code>netlify.com/drop</code>).</li>' +
            '<li>افتح <code>pwabuilder.com</code> والصق رابط موقعك الجديد واضغط Start.</li>' +
            '<li>اختر حزمة <code>Android</code> وحمّل ملف AAB موقّعا وجاهزا للنشر.</li>' +
            '</ol></div>' +
            '<div class="guide-box"><h4>🤖 أو ابنِ APK بنفسك (تحكم كامل)</h4><ol>' +
            '<li>فك ضغط <code>Android.zip</code> وافتح المجلد في <code>Android Studio</code>.</li>' +
            '<li>انتظر مزامنة Gradle ثم اختر <code>Build &gt; Build APK(s)</code>.</li>' +
            '<li>ستجد الملف في <code>app/build/outputs/apk/debug/</code> جاهزا للتثبيت.</li>' +
            '</ol></div>' +
            '<details style="text-align:start;margin-bottom:18px;"><summary style="cursor:pointer;color:var(--text-secondary);font-size:0.88rem;">📂 عرض كل الملفات المولدة (' + allFiles.length + ')</summary>' +
            '<div class="file-tree" style="margin-top:10px;">' + tree + '</div></details>' +
            '<div class="result-actions">' +
            '<button class="btn-secondary" id="shareCfg">🔗 نسخ رابط الإعدادات</button>' +
            '<button class="btn-secondary" id="dlCfg">💾 تحميل ملف الإعدادات</button>' +
            '<button class="btn-ghost" id="rebuildBtn">🔄 إعادة البناء</button>' +
            '</div>';
        box.classList.add('show');
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        if (result.pwaZip) $('#dlPwa').addEventListener('click', () => Studio.downloadZip(result.pwaZip, slug + '-pwa.zip'));
        if (result.androidZip) $('#dlAndroid').addEventListener('click', () => Studio.downloadZip(result.androidZip, slug + '-android.zip'));
        $('#shareCfg').addEventListener('click', () => {
            const link = location.origin + location.pathname + Studio.encodeShare(cfg);
            const done = () => toast('تم نسخ رابط الإعدادات 🔗', 'success');
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(link).then(done).catch(() => prompt('انسخ الرابط:', link));
            } else prompt('انسخ الرابط:', link);
        });
        $('#dlCfg').addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = slug + '-config.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        });
        $('#rebuildBtn').addEventListener('click', runBuild);
    }

    /* ---------- step render + footer ---------- */

    function renderStep() {
        const step = state.steps[state.step];
        $('#stepContent').innerHTML = templates[step.id]();
        bind(step.id);
        const foot = $('#builderFoot');
        let html = '';
        if (state.step > 0) html += '<button class="btn-secondary" id="prevBtn">→ السابق</button>';
        html += '<span class="hint">الخطوة ' + (state.step + 1) + ' من ' + state.steps.length + '</span>';
        if (state.step < state.steps.length - 1) html += '<button class="btn-primary" id="nextBtn">التالي ←</button>';
        else html += '<span></span>';
        foot.innerHTML = html;
        const prev = $('#prevBtn'), next = $('#nextBtn');
        if (prev) prev.addEventListener('click', () => { state.step--; renderStepper(); renderStep(); });
        if (next) next.addEventListener('click', () => {
            if (validateUpTo(state.step + 1)) { state.step++; renderStepper(); renderStep(); }
        });
    }

    function persist() { Studio.saveDraft(state.data); }

    /* ---------- restore draft / share link ---------- */

    (function init() {
        const shared = location.hash.startsWith('#c=') ? Studio.decodeShare(location.hash) : null;
        const draft = shared || Studio.loadDraft();
        if (draft) {
            state.data = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), draft);
            state.data.platforms = Object.assign({}, DEFAULTS.platforms, draft.platforms);
            state.data.icon = Object.assign({}, DEFAULTS.icon, draft.icon);
            state.data.theme = Object.assign({}, DEFAULTS.theme, draft.theme);
            state.data.perms = Object.assign({}, DEFAULTS.perms, draft.perms);
            state.data.features = Object.assign({}, DEFAULTS.features, draft.features);
            if (shared) {
                history.replaceState(null, '', location.pathname);
                openBuilder();
                toast('تم تحميل إعدادات مشاركة 🔗', 'info');
            }
        }
    })();
})();
