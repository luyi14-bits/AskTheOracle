/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 灵签 | MITNC-1.0 */
RitualScenes.lot = (() => {
    const tau = 2 * Math.PI;
    const phase = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const smooth = x => x * x * (3 - 2 * x);
    const gold = ['#693515', '#c68b3d', '#fff5c6', '#e8b665', '#ffc777', '#a9682b', '#633211', '#dca453'];
    const lacquer = ['#260e18', '#801e1e', '#db5030', '#ac261b', '#7b1716', '#510c12', '#290d1b', '#7c2623'];
    const bamboo = ['#85451f', '#db9950', '#ffdd8d', '#efbe71', '#cb8140', '#824020'];

    function gradient(c, x, y, w, h, stops) {
        const g = c.createLinearGradient(x, y, w, h);
        stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
        return g;
    }

    function paint(c, path, fill, stroke, width = 1) {
        if (fill) { c.fillStyle = fill; c.fill(path); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
    }

    function oval(c, x, y, rx, ry, fill, stroke, width) {
        const p = new Path2D();
        p.ellipse(x, y, rx, ry, 0, 0, tau);
        paint(c, p, fill, stroke, width);
    }

    function glow(c, x, y, radius, color) {
        const g = c.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(255,173,48,0)');
        c.fillStyle = g;
        c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Perspective bands are two elliptical edges sharing the cylinder's axis.
    function band(c, r, top, depth, height, fill, stroke) {
        const p = new Path2D();
        p.ellipse(0, top, r, depth, 0, Math.PI, 0, true);
        p.ellipse(0, top + height, r, depth, 0, 0, Math.PI);
        p.closePath();
        paint(c, p, fill, stroke, 1.4);
    }

    const body = new Path2D('M-96 -38L-80 167C-79 199 79 199 80 167L96 -38C96 2 -96 2 -96 -38Z');
    const plaque = new Path2D('M0 9C10 21 24 17 27 30Q28 36 36 36L35 116Q27 117 25 125Q23 132 0 140Q-23 132 -25 125Q-27 117 -35 116L-36 36Q-28 36 -27 30C-24 17 -10 21 0 9Z');
    const curl = new Path2D('M-34 98C-64 92 -50 67 -67 67C-86 65 -80 89 -69 83C-61 79 -71 73 -73 78M-45 91C-57 88 -65 102 -72 95M-61 105C-52 97 -44 111 -37 105M-37 54C-52 54 -48 37 -59 36C-71 35 -68 53 -58 49M-38 70L-52 56Q-65 61 -78 42M-36 111Q-60 125 -73 115');
    const glint = new Path2D('M-15 0Q-1.8 -1.8 0 -18Q1.8 -1.8 15 0Q1.8 1.8 0 18Q-1.8 1.8 -15 0');

    function caseFront(c, swing) {
        const gilt = gradient(c, -98, 0, 98, 0, gold);
        paint(c, body, gradient(c, -96, 0, 96, 0, lacquer), '#58232b', 2);
        c.save();
        c.clip(body);
        for (let i = -9; i <= 9; i++) {
            const x = 97 * Math.sin(i * .16);
            const seam = new Path2D();
            seam.moveTo(x, -25);
            seam.lineTo(x * .83, 174);
            paint(c, seam, null, i % 2 ? '#ffad5935' : '#32051350', 1.2);
        }
        const streak = -52 + 36 * swing;
        c.fillStyle = gradient(c, streak - 18, 0, streak + 20, 0, ['#ffbb7100', '#ffc48545', '#ffbb7100']);
        c.fillRect(-96, -25, 192, 210);
        // Symmetric gilt clouds and incised fan of rays on the curved face.
        for (const sign of [-1, 1]) {
            c.save();
            c.scale(sign, 1);
            paint(c, curl, null, '#ffcc72bc', 1.9);
            for (let i = 0; i < 4; i++) {
                const p = new Path2D();
                p.moveTo(32, 42 + i * 3);
                p.lineTo(70 - i * 6, 8 + i * 3);
                paint(c, p, null, '#f0aa568a', 1.5);
            }
            c.restore();
        }
        c.restore();

        for (const [r,y,d,h] of [[94,-11,30,4],[84,127,24,4],[84,139,24,10],[83,159,23,10]]) {
            band(c, r, y, d, h, gilt, '#682711');
        }
        band(c, 82, 149, 24, 7, '#32111a');
        band(c, 98, -38, 31, 20, gradient(c, -98, 0, 98, 0, ['#1d0d16', '#811914', '#bc4224', '#591a1a', '#280d16']));
        band(c, 99, -27, 30, 9, gilt, '#733613');
        band(c, 100, -40, 30, 7, gilt, '#ffdb89');
        paint(c, plaque, gradient(c,-35,0,35,0,['#5b1718','#992117','#450f16']), gilt, 4);
        c.save();
        c.translate(0, 74);
        c.scale(.89, .93);
        c.translate(0, -74);
        paint(c, plaque, null, '#ffdf95', 1.3);
        c.restore();
        c.fillStyle = '#ffe69e';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '45px TianwenBrush, KaiTi, STKaiti, serif';
        c.fillText('灵', 0, 56);
        c.fillText('签', 0, 99);
    }

    function stick(c, x, y, tilt, length, w, opacity) {
        c.save();
        c.translate(x, y);
        c.rotate(tilt);
        c.globalAlpha *= opacity;
        const wood = new Path2D();
        wood.roundRect(-w / 2, -length, w, length + 38, 4);
        paint(c, wood, gradient(c, -w / 2, 0, w / 2, 0, bamboo), '#693318', 1.5);
        c.clip(wood);
        c.fillStyle = gradient(c, -w / 2, 0, w / 2, 0, ['#78170e', '#ff7650', '#ce311b', '#771714']);
        c.fillRect(-w / 2, -length, w, 29);
        c.fillStyle = '#ffdf94';
        for (const d of [4, 23, 27]) c.fillRect(-w / 2, -length + d, w, 1.7);
        c.fillStyle = '#8e48284d';
        c.fillRect(-w * .27, 33 - length, 1.5, length);
        c.fillRect(w * .26, 40 - length, 1, length);
        c.fillStyle = gradient(c, 0, -length + 28, 0, 0, ['#55180400', '#54210b38', '#210b0ec9']);
        c.fillRect(-w / 2, -length + 29, w, length);
        c.restore();
    }

    // The upper row pivots behind the rim. Each stick lags the shake by a different amount.
    function bundle(c, t, shake, theta) {
        oval(c, 0, -40, 100, 30, gradient(c,-98,0,98,0,gold), '#ffdf98', 1.6);
        oval(c, 0, -39, 90, 23, '#2a0c0a', '#593018', 2);
        c.save();
        const opening = new Path2D('M-90 -40Q-90 -10 0 -12Q90 -10 90 -40L220 -300H-220Z');
        c.clip(opening);
        for (let i = 0; i < 16; i++) {
            const rear = i < 9;
            const j = rear ? i - 4 : i - 12;
            const offset = theta - i * .53;
            const wobble = Math.sin(offset) * shake;
            const x = j * (rear ? 18 : 22);
            const h = (rear ? 134 : 106) + 17 * Math.sin(i * 7.9) +
                13 * shake * Math.abs(Math.sin(offset)) + 20 * Math.sin(phase(t,.42,.59) * Math.PI);
            stick(c, x, rear ? -38 : -27, .0038 * x + wobble * .09 + .045 * Math.cos(i * 3.3), h, rear ? 21 : 24, rear ? .86 : 1);
        }
        c.restore();
    }

    const blade = new Path2D('M-53 -198L-35 -222H35L53 -198V199Q53 221 33 221H-33Q-53 221 -53 199Z');
    const inset = new Path2D('M-42 -131H42V183Q28 183 28 201H-28Q-28 183 -42 183Z');
    function ticket(c, a, result, t) {
        const gua = result.benGua;
        const face = Math.cos(a);
        const side = Math.sin(a);
        c.save();
        c.scale(Math.max(.02, Math.abs(face)), 1);
        c.save();
        c.translate(9 * side / Math.max(.02, Math.abs(face)), 2);
        paint(c, blade, gradient(c,0,-222,0,221,['#ca5729','#863820','#9f532d','#68321c']), '#653415', 2);
        c.restore();
        paint(c, blade, gradient(c, -53, 0, 53, 0, ['#a6612f','#e5ac5e','#ffe7a5','#ffe9ac','#edbd72','#bf7e39']), '#ffdc85', 2);
        c.save();
        c.clip(blade);
        for (let i = 0; i < 30; i++) {
            const x = -52 + ((i * 39.78) % 104);
            const y = 170 * Math.cos(i * 3.44);
            const grain = new Path2D();
            grain.moveTo(x, y - 135);
            grain.quadraticCurveTo(x + Math.sin(i) * 6, y, x + 1, y + 128);
            paint(c, grain, null, i % 2 ? '#b76c221c' : '#fff6cb60', .5 + (i % 4) * .35);
        }
        c.fillStyle = gradient(c, -53, 0, 53, 0, lacquer);
        c.fillRect(-54, -224, 108, 81);
        c.fillStyle = '#ffd489';
        c.fillRect(-54, -155, 108, 4);
        c.fillRect(-54, -149, 108, 1.5);
        c.fillRect(-54, -211, 108, 2);
        if (face > 0) {
            paint(c, inset, '#fff3bf3d', '#995019', 1.6);
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillStyle = '#fff1bc';
            c.font = 'bold 29px KaiTi, STKaiti, serif';
            c.fillText('第' + gua.id + '签', 0, -181, 92);
            c.fillStyle = '#8c3418';
            // Use the same bottom-up order as the finished reading.
            if (result.yaoLines.length === 6) {
                for (let i = 0; i < 6; i++) {
                    const y = -92 - 6 * i;
                    const yang = result.yaoLines[i].type === 'yang';
                    c.fillRect(-22, y, yang ? 44 : 18, 3.8);
                    if (!yang) c.fillRect(4, y, 18, 3.8);
                }
            }
            const glyphs = [...gua.name];
            const step = glyphs.length === 4 ? 50 : 61;
            c.font = 'bold ' + (glyphs.length === 4 ? 44 : 52) + 'px KaiTi, STKaiti, serif';
            c.fillStyle = '#321a0c';
            glyphs.forEach((glyph, i) => c.fillText(glyph, 0, 21 + (i - (glyphs.length - 1) / 2) * step));
            const seal = smooth(phase(t, .72, .82));
            c.save();
            c.globalAlpha *= seal;
            c.translate(0, 159);
            c.rotate(-.055);
            c.scale(1.5 - .5 * seal, 1.5 - .5 * seal);
            c.fillStyle = '#ac221b';
            c.fillRect(-22, -22, 44, 44);
            c.strokeStyle = '#ffd891';
            c.lineWidth = 1.5;
            c.strokeRect(-18.5, -18.5, 37, 37);
            c.font = '33px TianwenBrush, KaiTi, STKaiti, serif';
            c.fillStyle = '#ffe2a5';
            c.fillText('易', 0, 1);
            c.restore();
        } else {
            c.fillStyle = '#8b2815';
            c.fillRect(-6, -123, 12, 282);
            c.fillStyle = '#ffe0a2';
            c.fillRect(-2, -117, 4, 270);
        }
        const shine = -370 + 760 * phase(t,.655,.825);
        c.fillStyle = gradient(c,0,shine - 102,60,shine + 73,['#fff5cf00','#fff8da99','#fff5cf00']);
        c.fillRect(-54,-224,108,450);
        c.restore();
        c.restore();
    }

    function sparks(c, t) {
        const progress = phase(t,.42,.84);
        if (!progress || progress === 1) return;
        c.save();
        for (let i = 0; i < 32; i++) {
            const angle = i * 2.39996;
            const distance = 35 + (1 - (1 - progress) ** 2) * (100 + 85 * (.5 + .5 * Math.cos(i * 8)));
            const x = distance * Math.cos(angle);
            const y = distance * Math.sin(angle) - 60 + 65 * progress * progress;
            c.save();
            c.translate(x, y);
            c.rotate(progress * 2 + angle);
            const k = .08 + (i % 5 === 0 ? .36 : .08);
            c.scale(k, k);
            c.globalAlpha *= Math.sin(Math.PI * progress) * (.65 + .35 * Math.sin(i * 3 + t * 18));
            paint(c, glint, '#ffe4a5');
            c.restore();
        }
        c.restore();
    }

    return function drawLot(c, t, result) {
        const shake = smooth(phase(t, .015, .09)) * (1 - smooth(phase(t,.34,.425)));
        const theta = tau * (5.4 * t + 5 * t * t);
        const swing = Math.sin(theta) * shake;
        const flick = Math.sin(phase(t, .335, .475) * tau);
        const exit = smooth(phase(t, .414, .65));
        const rise = phase(t, .4, .557);
        const drop = phase(t, .557, .771);
        const zoom = smooth(phase(t, .55, .785));
        const flip = smooth(phase(t, .494, .76));
        const light = Math.sin(phase(t, .44, .875) * Math.PI);
        const bank = .162 * swing;
        const y = 9 + 12 * Math.cos(theta * 2) * shake + 14 * flick;
        const cupZoom = 1 - exit * .5;
        const pose = ctx => {
            ctx.translate(15 * swing, y + 92);
            ctx.rotate(bank);
            ctx.translate(0, -92);
        };
        const vessel = front => {
            if (exit === 1) return;
            c.save();
            c.globalAlpha *= 1 - smooth(phase(t,.488,.62));
            pose(c);
            c.translate(0, 155 * exit);
            c.scale(cupZoom, cupZoom);
            if (front) caseFront(c, swing);
            else bundle(c, t, shake, theta);
            c.restore();
        };

        glow(c,0,0,271,'rgba(249,171,48,' + (.16 + .42 * light) + ')');
        vessel(false);
        sparks(c, t);
        c.save();
        pose(c);
        // The drawn stick clears the lip before it turns towards the viewer.
        const lift = -67 * (1 - (1 - rise) ** 2) + 89 * drop * drop;
        const settle = phase(t,.771,1);
        c.translate(47 * Math.sin(phase(t,.412,.766) * Math.PI), -31 + lift + 8 * Math.sin(settle * 9) * Math.exp(-5 * settle));
        c.rotate(-.08 * shake * Math.sin(theta - 1.4) - .41 * Math.sin(flip * Math.PI));
        const scale = .682 + .318 * zoom;
        c.scale(scale, scale);
        ticket(c, 1.96 + (tau - 1.96) * flip, result, t);
        c.restore();
        vessel(true);
        const gleam = Math.sin(phase(t,.75,.93) * Math.PI);
        if (gleam > .001) {
            c.save();
            c.translate(48, -192);
            c.scale(gleam * 1.2, gleam * 1.2);
            glow(c, 0, 0, 42, '#fff8b7cb');
            paint(c, glint, '#fff2c8');
            c.restore();
        }
    };
})();
