// Exercise the installed page, including all content and the real canvas layout.
import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.ORACLE_URL || new URL('../index.html', import.meta.url).href;
let browser;
before(async () => {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio']});
});
after(async () => browser?.close());

function check(title, run) {
    test(title, async () => {
        const page = await browser.newPage({viewport: {width: 320, height: 720}, locale: 'zh-CN'});
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        try {
            await page.goto(url);
            await run(page);
            assert.deepEqual(errors, []);
        } finally {
            await page.close();
        }
    });
}

check('64 卦、384 爻、6 个掌诀和 81 个数理各有专属解读', async page => {
    const stats = await page.evaluate(() => {
        const parts = [];
        const add = (s, min) => {
            if (!s || s.length < min || /undefined|NaN|待补|TODO/.test(s)) throw Error(String(s));
            parts.push(s);
        };
        for (const gua of GUA_DATA) {
            const row = GUA_READINGS[gua.id];
            add(row.image, 75);
            for (const field of ['work', 'love', 'money', 'action']) add(row[field], 30);
            for (let i = 0; i < 6; i++) add(row.lines[i], 25);
            renderResult({benGua: gua, changingIndices: [], focus: getInterpretationFocus(gua, null, [])});
            const root = document.querySelector('#gua-interpretation');
            if (root.querySelectorAll('.yao-line-item').length !== 6 || !root.textContent.includes(row.action))
                throw Error(gua.name);
            for (let i = 0; i < 6; i++) {
                const item = root.querySelectorAll('.yao-line-item')[i].textContent;
                if (!item.includes(gua.lines[i]) || !item.includes(row.lines[i])) throw Error(gua.name + i);
            }
        }
        for (const sign of LIUREN_DATA) {
            const row = SIX_READINGS[sign.name];
            for (const field of ['image', 'work', 'love', 'money', 'lost', 'action']) add(row[field], 30);
            const reading = xiaoliuren(1, 1, LIUREN_DATA.indexOf(sign) + 1);
            renderLiurenResult(reading);
            if (!document.querySelector('#gua-interpretation').textContent.includes(row.lost)) throw Error(sign.name);
        }
        for (let i = 1; i <= 81; i++) add(WUGE_JUDGMENT[i].note, 35);
        return [parts.length, new Set(parts).size];
    });
    assert.deepEqual(stats, [821, 821]);
});

check('4,096 组变爻与旧收藏复原的主次爻解一致，含乾坤用九用六', async page => {
    const count = await page.evaluate(() => {
        let total = 0;
        for (const gua of GUA_DATA) for (let mask = 0; mask < 64; mask++) {
            const lines = guaToYaoLines(gua).map((line, i) => ({...line, changing: Boolean(mask & (1 << i))}));
            const {gua: changed, indices} = getBianGua(gua, lines);
            const focus = getInterpretationFocus(gua, changed, indices);
            const row = Readings.saved({id: gua.id, mode: 'tongqian', change: changed?.id || 0});
            if (row.reading.focus.primary !== focus.primary || row.reading.focus.secondary !== focus.secondary)
                throw Error('摘要还原有误');
            const {quotes, rule} = Readings.focusParts(gua, changed, focus);
            if (!rule || !quotes.length || quotes.length !== (focus.secondary ? 2 : 1)) throw Error('缺少焦点');
            for (const q of quotes) {
                const source = [4, 5].includes(indices.length) ? changed : gua;
                const ix = source.lines.indexOf(q.text);
                if (ix >= 0 && q.note !== GUA_READINGS[source.id].lines[ix]) throw Error('爻解错位');
                if (mask === 63 && gua.yong && (!q.note || q.text !== gua.yong)) throw Error('用爻缺失');
            }
            total++;
        }
        return total;
    });
    assert.equal(count, 4096);
});

check('七十张长图逐字验证边界和末行，导出不带姓名、出生信息及位置', async page => {
    const limits = await page.evaluate(async () => {
        const heights = [];
        const proto = CanvasRenderingContext2D.prototype;
        const draw = proto.fillText;
        const encode = HTMLCanvasElement.prototype.toBlob;
        let seen = '';
        // Keep real text measurement and drawing. Other tests download and inspect the PNG.
        proto.fillText = function (s, x, y, ...rest) {
            const width = this.measureText(s).width;
            const left = this.textAlign === 'center' ? x - width / 2 : x;
            if (left < 25 || left + width > this.canvas.width - 25 ||
                y + parseFloat(this.font) >= this.canvas.height - 25) throw Error('图片边界越界 ' + s);
            seen += s;
            return draw.call(this, s, x, y, ...rest);
        };
        HTMLCanvasElement.prototype.toBlob = function () {
            if (!seen.endsWith('仅供娱乐，请勿据此作出人生决策')) throw Error('末行未绘制');
            heights.push(this.height);
            this.width = this.height = 0;
        };
        try {
            const common = {castDate: '2026-12-22', parsed: {surname: ['诸葛']},
                chart: {place: '乌鲁木齐', longitude: 87.623, civil: '2004-08-21 20:55'}};
            for (const gua of GUA_DATA) {
                const data = GUA_READINGS[gua.id];
                seen = '';
                Journal.download('cross', {...common, benGua: gua, bianGua: GUA_DATA[(gua.id + 29) % 64]});
                if (/诸葛|乌鲁木齐|87\.623|2004-08-21|20:55/.test(seen)) throw Error('个人信息出现在图片中');
                for (const part of [data.image, data.work, data.money, data.love, data.action, ...data.lines])
                    if (!seen.includes(part)) throw Error('缺少分项 ' + gua.name);
            }
            for (const [position, sign] of LIUREN_DATA.entries()) {
                seen = '';
                Journal.download('liuren', {...common, position});
                if (!seen.includes(SIX_READINGS[sign.name].lost)) throw Error('缺少掌诀说明');
            }
            return [heights.length, Math.min(...heights), Math.max(...heights)];
        } finally {
            proto.fillText = draw;
            HTMLCanvasElement.prototype.toBlob = encode;
        }
    });
    assert.equal(limits[0], 70);
    assert.ok(limits[1] > 1200 && limits[2] < 8192);
    console.log('70 PNG layouts, height range', limits.slice(1).join('–'));
});

check('已有收藏可展开完整卦解和六爻，0.9.0 存储格式不变', async page => {
    await page.evaluate(() => localStorage.setItem('AskTheOracle:book:1', JSON.stringify([
        {mode:'lot', date:'2026-09-03', id:1, change:0}
    ])));
    await page.click('#btn-journal');
    await page.click('#journal-list > details > summary');
    await page.click('#journal-list .reading-extra > summary');
    assert.equal(await page.locator('#journal-list .yao-line-item').count(), 6);
    assert.match(await page.locator('#journal-list').innerText(), /潜龙勿用/);
    assert.equal(await page.locator('#journal-list dd').count(), 4);
});

check('1901–2100 年全部 73,049 天农历回转公历，包括闰月', async page => {
    const total = await page.evaluate(() => {
        let n = 0;
        for (let ms = Date.UTC(1901, 0, 1); ms < Date.UTC(2101, 0, 1); ms += 86400000) {
            const date = new Date(ms);
            const lunar = LunarCalendar.solarToLunar(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
            const back = LunarCalendar.lunarToSolar(lunar.lunarYear, lunar.lunarMonth, lunar.lunarDay, lunar.isLeap);
            if (Date.UTC(back.year, back.month - 1, back.day) !== ms) throw Error('回转不一致 ' + ms);
            n++;
        }
        return n;
    });
    assert.equal(total, 73049);
});
