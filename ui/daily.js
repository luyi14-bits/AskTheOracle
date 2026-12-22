/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 晨光入卦 | MITNC-1.0 */
RitualScenes.daily = (() => {
    const tau = Math.PI * 2;
    const clamp = x => Math.min(1, Math.max(0, x));
    function ease(t, start, end) {
        const x = clamp((t - start) / (end - start));
        return x * x * (3 - 2 * x);
    }
    function stops(gradient, pairs) {
        for (const [at, color] of pairs) gradient.addColorStop(at, color);
        return gradient;
    }
    function circle(ctx, x, y, r, fill, stroke, width = 1) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    }
    function glow(ctx, x, y, r, color) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, color);
        light.addColorStop(1, 'transparent');
        circle(ctx, x, y, r, light);
    }

    // 固定取样使皴纹和星点随时间连续，也不消耗起卦用的随机序列。
    const noise = n => {
        const x = Math.sin(n * 17.41 + 3.7) * 2352.13;
        return x - Math.floor(x);
    };
    const ridges = [
        [[-260,-46],[-207,-39],[-181,-70],[-166,-49],[-136,-113],[-112,-60],[-100,-73],[-61,1],[-40,-23],[-12,14],[22,-3],[34,5],[60,-41],[78,-28],[101,-68],[116,-53],[156,-105],[180,-62],[204,-81],[252,-30]],
        [[-258,-77],[-227,-54],[-199,-115],[-184,-100],[-169,-123],[-156,-67],[-136,-37],[-126,-54],[-110,-17],[-97,-29],[-73,24],[-41,42],[1,49],[40,36],[72,10],[84,-23],[95,-18],[120,-46],[129,-29],[147,-71],[155,-59],[180,-115],[192,-90],[207,-114],[222,-72],[257,-96]],
        [[-265,-20],[-222,-59],[-202,-34],[-182,-72],[-167,-64],[-157,-19],[-142,-7],[-130,-12],[-112,19],[-98,16],[-77,41],[-45,64],[0,70],[59,53],[103,18],[113,27],[145,-23],[168,-9],[190,-53],[205,-30],[229,-69],[260,-35]],
        [[-264,-29],[-246,-48],[-223,-27],[-190,40],[-163,20],[-127,66],[-100,79],[-70,84],[40,97],[90,86],[123,66],[151,36],[163,38],[180,2],[191,9],[220,-32],[249,-21]]
    ];
    // 根据山脊高程构造轮廓和朝阳面的折皴，静态路径只建立一次。
    let art;
    function prepare() {
        const mountains = ridges.map((points, layer) => {
            const edge = new Path2D();
            const facets = new Path2D();
            const veins = new Path2D();
            edge.moveTo(...points[0]);
            for (let i = 1; i < points.length; i++) {
                const [x0, y0] = points[i - 1];
                const [x1, y1] = points[i];
                const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3.5);
                const light = x0 * (y1 - y0) < 0;
                for (let j = 1; j <= steps; j++) {
                    const a = j / steps;
                    const seed = layer * 752 + i * 33 + j;
                    const x = x0 + a * (x1 - x0) + (noise(seed) - .5) * 3;
                    const y = y0 + a * (y1 - y0) + (noise(seed + 99) - .5) * 6;
                    edge.lineTo(x, y);
                    if (light && j % 2) {
                        const h = 12 + noise(seed + 4) * 53;
                        const lean = Math.sign(x0) * h * .28;
                        facets.moveTo(x, y);
                        facets.lineTo(x + lean * .85, y + h * .64);
                        facets.lineTo(x - 4 + lean * 1.4, y + h);
                        facets.lineTo(x - 3 + lean * .4, y + h * .36);
                        facets.closePath();
                        veins.moveTo(x, y + 3);
                        veins.lineTo(x + lean * .6, y + h * .45);
                    }
                }
            }
            const body = new Path2D(edge);
            body.lineTo(265, 260); body.lineTo(-265, 260); body.closePath();
            return {edge, body, facets, veins};
        });
        const cloud = new Path2D('M-9 5C29 3 30-13 59-9C57-31 83-34 89-20C100-51 149-42 139-14C134 1 108-2 112-16C115-24 126-22 125-15C141-29 111-38 102-18C94 4 128 18 170-1C142 33 79-4 41 5Q15 10-9 5Z');
        return {mountains, cloud};
    }
    function sky(ctx, t, dawn, sunY) {
        ctx.fillStyle = stops(ctx.createLinearGradient(0,-240,0,95),
            [[0,'#020d23'],[.66,'#0b3452'],[1,'#55879b']]);
        ctx.fillRect(-250,-250,500,505);
        ctx.save();
        ctx.globalAlpha *= dawn;
        ctx.fillStyle = stops(ctx.createLinearGradient(0,-240,0,66),
            [[0,'#092144'],[.29,'#195873'],[.52,'#649398'],[.75,'#f7b372'],[1,'#ffd598']]);
        ctx.fillRect(-250,-250,500,325);
        ctx.restore();
        for (let i = 0; i < 110; i++) {
            const x = noise(19 + i * 2) * 492 - 246;
            const y = 20 - noise(i * 2) * 276;
            const size = .4 + noise(i + 89) * 1.2;
            ctx.save();
            ctx.globalAlpha *= (.6 + .4 * Math.sin(i + t * 16)) * (1 - dawn * .92);
            circle(ctx, x, y, size, '#ffedbc');
            if (i % 11 === 0) {
                ctx.fillStyle = '#fbe0a3';
                ctx.fillRect(x - 4, y - .4, 8, .8);
                ctx.fillRect(x - .4, y - 5, .8, 10);
            }
            ctx.restore();
        }
        ctx.save();
        ctx.translate(0, sunY);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= .06 + .94 * dawn;
        glow(ctx, 0, 0, 219, '#ff9a528a');
        glow(ctx, 0, 0, 108, '#ff9c65ca');
        ctx.rotate(t * .21);
        ctx.globalAlpha *= .68;
        for (let j = 0; j < 32; j++) {
            ctx.rotate(tau / 32);
            const h = 112 + noise(j) * 165;
            ctx.fillStyle = stops(ctx.createLinearGradient(0,-55,0,-h),[[0,'#ffde9270'],[1,'#ffc77500']]);
            ctx.beginPath();
            ctx.moveTo(0,-49);
            ctx.lineTo(-h * .043,-h);
            ctx.lineTo(h * .043,-h);
            ctx.fill();
        }
        ctx.restore();
        const sun = stops(ctx.createLinearGradient(0,sunY - 59,0,sunY + 61),
            [[0,'#ffffde'],[.28,'#ffed9b'],[.73,'#ffac59'],[1,'#f15f37']]);
        circle(ctx,0,sunY,61,sun,'#fff5bf',2.4);
        circle(ctx,0,sunY,68,null,'#ffe698b0',.9);
        circle(ctx,0,sunY,75,null,'#fff1b263',.8);
    }
    function mountains(ctx, t, dawn) {
        const pigments = [['#335777','#9bb4ae'],['#104461','#599294'],['#08344f','#277178'],['#031a34','#105367']];
        for (let i = 0; i < 4; i++) {
            const {body, edge, facets, veins} = art.mountains[i];
            const [top, bottom] = pigments[i];
            ctx.save();
            ctx.translate(0, (i + 1) * (1 - ease(t, .02, .74)) * 3);
            ctx.fillStyle = stops(ctx.createLinearGradient(0,-108 + i * 22,0,79),
                [[0,top],[1,bottom]]);
            ctx.fill(body);
            ctx.save();
            ctx.clip(body);
            ctx.fillStyle = '#b3f6ec35';
            ctx.fill(facets);
            ctx.strokeStyle = '#fcda9078';
            ctx.lineWidth = .7;
            ctx.stroke(veins);
            ctx.restore();
            ctx.strokeStyle = i === 3 ? '#ffe2a6' : '#ffe3a5c7';
            ctx.lineWidth = .6 + i * .21;
            ctx.stroke(edge);
            if (i < 3) {
                ctx.translate(0, 26 + i * 18);
                ctx.scale(1,.22);
                glow(ctx, -38 + t * 64, 0, 276, '#ffeab9b0');
            }
            ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha *= Math.pow(1 - dawn, 1.7);
        ctx.fillStyle = stops(ctx.createLinearGradient(0,-180,0,100),
            [[0,'#03152600'],[.34,'#031526c4'],[1,'#0d25489e']]);
        ctx.fillRect(-260,-183,520,443);
        ctx.restore();
    }
    function lake(ctx, t, dawn) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-74,78); ctx.bezierCurveTo(-66,93,-149,90,-196,123);
        ctx.lineTo(-240,260);ctx.lineTo(240,260);ctx.lineTo(220,120);
        ctx.bezierCurveTo(140,86,112,99,73,78);ctx.closePath();
        ctx.fillStyle = stops(ctx.createLinearGradient(0,78,0,253),
            [[0,'#65a8b8'],[.4,'#15617d'],[1,'#06152f']]);
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#051932';
        ctx.save(); ctx.globalAlpha *= .75 * (1 - dawn);
        ctx.fillRect(-250,76,500,180);
        ctx.restore();
        ctx.lineCap = 'round';
        for (let i = 0; i < 100; i++) {
            const z = noise(i + 108);
            const y = 79 + z * 166;
            const x = (noise(i + 6) - .5) * 460 + Math.cos(t * 11 + i) * 5;
            ctx.fillStyle = i % 3 ? '#8ce2ee46' : '#0937559e';
            ctx.fillRect(x, y, 4 + z * 48, .5 + z * 1.3);
        }
        ctx.globalAlpha *= dawn;
        glow(ctx, 0, 72, 114, '#ffcc68f2');
        for (let i = 0; i < 58; i++) {
            const p = i / 58;
            const y = 79 + p * p * 167;
            const x = (noise(i) - .5) * (94 * p + 21) + Math.sin(i + t * 18) * 6;
            const width = 8 + (42 + 8 * Math.sin(i + t * 15)) * (1 - p * .68);
            ctx.fillStyle = i % 2 ? '#ffb34d9e' : '#ffedacdd';
            ctx.fillRect(x - width / 2, y, width, .7 + p * 1.5);
        }
        ctx.restore();
    }
    function cloud(ctx, x, y, scale, side, shade) {
        ctx.save();
        ctx.translate(x, y); ctx.scale(scale * side,scale);
        ctx.fillStyle = shade;
        ctx.strokeStyle = '#ffe4aaaf';ctx.lineWidth = 1.2;
        ctx.fill(art.cloud);ctx.stroke(art.cloud);
        ctx.beginPath();
        ctx.moveTo(18,12);ctx.bezierCurveTo(86,-5,128,45,187,-8);
        ctx.moveTo(52,14);ctx.bezierCurveTo(90,16,138,59,195,-9);
        ctx.stroke();
        ctx.restore();
    }
    function crane(ctx, x, y, size, flap) {
        ctx.save(); ctx.translate(x,y); ctx.scale(size,size);ctx.rotate(-.18);
        ctx.lineWidth = 1.4; ctx.strokeStyle = '#172e37';
        ctx.beginPath();ctx.moveTo(-4,1);ctx.lineTo(-37,11);
        ctx.moveTo(-3,1);ctx.lineTo(-37,8);ctx.stroke();
        for (const side of [-1,1]) {
            const tip = Math.cos(flap + side * .42) * 26 - 11;
            ctx.save();
            ctx.transform(1,0,0,tip / -32,side * 3,0);
            ctx.fillStyle = side > 0 ? '#fffbe2' : '#c4cdd0';
            ctx.beginPath();ctx.moveTo(-10,4);
            ctx.quadraticCurveTo(-9,-9,-29,-29);
            ctx.quadraticCurveTo(-4,-26,6,0);ctx.fill();
            ctx.fillStyle = '#132a35';
            ctx.beginPath();ctx.moveTo(-17,-16);
            ctx.lineTo(-31,-31);ctx.lineTo(-19,-23);ctx.lineTo(-24,-31);
            ctx.lineTo(-16,-23);ctx.lineTo(-18,-28);ctx.lineTo(-12,-23);ctx.fill();
            ctx.restore();
        }
        ctx.fillStyle = '#fffbe3';
        ctx.beginPath();ctx.moveTo(-23,4);ctx.quadraticCurveTo(-4,-6,9,-2);
        ctx.lineTo(24,-7);ctx.lineTo(26,-4);ctx.quadraticCurveTo(0,6,-23,4);ctx.fill();
        circle(ctx,25,-6,2.5,'#a73124');
        ctx.fillStyle='#f7bd62';ctx.fillRect(27,-7,10,1.5);
        ctx.restore();
    }
    function seal(ctx, t, result) {
        const phase = ease(t,.385,.555);
        if (!phase) return;
        ctx.save();
        ctx.globalAlpha *= phase;
        ctx.scale(.82 + .18 * phase, .82 + .18 * phase);
        const orb = stops(ctx.createRadialGradient(0,0,24,0,0,133),
            [[0,'#05172efc'],[.72,'#072138f7'],[.93,'#09273ded'],[1,'#103750da']]);
        circle(ctx,0,0,130,orb,'#efc57c',1.8);
        circle(ctx,0,0,123,null,'#f9d6858f',1);
        ctx.save();
        ctx.rotate((1 - phase) * -1.4);
        for (let i = 0; i < 64; i++) {
            ctx.rotate(tau / 64);
            ctx.fillStyle = i % 8 ? '#f9d79185' : '#ffedb4';
            ctx.fillRect(-.8,-129,1.6,i % 8 ? 3 : 7);
        }
        ctx.restore();
        for (let i = 0; i < 6; i++) {
            const start = .43 + .068 * i;
            const progress = ease(t, start, start + .105);
            if (!progress) continue;
            const y = 65 - i * 26;
            const gap = result.yaoLines[i].type === 'yin' ? 13 : 0;
            const w = 77 * progress;
            const gold = stops(ctx.createLinearGradient(0,y-7,0,y+7),
                [[0,'#fff9d5'],[.45,'#ffe4a1'],[1,'#dd9a45']]);
            const flicker = Math.sin(progress * Math.PI);
            for (const side of [-1,1]) {
                const edge = side * (gap + w * (77 - gap) / 77);
                const span = edge - side * gap;
                ctx.fillStyle = '#a7602f'; ctx.fillRect(side * gap,y - 6,span,15);
                ctx.fillStyle = gold; ctx.fillRect(side * gap,y - 7,span,14);
                ctx.fillStyle = '#fffed7'; ctx.fillRect(side * gap,y - 7,span,1.5);
                if (flicker > .001) {
                    ctx.save();ctx.globalAlpha *= flicker;
                    glow(ctx,edge,y,39,'#ffb832');
                    circle(ctx,edge,y,5,'#ffffe2');
                    for (let k = 0; k < 8; k++) {
                        const angle = k * 2.4 + i;
                        const distance = 9 + 33 * noise(k) * progress;
                        circle(ctx,edge + Math.cos(angle)*distance,y + Math.sin(angle)*distance,1.7,'#ffdc7c');
                    }
                    ctx.restore();
                }
            }
        }
        const finish = ease(t, .785, .895);
        if (finish) {
            ctx.globalAlpha *= finish;
            ctx.translate(0, 170 + 13 * (1 - finish));
            ctx.save();
            ctx.scale(1, .36);
            const shade = stops(ctx.createRadialGradient(0,0,40,0,0,145),
                [[0,'#03152b'],[.4,'#04162af7'],[1,'#05162a00']]);
            circle(ctx,0,0,145,shade);
            ctx.restore();
            ctx.fillStyle='#ffebae';ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.font='bold 36px "KaiTi","STKaiti",serif';
            ctx.fillText(result.benGua.name,0,2,192);
        }
        ctx.restore();
    }
    return function daily(ctx,t,result) {
        if (!art) art = prepare();
        const dawn = ease(t,.035,.43);
        const sunY = 113 - 275 * ease(t,0,.63);
        ctx.save();
        ctx.beginPath();ctx.arc(0,0,243,0,tau);ctx.clip();
        sky(ctx,t,dawn,sunY);
        mountains(ctx,t,dawn);
        lake(ctx,t,dawn);
        cloud(ctx,-97+t*43,-99,.85,-1,'#77a1a94f');
        cloud(ctx,50+t*31,-130,1,1,'#5c9baf70');
        cloud(ctx,-66-t*46,73,1.1,-1,'#114461');
        cloud(ctx,98-t*28,90,1.1,1,'#164e67');
        cloud(ctx,-35-t*11,144,1.3,-1,'#0b334b');
        cloud(ctx,36+t*5,151,1.3,1,'#0e3148');
        const flight = Math.min(t * 1.57,1);
        crane(ctx,-268 + 568*flight, -67 - 92*flight + Math.sin(12*t)*8, .97, t*25+2.3);
        crane(ctx,-328 + 572*flight, -42 - 102*flight + Math.sin(13*t)*7, .65, t*27+3);
        seal(ctx,t,result);
        ctx.restore();
        circle(ctx,0,0,243,null,'#f4ce8e',2.4);
        circle(ctx,0,0,248,null,'#edc67c91');
    };
})();
