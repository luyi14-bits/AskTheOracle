// SPDX-License-Identifier: LicenseRef-MITNC-1.0
import {after, before, test} from 'node:test';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.ORACLE_URL || new URL('../index.html', import.meta.url).href;
let browser;
before(async () => {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args:['--mute-audio']});
});
after(async () => browser?.close());

function scenario(name, verify) {
    test(name, async () => {
        const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true,
            locale:'zh-CN', timezoneId:'Asia/Shanghai', reducedMotion:'no-preference'});
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
        try {
            await page.goto(url);
            await page.evaluate(() => document.fonts.ready);
            await verify(page);
            assert.deepEqual(errors, []);
        } finally {
            await page.close();
        }
    });
}

async function frame(page, name) {
    await page.locator('#motion[data-scene=' + name + '] canvas').waitFor({state:'visible', timeout:3500});
    assert.equal(await page.locator('#result').isVisible(), false);
    return page.evaluate(() => {
        const c = document.querySelector('#ritual-canvas');
        const image = c.getContext('2d').getImageData(0,0,c.width,c.height);
        let visible = 0, hash = 0;
        for (let i = 0; i < image.data.length; i += 4 * 97) {
            if (image.data[i+3]) visible++;
            hash = (Math.imul(hash, 31) + image.data[i] + 256 * image.data[i+1]) | 0;
        }
        return [visible,hash,document.documentElement.scrollWidth - innerWidth];
    });
}

for (const mode of ['daily','lot']) {
    scenario(mode + ' 先播放、再出结果，重播及跳过均不重新抽取', async p => {
        await p.click('#tab-' + mode);
        await p.evaluate(() => {
            const previous = Math.random;
            window.draws = 0;
            Math.random = () => { window.draws++; return previous(); };
        });
        await p.click('#btn-' + mode + '-cast');
        const first = await frame(p, mode);
        await p.waitForTimeout(560);
        const second = await frame(p, mode);
        assert.equal(first[2]+second[2],0);
        assert.ok(first[0] > 200 && second[0] > 200);
        assert.notEqual(first[1],second[1]);
        await p.locator('#result').waitFor({state:'visible', timeout:9000});
        const original = await p.locator('#gua-name').innerText();
        const before = await p.evaluate(() => window.draws);
        assert.equal(before, mode === 'daily' ? 0 : 1);
        await p.click('#btn-replay');
        await frame(p,mode);
        if (mode === 'daily') await p.keyboard.press('Escape');
        else await p.click('#btn-skip');
        assert.equal(await p.locator('#gua-name').innerText(), original);
        assert.equal(await p.evaluate(() => window.draws),before);
        assert.equal(await p.locator('#motion').isVisible(),false);
    });
}

scenario('六十四支签的签号、卦名和六爻与实际结果逐一相同', async p => {
    const checked = await p.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d');
        c.canvas.width = c.canvas.height = 600;
        c.translate(300,300);
        let text, bits;
        const rect = c.fillRect.bind(c);
        c.fillRect = function (x,y,w,h) {
            if (x === -22 && h === 3.8) bits.push(w === 44 ? 1 : 0);
            return rect(x,y,w,h);
        };
        const glyph = c.fillText.bind(c);
        c.fillText = function(s,...args) { text += s; return glyph(s,...args); };
        for (const benGua of GUA_DATA) {
            const yaoLines = guaToYaoLines(benGua);
            text = ''; bits = [];
            c.save();
            RitualScenes.lot(c,1,{benGua,yaoLines});
            c.restore();
            if (!text.includes('第'+benGua.id+'签') || !text.includes(benGua.name) ||
                bits.join('') !== yaoLines.map(y => y.value).join('')) throw Error(benGua.name);
        }
        return GUA_DATA.length;
    });
    assert.equal(checked,64);
});

scenario('连续切换、藏卦簿暂停与减少动态效果', async p => {
    await p.click('#tab-daily');
    await p.click('#btn-daily-cast');
    await frame(p,'daily');
    await p.click('#tab-lot');
    await p.click('#btn-lot-cast');
    await frame(p,'lot');
    await p.click('#btn-journal');
    await p.waitForTimeout(150);
    const stopped = await frame(p,'lot');
    await p.waitForTimeout(200);
    assert.deepEqual(await frame(p,'lot'), stopped);
    await p.click('#btn-close');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.locator('#result').waitFor({state:'visible',timeout:1500});
    assert.match(await p.locator('#gua-name').innerText(), /签/);
    await p.click('#tab-daily');
    assert.equal(await p.locator('#result').isVisible(), false);
    await p.click('#btn-daily-cast');
    assert.equal(await p.locator('#result').isVisible(), true);
    assert.equal(await p.locator('#btn-replay').isVisible(), false);
});

scenario('八个入口及两个子模式均绘制真实画面，跳过后得到原结果', async p => {
    await p.setViewportSize({width:320,height:640});
    for (const [tab,action] of [['tongqian','cast'],['jiaobei','jiaobei'],['meihua','meihua-time'],
        ['liuren','liuren-cast'],['liuren','liuren-solar'],['name','name-cast'],['birth','birth-cast'],['name','cross-cast']]) {
        await p.click('#tab-' + tab);
        if (action === 'liuren-cast') {
            for (const id of ['month','day','hour']) await p.fill('#input-liuren-'+id,'1');
        }
        if (action === 'liuren-solar') await p.click('#liuren-tab-solar');
        if (tab === 'name') await p.fill('#input-name','诸葛亮');
        if (action === 'cross-cast') await p.click('#btn-toggle-cross');
        if (tab === 'birth' || action === 'cross-cast') {
            for (const [id,v] of Object.entries({year:2024,month:2,day:10,hour:13}))
                await p.fill((tab === 'birth' ? '#birth-' : '#input-birth-') + id,String(v));
        }
        await p.click('#btn-' + action);
        await p.waitForTimeout(310);
        const [visible,,overflow] = await frame(p,action==='cross-cast'?'birth':tab);
        assert.ok(visible > 70,action);
        assert.equal(overflow,0);
        await p.click('#btn-skip');
        assert.ok(await p.locator('#gua-name').innerText());
        assert.equal(await p.locator('#motion').isVisible(),false);
    }
});
