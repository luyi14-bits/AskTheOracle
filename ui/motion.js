/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* Each painter receives the actual result and a clock from 0 to 1.
   The 600-unit canvas has its origin at the centre. Only this player owns time. */
const RitualScenes = Object.create(null);

const RitualPlayer = (() => {
    const timelines = {
        daily: [3300, [0, '星河将曙'], [.16, '日出云海'], [.46, '六爻渐成'], [.88, '今日卦成']],
        lot: [3400, [0, '摇动签筒'], [.4, '一签出筒'], [.57, '翻签'], [.78, '签文已现']],
        meihua: [2650, [0, '梅枝初绽'], [.36, '上下卦合'], [.82, '动爻已定']],
        birth: [2750, [0, '展开命卷'], [.25, '年、月、日、时'], [.8, '四柱排定']],
        name: [2500, [0, '落笔成文'], [.43, '笔画成卦'], [.78, '钤印']],
        liuren: [2550, [0, '月上起日'], [.31, '循日移宫'], [.57, '依时落位'], [.83, '掌诀已定']],
        tongqian: [4680, [0, '掷爻'], [.88, '六爻成卦']],
        jiaobei: [4680, [0, '掷杯'], [.88, '六杯已定']]
    };
    const names = {cross: 'birth', solar: 'liuren'};
    let active = null;
    const progress = document.getElementById('motion-progress');
    const panel = document.getElementById('motion');
    const stage = document.getElementById('main-stage');
    const title = document.getElementById('motion-caption');
    const skip = document.getElementById('btn-skip');
    const canvas = document.getElementById('ritual-canvas');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    function end(commit) {
        const scene = active;
        if (!scene) return;
        active = null;
        cancelAnimationFrame(scene.frame);
        panel.hidden = true;
        stage.classList.remove('playing');
        panel.removeAttribute('data-scene');
        title.textContent = '';
        canvas.width = canvas.height = 1;
        if (commit) scene.done();
    }

    function resize(scene) {
        // Cap the backing store even on high-DPI phones.
        const size = Math.max(1, Math.min(1120, Math.round(canvas.clientWidth * Math.min(2.5, window.devicePixelRatio || 1))));
        if (canvas.width !== size) canvas.width = canvas.height = size;
        scene.size = size;
    }

    function stardust(ctx, t) {
        ctx.save();
        ctx.rotate(t * .21);
        ctx.fillStyle = '#ffdd91';
        for (let i = 0; i < 84; i++) {
            const a = i * 2.39996;
            const r = 248 + (i * 37 + t * 30) % 48;
            ctx.globalAlpha = (.6 + .35 * Math.sin(i * 3.3 + t * 13)) * Math.sin((r - 248) / 48 * Math.PI);
            const d = i % 7 === 0 ? 2.2 : .95;
            ctx.beginPath();
            ctx.arc(r * Math.cos(a), r * Math.sin(a), d, 0, 2 * Math.PI);
            ctx.fill();
        }
        ctx.restore();
    }

    function render(scene, now) {
        if (scene !== active) return;
        if (document.hidden || document.getElementById('journal').open) { scene.last = null; return; }
        if (scene.last !== null) scene.time += Math.max(0, now - scene.last);
        scene.last = now;
        const t = Math.min(1, scene.time / scene.length);
        const ctx = scene.context;
        const size = scene.size;
        ctx.setTransform(size / 600, 0, 0, size / 600, size / 2, size / 2);
        ctx.clearRect(-300, -300, 600, 600);
        ctx.save();
        try {
            stardust(ctx, t);
            scene.paint(ctx, t, scene.result);
        } catch (err) {
            console.error('起卦动画绘制失败，继续显示原结果', err);
            end(true);
            return;
        } finally {
            ctx.restore();
        }
        let phase = scene.phases.length - 1;
        while (phase > 0 && t < scene.phases[phase][0]) phase--;
        const toss = scene.six && t < .88 ? Math.min(5, Math.floor(t / .88 * 6)) : -1;
        const caption = toss < 0 ? scene.phases[phase][1] :
            (scene.kind === 'tongqian' ? ['初爻','二爻','三爻','四爻','五爻','上爻'][toss] : '第' + '一二三四五六'[toss] + '杯');
        if (caption !== title.textContent) title.textContent = caption;
        progress.style.transform = 'scaleX(' + t + ')';
        if (scene.six) {
            const hits = Math.min(6, Math.max(0, Math.floor(t / .88 * 6 + .33)));
            if (hits > scene.hits) {
                scene.hits = hits;
                sound(scene.kind, hits, scene.result.yaoLines[hits - 1].changing);
            }
        } else if (phase > scene.phase) {
            scene.phase = phase;
            sound(scene.kind, phase, false);
        }
        if (t >= 1) end(true);
        else scene.frame = requestAnimationFrame(next => render(scene, next));
    }

    // Short, gently damped notes. Muting also silences already sounding notes.
    let bus;
    function mute() {
        if (bus) { bus.disconnect(); bus = null; }
    }
    function sound(kind, beat, changed) {
        try {
            const audio = ensureAudio();
            if (!audio || audio.state !== 'running') return;
            if (!bus) { bus = audio.createGain(); bus.gain.value = .048; bus.connect(audio.destination); }
            const wood = kind === 'lot' || kind === 'jiaobei';
            const pitch = wood ? [327, 401, 489, 531][beat % 4] :
                [392, 440, 523.25, 587.33, 659.25, 784, 880][beat % 7];
            const now = audio.currentTime;
            for (const ratio of (changed ? [1, 2.01, 3] : [1, 2.01])) {
                const osc = audio.createOscillator();
                const gain = audio.createGain();
                const span = (wood ? .14 : .52) / Math.sqrt(ratio);
                osc.frequency.value = pitch * ratio;
                osc.type = wood ? 'triangle' : 'sine';
                gain.gain.setValueAtTime(.0001, now);
                gain.gain.exponentialRampToValueAtTime(1 / (ratio * ratio), now + .009);
                gain.gain.exponentialRampToValueAtTime(.0001, now + span);
                osc.connect(gain).connect(bus);
                osc.start(now);
                osc.stop(now + span + .01);
            }
        } catch { /* Audio is optional. */ }
    }

    function play(key, result, done) {
        end(false);
        const kind = names[key] || key;
        const paint = RitualScenes[kind];
        const context = canvas.getContext('2d');
        if (!paint || reduced.matches || !context || !window.requestAnimationFrame) {
            done();
            return;
        }
        const [length, ...phases] = timelines[kind];
        panel.dataset.scene = kind;
        stage.classList.add('playing');
        panel.hidden = false;
        const scene = active = {
            kind, paint, result, done, length, phases, context, phase: -1,
            six: kind === 'tongqian' || kind === 'jiaobei',
            time: 0, last: null, hits: 0
        };
        resize(scene);
        window.scrollTo({top: 0});
        skip.focus({preventScroll: true});
        // Unlock Web Audio in the original click, before any asynchronous frame.
        ensureAudio();
        render(scene, performance.now());
    }

    skip.addEventListener('click', () => end(true));
    document.addEventListener('keydown', event => {
        if (active && event.key === 'Escape' && !document.querySelector('dialog[open]')) {
            event.preventDefault();
            end(true);
        }
    });
    function resume() {
        if (!active) return;
        const scene = active;
        scene.last = null;
        cancelAnimationFrame(scene.frame);
        if (!document.hidden) scene.frame = requestAnimationFrame(now => render(scene, now));
    }
    document.addEventListener('visibilitychange', resume);
    document.getElementById('journal').addEventListener('close', resume);
    window.addEventListener('resize', () => { if (active) resize(active); });
    function changeMotion(event) {
        if (event.matches) { mute(); end(true); }
    }
    if (reduced.addEventListener) reduced.addEventListener('change', changeMotion);
    else reduced.addListener(changeMotion);
    return {play, mute, cancel() { end(false); mute(); }};
})();

// An older worker can serve the preceding app.js on the first online visit.
// Refresh only an untouched page, and only once the complete replacement is cached.
document.addEventListener('DOMContentLoaded', () => {
    if (typeof presentReading === 'function' || !navigator.serviceWorker?.controller || !window.caches) return;
    const note = document.getElementById('edition-update');
    const stamp = 'asktheoracle:' + new URL('./', location.href).href + ':A0.12.0';
    let used = false;
    for (const action of ['pointerdown', 'keydown', 'input']) {
        document.addEventListener(action, () => { used = true; }, {once: true, capture: true});
    }
    const offer = async () => {
        const worker = await navigator.serviceWorker.ready;
        if (worker.active?.state === 'activating') {
            worker.active.addEventListener('statechange', check, {once:true});
            return;
        }
        if (worker.active?.state !== 'activated' || worker.active !== navigator.serviceWorker.controller) return;
        if (!(await caches.keys()).includes(stamp)) return;
        if (used || sessionStorage.getItem(stamp)) note.hidden = false;
        else {
            sessionStorage.setItem(stamp, '1');
            location.reload();
        }
    };
    const check = () => offer().catch(() => { note.hidden = false; });
    note.addEventListener('click', () => location.reload());
    navigator.serviceWorker.addEventListener('controllerchange', check, {once: true});
    check();
});
