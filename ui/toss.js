/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 铜钱与筊杯。给定六次落面，按抛物线、短促回弹和滚转角逐帧投影。 */
(() => {
    const tau = Math.PI * 2;
    const clamp = x => Math.min(1, Math.max(0, x));
    const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
    const gold = ['#8a4b22', '#fff2bb', '#e5aa51', '#8f4f23', '#f6cf75'];
    const lacquer = ['#541512', '#a11f18', '#ed5540', '#b63b20', '#671411'];
    function gradient(c, x, y, x2, y2, colors) {
        const g = c.createLinearGradient(x, y, x2, y2);
        colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
        return g;
    }
    function outline(c, points, fill, stroke, width = 1) {
        c.beginPath();
        for (const p of points) c.lineTo(...p);
        c.closePath();
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
    }
    function oval(c, x, y, rx, ry, fill, stroke, width = 1) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, tau);
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
    }

    // Local face coordinates rotate about the horizontal axis, then the camera axis.
    function project(angle, roll) {
        const a = Math.cos(angle), b = Math.sin(angle);
        const m = Math.cos(roll), n = Math.sin(roll);
        return (x, y, z = 0) => {
            const depth = y * b + z * a;
            const s = 560 / (560 - depth);
            const h = y * a - z * b;
            return [(x * m - h * n) * s, (h * m + x * n) * s];
        };
    }
    const rim = Array.from({length: 56}, (_, i) => [Math.cos(tau * i / 56), Math.sin(tau * i / 56)]);
    const square = [[-1,-1],[1,-1],[1,1],[-1,1]];
    function coin(c, angle, roll) {
        const p = project(angle, roll);
        const face = Math.cos(angle) > 0 ? 1 : -1;
        const ring = (r, z) => rim.map(([x,y]) => p(x*r, y*r, z * face));
        const hole = (r, z) => square.map(([x,y]) => p(x*r, y*r, z * face));
        const shine = gradient(c,-47,-36,50,41,gold);
        const edge = gradient(c,-54,0,54,0,['#4f2510','#a46938','#623310','#fde093','#80512a']);
        for (let z = -5; z < 5; z += 1.5) outline(c,ring(54,z),edge);
        outline(c,ring(54,5),shine,'#ffe5a1',1.6);
        if (Math.abs(Math.cos(angle)) < .08) return;
        const base = face > 0 ? ['#6b3512','#ae682d','#592707'] : ['#89531e','#da9949','#874523'];
        outline(c,ring(47,5.3),gradient(c,-30,-40,35,48,base),'#794315',2);
        outline(c,ring(43,5.6),null,'#ffdb86',1.5);
        outline(c,hole(18,6),null,'#602e12',6);
        outline(c,hole(18,6),null,shine,4);
        outline(c,hole(13.8,6),'#0a1922','#ffe8a5',1.7);
        outline(c,hole(12,2),'#071827','#8f5627',1.8);
        for (let j = 0; j < 4; j++) {
            const x = Math.cos(j*tau/4), y = Math.sin(j*tau/4);
            const mark = (u,v) => p(u*x-v*y,u*y+v*x,6.4*face);
            if (face > 0) {
                // Raised, angular key-fret ornaments.
                const path = [[23,-12],[35,-12],[35,9],[26,9],[26,-3],[31,-3],[31,4]];
                c.beginPath(); path.forEach(q=>c.lineTo(...mark(...q)));
                c.strokeStyle = '#572707'; c.lineWidth = 6; c.stroke();
                c.strokeStyle = '#ffdf8d'; c.lineWidth = 3; c.stroke();
            } else {
                const star = [[21,0],[27,-3],[30,-12],[33,-3],[39,0],[33,3],[30,12],[27,3]];
                outline(c,star.map(q=>mark(...q)),shine,'#723509');
            }
        }
    }

    // The rim encloses a crescent. Nested contours give the rounded side a raised crown.
    function cup(c, angle, roll) {
        const p = project(angle,roll);
        const face = Math.cos(angle) > 0 ? 1 : -1;
        const shape = Array.from({length: 50}, (_,i) => {
            const u = i / 50 * tau;
            return [94*Math.cos(u), 29*Math.sin(u) + 49*Math.cos(u)**2 - 19];
        });
        const contour = (scale,z) => shape.map(([x,y])=>p(x*scale,y*scale,z));
        const paint = gradient(c,-60,-34,40,40,lacquer);
        for(let i=-7;i<9;i+=2) outline(c,contour(1,face*i),paint,'#7a2518',.8);
        outline(c,contour(1,face*9),paint,'#ffd17d',2);
        if (Math.abs(Math.cos(angle)) < .08) return;
        if (face < 0) {
            outline(c,contour(.94,-9),gradient(c,-13,-36,6,47,['#93422b','#ffb56c','#eb7843','#b94723']),'#641912',2);
            for(let j=-2;j<=2;j++) {
                c.beginPath();
                for(let i=-70;i<=70;i+=5) c.lineTo(...p(i, j*6 + i*i/180 - 17, -9.4));
                c.strokeStyle='#93341a55';c.lineWidth=1.1;c.stroke();
            }
            outline(c,[[0,-35],[13,-19],[0,-3],[-13,-19]].map(([x,y])=>p(x,y,-10)),'#9c3521','#ffe2a4',1.5);
        } else {
            for (let i=0; i<12; i++) {
                const h = i/12;
                const arch = shape.map(([x,y])=>p(x*(1-h*.44),y*(1-h*.83)-h*15,9+20*Math.sin(h*tau/4)));
                outline(c,arch,'rgba(255,107,65,.090)');
            }
            c.beginPath();
            for(let x=-50;x<=38;x+=4)c.lineTo(...p(x,x*x/180-31,19));
            c.strokeStyle='#ffe8be99';c.lineWidth=2.6;c.stroke();
        }
    }

    function impact(c,x,y,f) {
        if (f < 0 || f > 1) return;
        c.save();
        c.globalAlpha *= 1-f;
        oval(c,x,y,35+48*f,11+18*f,null,'#ffd17c',2);
        for(let i=0;i<14;i++){
            const a=tau*i/14, r=35+f*(42+i%3*8);
            oval(c,x+r*Math.cos(a),y+r*.6*Math.sin(a)-42*f*(1-f),1.9,1.9,'#fff1bc');
        }
        c.restore();
    }
    function paint(c,t,result) {
        const cups = result.cups;
        const step = Math.min(6, t / .88 * 6);
        const n = Math.min(5, Math.floor(step));
        const phase = step - n;
        const lines = result.yaoLines;
        const ending = smooth((t - .835) / .113);
        const light = c.createRadialGradient(0,-22,2,0,-30,255);
        light.addColorStop(0,'#19455b');light.addColorStop(.74,'#09283b');light.addColorStop(1,'#041425');
        oval(c,0,0,250,250,light,'#e8c68e',1.4);
        oval(c,0,0,243,243,null,'#b3825066');
        c.save();
        c.beginPath();c.arc(0,0,242,0,tau);c.clip();
        c.globalAlpha=1-ending;
        oval(c,0,-24,221,75,'#0a1c29ae','#efcf8a6b',1.5);
        oval(c,0,-24,210,67,null,'#efcf8a40');
        const count = cups ? 2 : 3;
        for (let j=0;j<count;j++) {
            const q=clamp((phase - j*.043)/.66);
            const rebound=clamp((phase-.66-j*.043)/.20);
            const z=4*q*(1-q)*(114+j%2*18)+4*rebound*(1-rebound)*13;
            const x=(j-(count-1)/2)*(cups?200:130);
            const y=-32 + (j===1&&!cups?16:0);
            const side = cups ? (cups[n].type==='xiaobei' || (cups[n].type==='shengbei' && j===1)) : lines[n].coins[j];
            const last=side?Math.PI:0;
            const from=n===0 ? 0 : (cups ?
                (cups[n-1].type==='xiaobei'||(cups[n-1].type==='shengbei'&&j===1)) :
                lines[n-1].coins[j]) ? Math.PI : 0;
            const angle = from + (last-from+tau*(j%2===0?2:-2))*q + .43 + Math.sin(rebound*tau)*.16*(1-rebound);
            const roll=(j-(count-1)/2)*.17 + Math.sin(q*Math.PI)*Math.cos(n*1.5+j*3.6)*.48;
            oval(c,x,y+26, (cups?77:48)+z*.07, 16+z*.08, 'rgba(0,5,12,'+(.55-z/340)+')');
            impact(c,x,y+22,(phase-.66-j*.043)/.24);
            c.save(); c.translate(x+Math.sin(q*Math.PI)*(j-1)*6,y-z);
            const scale=1+z/1100; c.scale(scale,scale);
            if(cups) cup(c,angle,roll); else coin(c,angle,roll);
            c.restore();
        }
        if (cups && phase>.7) {
            c.globalAlpha *= smooth((phase-.7)/.14);
            c.textAlign='center';c.font='bold 25px KaiTi, STKaiti, serif';c.fillStyle='#ffe0a3';
            c.fillText(cups[n].label,0,-145);
        }
        c.restore();
        c.save();
        c.translate(0,124-144*ending);c.scale(1+ending*.53,1+ending*.53);
        for(let i=0;i<6;i++) {
            const m=smooth((step-i-.70)/.24);
            const y=40-i*16;
            if(m<1) {
                c.fillStyle='#8aa7ac52';c.fillRect(-62,y-1,124,2);
            }
            if(m===0) continue;
            c.fillStyle=gradient(c,-64,y,64,y,['#db993f','#fff5cb','#efc179']);
            const w=m*65;
            if(lines[i].type==='yang') c.fillRect(-w,y-5,2*w,10);
            else {c.fillRect(-w,y-5,w*.84,10);c.fillRect(w*.16,y-5,w*.84,10);}
            if(lines[i].changing) oval(c,78,y,3.5,3.5,'#ff896b');
        }
        c.restore();
        if(ending>0) {
            c.globalAlpha=ending;c.textAlign='center';c.font='bold 40px KaiTi, STKaiti, serif';
            c.fillStyle='#ffe6a8';c.fillText(result.benGua.name,0,139);
        }
    }
    RitualScenes.jiaobei = RitualScenes.tongqian = paint;
})();
