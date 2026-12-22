/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 梅花、命盘、姓名与六宫动画 */
(() => {
    'use strict';
    const tau = Math.PI * 2;
    const clamp = n => Math.max(0, Math.min(1, n));
    function ease(t, a, b) {
        const p = clamp((t - a) / (b - a));
        return p * p * (3 - 2 * p);
    }
    // 固定的纹理采样，逐帧重绘不会闪动或消耗起卦的随机序列。
    const noise = i => Math.abs(Math.sin(i * 817.29 + 13) * 43758.54) % 1;
    function gradient(g, stops) {
        stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
        return g;
    }
    function disk(c, x, y, r, fill, stroke, width = 1) {
        c.beginPath();
        c.arc(x, y, r, 0, tau);
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
    }
    function mist(c, x, y, r, color) {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, color.slice(0, 7) + '00');
        disk(c, x, y, r, g);
    }
    function glyph(c, value, x, y, size, color, weight = 600) {
        c.fillStyle = color;
        c.font = weight + ' ' + size + 'px KaiTi, STKaiti, "Songti SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(value, x, y);
    }
    function frame(c, shape, fill, edge, width = 1) {
        if (fill) { c.fillStyle = fill; c.fill(shape); }
        if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(shape); }
    }
    function seal(c, x, y, text, time) {
        if (!time) return;
        c.save();
        c.translate(x, y);
        c.rotate(-.07);
        const s = 1 + .95 * (1 - time) ** 3 - .065 * Math.sin(time * Math.PI);
        c.scale(s, s);
        c.globalAlpha *= time;
        c.fillStyle = '#a93326';
        c.fillRect(-16, -28, 32, 56);
        c.lineWidth = 1.3;
        c.strokeStyle = '#ffe4b5';
        c.strokeRect(-13, -25, 26, 50);
        glyph(c, text[0], 0, -10, 21, '#ffe4b5');
        glyph(c, text[1], 0, 12, 21, '#ffe4b5');
        c.restore();
    }

    // 梅枝逐节抽出。枝、花、爻分别走自己的时间线。
    const twigs = [
        [0, 13, [[-201,119],[-187,72],[-157,42],[-149,-24],[-124,-54],[-133,-113],[-108,-158],[-110,-202]]],
        [.08, 7, [[-156,41],[-205,14],[-211,-23],[-237,-49]]],
        [.10, 5, [[-150,-5],[-178,-43],[-177,-91],[-206,-116]]],
        [.12, 8, [[-127,-54],[-86,-104],[-45,-119],[-22,-168],[8,-189],[34,-225]]],
        [.18, 4, [[-45,-119],[-7,-128],[27,-157]]],
        [.18, 4, [[-112,-154],[-67,-166],[-57,-211]]],
        [.05, 10, [[202,-123],[181,-79],[188,-25],[151,18],[164,75],[130,108],[108,173]]],
        [.11, 5, [[188,-25],[138,-45],[121,-79],[91,-101]]],
        [.14, 6, [[152,18],[196,37],[213,85]]],
        [.18, 4, [[130,108],[90,121],[65,163]]]
    ];
    const twigFlowers = [
        [-195,67,26],[-161,27,14],[-205,10,19],[-229,-46,13],[-151,-24,23],[-174,-70,17],
        [-203,-111,13],[-122,-64,15],[-130,-111,29],[-109,-159,20],[-108,-198,12],
        [-81,-124,17],[-56,-138,11],[-38,-151,22],[-9,-178,16],[-63,-187,19],
        [15,-150,15],[30,-219,12],[183,-76,18],[187,-27,26],[152,14,19],[159,72,28],
        [132,105,14],[199,42,20],[126,-79,16],[91,-102,11],[100,138,23],[99,174,12]
    ];
    const petal = new Path2D('M0 0 C-8 -4 -21 -23 -5 -28 Q0 -30 3 -26 C18 -30 18 -9 0 0Z');
    function blossom(c, x, y, radius, angle, p) {
        if (!p) return;
        c.save();
        c.translate(x, y);
        const s = radius * p / 30;
        c.scale(s, s);
        c.rotate(angle + (1 - p) * .8);
        const paint = gradient(c.createLinearGradient(0, -28, 0, 0), ['#ffc5ab','#eb6260','#922034']);
        for (let j = 0; j < 5; j++) {
            c.rotate(tau / 5);
            frame(c, petal, paint, '#ffdfa9', .9);
            c.fillStyle = '#ffe4b678';
            c.fillRect(-.4, -21, .8, 15);
        }
        disk(c, 0, 0, 5.5, '#951e35');
        for (let j = 0; j < 9; j++) {
            c.rotate(tau / 9);
            c.fillStyle = '#ffcd80';
            c.fillRect(-.55, -10, 1.1, 8);
            disk(c, 0, -9.5, 1.6, '#fff8be');
        }
        c.restore();
    }
    RitualScenes.meihua = (c, t, result) => {
        mist(c, 0, -14, 252, '#306b7a85');
        disk(c, 0, -22, 136, '#061c2dbb', '#ad885480', 1.3);
        c.lineCap = 'round';
        for (const [start, w, points] of twigs) {
            const length = ease(t, start, start + .29) * (points.length - 1);
            for (let i = 0; i < length; i++) {
                const [x, y] = points[i], [a, b] = points[i + 1];
                const k = Math.min(1, length - i);
                const edge = w * (1 - i / points.length);
                const segment = new Path2D();
                segment.moveTo(x, y);
                segment.quadraticCurveTo(x + (a - x) * k * .37 - 4 * k, y + (b - y) * k * .55, x + (a - x) * k, y + (b - y) * k);
                frame(c, segment, null, '#dfa46e', edge + 1.5);
                frame(c, segment, null, '#472734', edge);
            }
        }
        twigFlowers.forEach(([x, y, r], i) => {
            const start = .09 + .19 * clamp((100 - y) / 300) + noise(i) * .09;
            blossom(c, x, y, r, i * 3.8, ease(t, start, start + .15));
        });
        for (let j = 0; j < 12; j++) {
            const p = (t - .18 - noise(j) * .41) / .61;
            if (p <= 0 || p >= 1) continue;
            c.save();
            c.globalAlpha *= Math.sin(Math.PI * p);
            c.translate((j % 2 ? -1 : 1) * (156 + 34 * Math.sin(j + p * 6)), -158 + 342 * p);
            c.rotate(j + p * 8);
            c.scale(.41 * Math.cos(p * 13), .42);
            frame(c, petal, '#ff8e83');
            c.restore();
        }
        // 上卦排在编码前三位，每个三爻组各自从下往上。
        const bits = result.benGua.binary;
        const gold = gradient(c.createLinearGradient(-76,0,76,0), ['#cb8845','#fff1b3','#e9b064']);
        for (let i = 0; i < 6; i++) {
            const start = .34 + i * .066;
            const p = ease(t, start, start + .12);
            const y = 65 - i * 32 - (i >= 3 ? 9 : 0);
            const gap = bits[(i + 3) % 6] === '1' ? 0 : 10;
            const w = 75 * p;
            if (w <= gap) continue;
            c.fillStyle = gold;
            c.fillRect(-w, y - 7, w - gap, 14);
            c.fillRect(gap, y - 7, w - gap, 14);
            if (p < 1) for (const sign of [-1, 1]) mist(c, w * sign, y, 24, '#fff6ceea');
            if (result.dongYao === i + 1) {
                const r = 7 * ease(t,.73,.84);
                disk(c, 91, y, r, '#ff664d', '#ffdc9a');
                if (r > 0 && r < 7) disk(c, 91, y, 2*r, null, '#ffae79aa');
            }
        }
        c.globalAlpha *= ease(t, .67, .86);
        glyph(c, result.benGua.name, 0, 125, 39, '#fff1cf');
    };

    // 展卷时两轴沿水平方向离开，纸面及纹理固定在卷内，不拉伸文字。
    const brocade = new Path2D('M0 -8 8 0 0 8 -8 0Z M0 -4 4 0 0 4 -4 0Z');
    const cloud = new Path2D('M0 0h49c18 0 18-18 7-18-9 0-8 11-2 11h8m-29 1c-9-5-1-18 6-11 1-16 27-20 30 0 15-5 22 17 5 17h-5m22 0h31m-80 7h60');
    function roller(c, x) {
        c.save();
        c.translate(x,0);
        const metal = gradient(c.createLinearGradient(-12,0,12,0), ['#935726','#fff4b1','#e4ac57','#784220','#ecb762']);
        c.fillStyle = gradient(c.createLinearGradient(-10,0,10,0), ['#0c363d','#53afa3','#176065','#07202d']);
        c.fillRect(-10,-143,20,286);
        for (const k of [-1,1]) {
            c.fillStyle = metal;
            c.fillRect(-7, k * 153 - 9, 14, 18);
            c.fillRect(-13, k * 140 - 7, 26, 14);
            c.fillRect(-10, k * 125 - 2, 20, 4);
            c.fillRect(-9, k * 162 - 3, 18, 6);
        }
        c.restore();
    }
    RitualScenes.birth = (c,t,result) => {
        const unfold = ease(t,.02,.43);
        const half = 10 + 177 * unfold;
        const pillars = result.chart.pillars;
        mist(c,0,0,269,'#ddaf6475');
        c.save();
        c.beginPath();
        c.rect(-half,-130,2*half,260);
        c.clip();
        c.fillStyle = gradient(c.createLinearGradient(0,-130,0,130),['#143b49','#1c5659','#0d3240']);
        c.fillRect(-half,-130,half*2,260);
        for (let i = -10; i <= 10; i++) {
            for (const side of [-1,1]) {
                c.save();
                c.translate(i * 18, side * 118);
                frame(c,brocade,null,'#dfb774',.85);
                c.restore();
            }
        }
        c.fillStyle = gradient(c.createLinearGradient(-half,0,half,0), ['#b28244','#f1d99b','#feefc0','#f1d99b','#ba9254']);
        c.fillRect(-half,-107,half*2,214);
        c.fillStyle = '#964d2628';
        for (let n = 1; n <= 190; n++) c.fillRect(noise(n) * 370 - 185, noise(n + 100) * 213 - 106, noise(n + 17) * 13, .8);
        c.strokeStyle = '#996139a6';
        c.lineWidth = 1;
        c.strokeRect(-169,-99,338,198);
        for (let i = 0; i < 4; i++) {
            const x = (i - 1.5) * 80;
            if (i) c.fillRect(x-40,-94,1.4,188);
            const start = .23 + i * .119;
            const f = ease(t, start, start + .13);
            if (i === 2) {
                c.fillStyle = '#267d6d30';
                c.fillRect(x-39,-98,78,196);
            }
            c.save();
            c.globalAlpha *= f;
            glyph(c,'年月日时'[i] + '柱', x, -69, 25,'#89422d');
            c.fillStyle = '#87442d99';
            c.fillRect(x-24,-48,48,1.1);
            for (let j = 0; j < 2; j++) {
                c.save();
                const p = ease(t,start + j*.065,start + j*.065 + .14);
                c.globalAlpha *= p;
                glyph(c,pillars[i].text[j],x,-7 + 65*j - 14*(1-p),55, i===2 ? '#075f54' : '#1e323a');
                c.restore();
            }
            c.restore();
        }
        c.restore();
        roller(c,-half);
        roller(c,half);
        for (const sign of [-1,1]) {
            c.save();
            c.globalAlpha *= unfold;
            c.translate(sign * (88 + 34 * unfold),sign * 163);
            c.scale(-sign * 1.2,-sign * 1.2);
            frame(c,cloud,null,'#f4d597ac',1.3);
            c.restore();
        }
        seal(c,143,131,'天问',ease(t,.77,.9));
    };

    // 毛笔的笔锋走椭圆，飞白和墨点沿切线散开；不绘制姓名。
    function inkPoint(p) {
        const a = p * 5.98 - .63;
        const r = 148 + 4 * Math.sin(8 * a) + 7 * Math.cos(4 * a);
        return [Math.cos(a) * r, Math.sin(a) * r * .97];
    }
    const tip = new Path2D('M0 0 C16 -11 -28 -19 -12 -56 L11 -56 Q22 -30 0 0Z');
    function brush(c,x,y,p) {
        c.save();
        c.translate(x,y);
        c.rotate(.46 + .38 * p);
        const gilt = gradient(c.createLinearGradient(-12,0,12,0),['#874825','#ffe5a2','#c68c44','#6b3a21']);
        c.fillStyle = gradient(c.createLinearGradient(-9,0,9,0),['#481b17','#b74c35','#5c1b16','#250f0e']);
        c.fillRect(-9,-227,18,165);
        c.fillStyle = gilt;
        for (const y of [-226,-215,-88,-83,-72]) c.fillRect(-10,y,20,4);
        c.fillRect(-13,-71,26,16);
        frame(c,tip,gradient(c.createLinearGradient(0,-56,0,0),['#fff3d0','#b2a489','#213241','#111f26']),'#543628',1);
        c.restore();
    }
    RitualScenes.name = (c,t,result) => {
        c.save();
        const q = ease(t,0,.16);
        c.scale(.86 + .14*q,.86 + .14*q);
        const paper = gradient(c.createRadialGradient(-36,-30,8,0,0,220),['#fff0c9','#f3ddad','#ddbe83','#9b6a3b']);
        disk(c,0,0,216,paper,'#eac07a',3);
        disk(c,0,0,208,null,'#896635',1.3);
        disk(c,0,0,202,null,'#b08b4e',.9);
        c.fillStyle='#79542320';
        for (let i=1;i<=240;i++) {
            const r = 199 * Math.sqrt(noise(i));
            c.fillRect(Math.cos(i)*r,Math.sin(i)*r,noise(i+3)*9,.75);
        }
        for (const side of [-1,1]) {
            c.save();
            c.rotate(side*.45);
            c.translate(-67,side*175);
            c.scale(1.1,side*.7);
            frame(c,cloud,null,'#8b612a9e',1.6);
            c.restore();
        }
        const p = 1 - (1-clamp((t-.04)/.52))**1.6;
        c.lineCap='round';
        c.lineJoin='round';
        const n = 140;
        for (let j = 0; j < n * p; j++) {
            const f = j/n;
            const [x,y] = inkPoint(f);
            const [u,v] = inkPoint(Math.min(p,(j+1)/n));
            const width = 5 + 21 * (1-f)**.7 + 8 * Math.sin(Math.PI*f*2) ** 2;
            c.lineWidth = width + noise(j)*3;
            c.strokeStyle = '#132635';
            c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
            const s = 1 + (width/2 + noise(j+1)*4)/148;
            c.lineWidth = 1 + noise(j);
            c.strokeStyle='#1524359e';
            c.beginPath(); c.moveTo(s*x,s*y); c.lineTo(s*u,s*v); c.stroke();
            if (j % 6===0) {
                const z = s + .12 * noise(j+12);
                disk(c,x*z,y*z,noise(j+3)*3+.8,'#1d2e34cf');
            }
        }
        if (t<.62) {
            c.save();
            c.globalAlpha *= (1 - ease(t,.52,.62));
            const [x,y]=inkPoint(p);
            // 笔杆在纸张边缘出画时柔和裁切。
            c.beginPath(); c.arc(0,0,253,0,tau); c.clip();
            brush(c,x,y,p);
            c.restore();
        }
        c.save();
        c.globalAlpha *= ease(t,.39,.61);
        glyph(c, result.benGua.name, 0, -32, 52, '#102737');
        c.fillStyle='#aa673f';
        c.fillRect(-64,7,128,1.8);
        c.globalAlpha *= ease(t,.53,.74);
        glyph(c,result.strokes.totalStrokes+' 画',0,48,34,'#713a28');
        c.restore();
        seal(c,111,100,'天问',ease(t,.7,.83));
        c.restore();
    };

    // 从大安起，沿六宫顺时针数。整圈数也保留，不能只在两个落点间插值。
    const palaces = ['大安','留连','速喜','赤口','小吉','空亡'];
    const point = (i,r) => [r * Math.sin(i * tau/6), -r * Math.cos(i * tau/6)];
    RitualScenes.liuren = (c,t,result) => {
        const counts = [result.month - 1, result.day - 1, result.hour - 1];
        const phase = Math.min(2, Math.max(0, Math.floor((t-.05)/.26)));
        const start = .05 + phase * .26;
        const p = ease(t,start,start+.20);
        const pos = result.steps[phase].idx + counts[phase]*p;
        const landed = result.steps[phase+1];
        const pulse = ease(t,start+.16,start+.22);
        const gold = '#efc37e';
        mist(c,0,0,250,'#23626c99');
        disk(c,0,0,220,null,'#e0bb795c',1.2);
        disk(c,0,0,178,null,'#e4b36c99',2);
        disk(c,0,0,112,'#061826e6','#dfa96099',1.5);
        disk(c,0,0,102,null,'#b2814a85');
        c.save();
        c.rotate(.43*t);
        for (let i=0;i<72;i++) {
            c.rotate(tau/72);
            c.fillStyle = i%6===0 ? gold : '#d2b17b95';
            c.fillRect(-1.2,-206,2.4,i%6===0 ? 12 : 5);
        }
        c.restore();
        c.lineJoin = 'round';
        for (let n=0;n<2;n++) {
            const tri=new Path2D();
            tri.moveTo(...point(n,178));
            tri.lineTo(...point(n + 2,178));
            tri.lineTo(...point(n + 4,178));
            tri.closePath();
            frame(c,tri,null,'#91d9ce5c',1.6);
        }
        for (let i=0;i<6;i++) {
            const [x,y] = point(i,178);
            const dist = Math.abs((pos-i+60+3)%6-3);
            const light = Math.max(0,1-dist) * (.36 + .64 * pulse);
            c.save();
            c.translate(x,y);
            const scale = (.9 + .1*ease(t,0,.14)) * (1+.1*light);
            c.scale(scale,scale);
            if (light) mist(c,0,0,69,'#ffcb7986');
            const color = light>.55 ? '#ffdf99' : '#aac4c2';
            disk(c,0,0,43,light>.55 ? '#764127' : '#102b3a',color,2);
            disk(c,0,0,38,null,light>.55 ? '#fad9a0aa' : '#619d9c95');
            glyph(c,palaces[i],0,2,27,color);
            if (i===landed.idx && pulse>0 && pulse<1) {
                c.globalAlpha *= 1-pulse;
                disk(c,0,0,46+20*pulse,null,'#ffdc77',3);
            }
            c.restore();
        }
        c.save();
        c.lineCap = 'round';
        for (let i=0; i<23; i++) {
            const alpha = (i+1)/23;
            const a = (pos - 1.25 * (1-alpha)) * tau/6 - tau/4;
            c.strokeStyle = '#fff0b5';
            c.globalAlpha = alpha*.88;
            c.lineWidth=alpha*5;
            c.beginPath();
            c.arc(0,0,125,a-.066,a);
            c.stroke();
        }
        c.restore();
        const [x,y] = point(pos,125);
        mist(c,x,y,24,'#fabe4d');
        disk(c,x,y,5.5,'#fff7d6');
        c.save();
        c.rotate(pos*tau/6);
        frame(c,new Path2D('M0 -139 -8 -113 0 -118 8 -113Z'),'#ffe9a9');
        c.restore();
        const done = t>=.83;
        glyph(c,done ? '落宫' : ['月上','日上','时上'][phase],0,-44,26,'#98d1c5');
        c.fillStyle = gold;
        c.fillRect(-40,-18,80,1.5);
        // 高日数会在半秒中经过近三十个宫位。盘心只显示输入与实际落点，避免急闪。
        const input = [result.month + '月', result.day + '日', '子丑寅卯辰巳午未申酉戌亥'[result.hour-1] + '时'];
        const title = p < .92 ? input[phase] : landed.name;
        glyph(c,done ? result.result.name : title,0,24,48,'#ffdda1');
    };
})();
