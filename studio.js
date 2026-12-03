/* ============================================================
   Web2App Studio - Icon engine + build pipeline (browser)
   ============================================================ */
(function (root) {
    'use strict';

    const GRADIENTS = [
        ['#6c5ce7', '#a29bfe'], ['#0984e3', '#74b9ff'], ['#00b894', '#55efc4'],
        ['#e17055', '#fdcb6e'], ['#d63031', '#ff7675'], ['#e84393', '#fd79a8'],
        ['#2d3436', '#636e72'], ['#6c5ce7', '#00cec9'], ['#e17055', '#e84393'],
        ['#0984e3', '#6c5ce7'], ['#00b894', '#0984e3'], ['#f39c12', '#e74c3c']
    ];

    /* ---------- icon drawing ---------- */

    function shapePath(ctx, size, shape, pad) {
        const p = pad || 0, s = size - p * 2;
        const x = p, y = p;
        ctx.beginPath();
        if (shape === 'circle') {
            ctx.arc(size / 2, size / 2, s / 2, 0, Math.PI * 2);
        } else if (shape === 'square') {
            ctx.rect(x, y, s, s);
        } else if (shape === 'squircle') {
            const r = s * 0.38;
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + s, y, x + s, y + s, r);
            ctx.arcTo(x + s, y + s, x, y + s, r);
            ctx.arcTo(x, y + s, x, y, r);
            ctx.arcTo(x, y, x + s, y, r);
        } else { /* rounded */
            const r = s * 0.22;
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + s, y, x + s, y + s, r);
            ctx.arcTo(x + s, y + s, x, y + s, r);
            ctx.arcTo(x, y + s, x, y, r);
            ctx.arcTo(x, y, x + s, y, r);
        }
        ctx.closePath();
    }

    /**
     * Draw the app icon on a canvas.
     * iconCfg: { mode, letter, shape, c1, c2, bgType, padding(0..0.35), image(HTMLImageElement|null), textColor }
     * opts: { maskable:boolean }
     */
    function drawIcon(size, iconCfg, opts) {
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const maskable = opts && opts.maskable;
        const shape = maskable ? 'square' : (iconCfg.shape || 'rounded');

        /* background */
        shapePath(ctx, size, shape, 0);
        if (iconCfg.bgType === 'solid') {
            ctx.fillStyle = iconCfg.c1;
        } else {
            const g = ctx.createLinearGradient(0, 0, size, size);
            g.addColorStop(0, iconCfg.c1);
            g.addColorStop(1, iconCfg.c2);
            ctx.fillStyle = g;
        }
        ctx.fill();

        /* content */
        const padRatio = maskable ? 0.28 : (iconCfg.padding || 0.12);
        if (iconCfg.mode === 'upload' && iconCfg.image) {
            const inner = size * (1 - padRatio * 2);
            const img = iconCfg.image;
            const scale = Math.max(inner / img.width, inner / img.height);
            const w = img.width * scale, h = img.height * scale;
            ctx.save();
            shapePath(ctx, size, shape, 0);
            ctx.clip();
            ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
            ctx.restore();
        } else {
            const letter = (iconCfg.letter || 'A').trim().charAt(0) || 'A';
            ctx.fillStyle = iconCfg.textColor || '#ffffff';
            ctx.font = '800 ' + Math.round(size * (1 - padRatio * 2) * 0.58) + 'px Cairo, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.25)';
            ctx.shadowBlur = size * 0.03;
            ctx.shadowOffsetY = size * 0.015;
            ctx.fillText(letter, size / 2, size / 2 + size * 0.02);
        }
        return canvas;
    }

    function canvasToBytes(canvas) {
        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (!blob) return reject(new Error('toBlob failed'));
                blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)));
            }, 'image/png');
        });
    }

    /* ---------- all icon assets ---------- */

    async function renderIconAssets(iconCfg, onProgress) {
        const files = [];
        let done = 0;
        const jobs = [];
        /* PWA */
        for (const s of [72, 96, 128, 144, 152, 192, 384, 512]) {
            jobs.push({ path: 'icons/icon-' + s + '.png', size: s, maskable: false });
        }
        jobs.push({ path: 'icons/icon-maskable-192.png', size: 192, maskable: true });
        jobs.push({ path: 'icons/icon-maskable-512.png', size: 512, maskable: true });
        /* Android launcher (square + round) */
        const dens = [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]];
        for (const [d, s] of dens) {
            jobs.push({ path: 'app/src/main/res/mipmap-' + d + '/ic_launcher.png', size: s, maskable: false });
            jobs.push({ path: 'app/src/main/res/mipmap-' + d + '/ic_launcher_round.png', size: s, maskable: false, round: true });
            jobs.push({ path: 'app/src/main/res/mipmap-' + d + '/ic_launcher_foreground.png', size: Math.round(s * 2.25), maskable: true, transparent: true });
        }
        for (const job of jobs) {
            let cfg = iconCfg;
            if (job.transparent) {
                /* adaptive foreground: content on transparent bg */
                const fgCfg = Object.assign({}, iconCfg, { bgType: 'solid', c1: 'rgba(0,0,0,0)', padding: 0.22 });
                const c = document.createElement('canvas');
                c.width = job.size; c.height = job.size;
                const ctx = c.getContext('2d');
                const padRatio = 0.22;
                if (iconCfg.mode === 'upload' && iconCfg.image) {
                    const inner = job.size * (1 - padRatio * 2);
                    const img = iconCfg.image;
                    const scale = Math.max(inner / img.width, inner / img.height);
                    const w = img.width * scale, h = img.height * scale;
                    ctx.drawImage(img, (job.size - w) / 2, (job.size - h) / 2, w, h);
                } else {
                    const letter = (iconCfg.letter || 'A').trim().charAt(0) || 'A';
                    ctx.fillStyle = iconCfg.textColor || '#ffffff';
                    ctx.font = '800 ' + Math.round(job.size * (1 - padRatio * 2) * 0.58) + 'px Cairo, sans-serif';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = job.size * 0.03;
                    ctx.fillText(letter, job.size / 2, job.size / 2 + job.size * 0.02);
                }
                files.push({ path: job.path, bytes: await canvasToBytes(c) });
            } else {
                const effCfg = job.round ? Object.assign({}, iconCfg, { shape: 'circle' }) : cfg;
                const canvas = drawIcon(job.size, effCfg, { maskable: job.maskable });
                files.push({ path: job.path, bytes: await canvasToBytes(canvas) });
            }
            done++;
            if (onProgress) onProgress(done, jobs.length);
        }
        return files;
    }

    /* ---------- build pipeline ---------- */

    function fmtBytes(n) {
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        return (n / 1024 / 1024).toFixed(2) + ' MB';
    }

    /**
     * cfg: full wizard config.
     * log: function(text, cls)
     * returns { pwaZip, androidZip, pwaFiles, androidFiles, iconFiles }
     */
    async function buildAll(cfg, log) {
        const t0 = performance.now();
        log('🚀 بدء البناء: ' + cfg.appName, 'info');
        log('التحقق من الإعدادات…', 'dim');
        const pkg = W2AGen.sanitizePackageId(cfg.packageId, cfg.url);
        cfg.packageId = pkg;
        log('✔ الحزمة: ' + pkg + ' | الإصدار: ' + (cfg.versionName || '1.0.0'), 'ok');

        /* icons */
        log('توليد الأيقونات بكل المقاسات…', 'dim');
        const iconFiles = await renderIconAssets(cfg.icon, (d, t) => {
            log('  أيقونة ' + d + '/' + t, 'dim');
        });
        log('✔ تم توليد ' + iconFiles.length + ' أيقونة PNG حقيقية', 'ok');

        const result = { iconFiles, pwaZip: null, androidZip: null, pwaFiles: null, androidFiles: null };

        if (cfg.platforms.pwa) {
            log('توليد ملفات PWA (manifest + service worker + shell)…', 'dim');
            result.pwaFiles = W2AGen.generatePWA(cfg, iconFiles);
            result.pwaZip = W2AZip.createZip(result.pwaFiles.map(f => ({ name: f.name || f.path, data: f.data || f.bytes })));
            log('✔ حزمة PWA جاهزة: ' + result.pwaFiles.length + ' ملف (' + fmtBytes(result.pwaZip.length) + ')', 'ok');
        }
        if (cfg.platforms.android) {
            log('توليد مشروع أندرويد (Java + Gradle + الموارد)…', 'dim');
            result.androidFiles = W2AGen.generateAndroid(cfg, iconFiles);
            result.androidZip = W2AZip.createZip(result.androidFiles.map(f => ({ name: f.name || f.path, data: f.data || f.bytes })));
            log('✔ مشروع أندرويد جاهز: ' + result.androidFiles.length + ' ملف (' + fmtBytes(result.androidZip.length) + ')', 'ok');
        }
        const dt = Math.round(performance.now() - t0);
        log('🎉 اكتمل البناء في ' + (dt / 1000).toFixed(2) + ' ثانية', 'info');
        return result;
    }

    function downloadZip(bytes, filename) {
        const blob = new Blob([bytes], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    }

    /* ---------- share link / draft ---------- */

    function configForShare(cfg) {
        const c = JSON.parse(JSON.stringify(cfg));
        if (c.icon && c.icon.image) c.icon.image = null;
        if (c.icon && c.icon.imageDataUrl && c.icon.imageDataUrl.length > 60000) c.icon.imageDataUrl = null;
        return c;
    }

    function encodeShare(cfg) {
        const json = JSON.stringify(configForShare(cfg));
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return '#c=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function decodeShare(hash) {
        try {
            const b64 = hash.replace(/^#c=/, '').replace(/-/g, '+').replace(/_/g, '/');
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return JSON.parse(new TextDecoder().decode(bytes));
        } catch (e) { return null; }
    }

    function saveDraft(cfg) {
        try { localStorage.setItem('w2a.draft', JSON.stringify(configForShare(cfg))); } catch (e) {}
    }

    function loadDraft() {
        try { return JSON.parse(localStorage.getItem('w2a.draft') || 'null'); } catch (e) { return null; }
    }

    root.W2AStudio = {
        GRADIENTS, drawIcon, renderIconAssets, buildAll, downloadZip,
        encodeShare, decodeShare, saveDraft, loadDraft, fmtBytes
    };
})(typeof self !== 'undefined' ? self : globalThis);
