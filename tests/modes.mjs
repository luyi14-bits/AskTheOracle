// Run with Node.js 20+, Playwright and Chromium: node --test tests/modes.mjs
// ORACLE_URL may point at a served release. The default exercises the offline ZIP layout.
import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.ORACLE_URL || new URL('../index.html', import.meta.url).href;
let browser;

before(async () => {
    browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || undefined,
        args: ['--mute-audio']
    });
});
after(async () => browser?.close());

function scenario(title, run, width = 360) {
    test(title, async () => {
        const context = await browser.newContext({
            viewport: {width, height: 800},
            hasTouch: width < 600,
            isMobile: width < 600,
            locale: 'zh-CN'
        });
        try {
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('console', msg => {
                if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) {
                    errors.push(msg.text());
                }
            });
            page.on('requestfailed', request => {
                if (['script', 'stylesheet', 'image'].includes(request.resourceType())) {
                    errors.push(request.url() + ' ' + request.failure()?.errorText);
                }
            });
            page.setDefaultTimeout(5000);
            await page.goto(url, {timeout: process.env.ORACLE_URL ? 20000 : 5000});
            try {
                await run(page);
            } catch (error) {
                if (errors.length) error.message += '\n' + errors.join('\n');
                throw error;
            }
            assert.deepEqual(errors, [], '脚本错误、资源加载失败或 CSP 拦截');
        } finally {
            await context.close();
        }
    });
}

async function fill(page, prefix, fields) {
    for (const [id, value] of Object.entries(fields)) {
        await page.locator('#' + prefix + id).fill(String(value));
    }
}

async function result(page) {
    await page.locator('#result').waitFor({state: 'visible', timeout: 10000});
    const name = (await page.locator('#gua-name').innerText()).trim();
    const text = (await page.locator('#gua-interpretation').innerText()).trim();
    assert.ok(name && text.length > 15, '有标题和实质解读');
    assert.doesNotMatch(name + text, /undefined|NaN|\[object Object\]/);
    const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, '页面横向溢出 ' + overflow + 'px');
    return {name, text};
}

async function reset(page) {
    await page.locator('#btn-reset').click();
    assert.equal(await page.locator('#result').isVisible(), false);
    assert.equal(await page.locator('#gua-display .yao, #gua-display .jiaobei-result, ' +
        '#gua-display .meihua-trigram, #gua-display .liuren-palm').count(), 0);
}

async function share(page) {
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#btn-share').click()
    ]);
    const image = await readFile(await download.path());
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(image.length > 1024);
    return download.suggestedFilename();
}

for (const [title, tab, button, lines] of [
    ['铜钱掷爻', 'tongqian', 'btn-cast', '.yao'],
    ['掷筊问杯', 'jiaobei', 'btn-jiaobei', '.jiaobei-result']
]) {
    scenario(title + '完成六次后显示白话、爻辞和解读焦点', async page => {
        await page.click('#tab-' + tab);
        await page.click('#' + button);
        const {text} = await result(page);
        assert.match(text, /卦辞/);
        assert.match(text, /解读焦点/);
        assert.equal(await page.locator('#gua-display ' + lines).count(), 6);
        assert.equal(await page.locator('#gua-interpretation .yao-line-item').count(), 6);
        assert.ok((await page.locator('.plain-card').first().innerText()).trim().length > 10);
        assert.ok(await page.locator('#' + button).isEnabled());
        await page.click('#tab-name');
        await page.click('#tab-' + tab);
        assert.equal((await result(page)).text, text);
        assert.equal(await page.locator('#gua-display ' + lines).count(), 6);
        await reset(page);
    });
}

scenario('梅花易数拒绝小数，乾卦初爻动变天风姤，切回不丢解读', async page => {
    await page.click('#tab-meihua');
    await fill(page, 'input-num', {1: 1, 2: 1, 3: 1.5});
    await page.click('#btn-meihua-cast');
    assert.equal(await page.locator('#result').isVisible(), false);
    await fill(page, 'input-num', {3: 1});
    await page.click('#btn-meihua-cast');
    const got = await result(page);
    assert.match(got.name, /乾为天/);
    assert.match(got.text, /互卦/);
    assert.match(got.text, /天风姤/);
    assert.match(got.text, /初九/);
    assert.match(got.text, /体用生克/);
    assert.equal(await page.locator('.wuge-row').count(), 0);
    await page.click('#tab-name');
    assert.equal(await page.locator('#result').isVisible(), false);
    await page.click('#tab-meihua');
    assert.deepEqual(await result(page), got);
    assert.equal(await page.locator('#gua-display .meihua-trigram').count(), 2);
    await reset(page);
}, 1280);

scenario('姓名起卦含复姓、五格与三才，切回后可清空', async page => {
    await page.click('#tab-name');
    await page.fill('#input-name', '诸葛亮');
    await page.click('#btn-name-cast');
    const got = await result(page);
    assert.match(got.text, /命名评价/);
    assert.match(got.text, /五格姓名学/);
    assert.equal(await page.locator('.wuge-row').count(), 5);
    for (const label of ['天格', '人格', '地格', '总格', '外格', '三才']) {
        assert.ok(got.text.includes(label), label);
    }
    await page.click('#tab-tongqian');
    await page.click('#tab-name');
    assert.deepEqual(await result(page), got);
    await reset(page);
});

const springFestival = {year: 2024, month: 2, day: 10, hour: 13};

scenario('交叉分析按生辰换算农历，分享当前卦而非上次姓名卦', async page => {
    await page.click('#tab-name');
    await page.fill('#input-name', '诸葛亮');
    await page.click('#btn-name-cast');
    const first = await result(page);
    await page.click('#btn-toggle-cross');
    await fill(page, 'input-birth-', springFestival);
    await page.click('#btn-cross-cast');
    const got = await result(page);
    assert.notEqual(got.name, first.name);
    assert.match(got.text, /农历2024年1月1日/);
    assert.ok(await page.locator('.cross-fate-card').isVisible());
    assert.equal(await page.locator('.wuge-row').count(), 5);
    const filename = await share(page);
    assert.ok(filename.includes(got.name.split(' ')[0]), filename);
    await reset(page);
}, 1280);

scenario('独立生辰起卦拒绝不存在的日期，春节可单独推算', async page => {
    await page.click('#tab-birth');
    await fill(page, 'birth-', {...springFestival, day: 30});
    await page.click('#btn-birth-cast');
    assert.equal(await page.locator('#result').isVisible(), false);
    await fill(page, 'birth-', {day: 10});
    await page.click('#btn-birth-cast');
    const got = await result(page);
    assert.match(got.text, /农历/);
    assert.match(got.text, /卦辞/);
    await reset(page);
    await page.check('input[name=calendar][value=lunar]');
    await fill(page, 'birth-', {year: 2024, month: 1, day: 1, hour: 13});
    await page.click('#btn-birth-cast');
    assert.equal((await result(page)).name, got.name, '同一时刻的农历、公历起卦一致');
    await reset(page);
});

scenario('小六壬农历正月初一子时为大安，切回其他模式清除掌图', async page => {
    await page.click('#tab-liuren');
    await fill(page, 'input-liuren-', {month: 1, day: 1, hour: 1});
    await page.click('#btn-liuren-cast');
    const got = await result(page);
    assert.equal(got.name, '大安');
    assert.match(got.text, /推算过程/);
    assert.equal(await page.locator('.liuren-dot').count(), 6);
    await page.click('#tab-tongqian');
    assert.equal(await page.locator('.liuren-palm').count(), 0);
    await page.click('#tab-liuren');
    assert.deepEqual(await result(page), got);
    await reset(page);
});

scenario('小六壬保留公历分钟，闰日选项正确，13:30 归未时', async page => {
    await page.click('#tab-liuren');
    await page.click('#liuren-tab-solar');
    for (const [key, value] of Object.entries({...springFestival, minute: 30})) {
        await page.selectOption('#liuren-sel-' + key, String(value));
    }
    assert.equal(await page.locator('#liuren-sel-day option').count(), 29);
    await page.click('#btn-liuren-solar');
    const got = await result(page);
    assert.match(got.text, /13:30/);
    assert.match(got.text, /未时/);
    assert.match(got.text, /农历1月1日/);
    assert.equal(got.name, '留连');
    await reset(page);
});

scenario('每日一卦在同一天刷新后保持一致', async page => {
    await page.clock.setFixedTime(new Date(2026, 11, 22, 12));
    const read = async () => {
        await page.click('#tab-daily');
        await page.click('#btn-daily-cast');
        const got = await result(page);
        assert.match(got.text, /卦辞/);
        return got;
    };
    const first = await read();
    await page.reload();
    assert.deepEqual(await read(), first);
    await reset(page);
});

scenario('灵签有解读，可保存图片，重置后可再次抽取', async page => {
    await page.click('#tab-lot');
    await page.click('#btn-lot-cast');
    const got = await result(page);
    assert.match(got.name + got.text, /签/);
    await share(page);
    await reset(page);
    await page.click('#btn-lot-cast');
    await result(page);
    await reset(page);
});

const bookKey = 'AskTheOracle:book:1';
const readBook = page => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), bookKey);

scenario('藏卦簿仅在主动收藏时写入摘要，可去重、跨刷新查看和移除', async page => {
    await page.click('#tab-name');
    await page.fill('#input-name', '诸葛亮');
    await page.click('#btn-toggle-cross');
    await fill(page, 'input-birth-', springFestival);
    await page.click('#btn-cross-cast');
    const got = await result(page);
    assert.deepEqual(await readBook(page), []);
    await page.click('#btn-save');
    await page.click('#btn-save');
    const book = await readBook(page);
    assert.equal(book.length, 1);
    assert.deepEqual(Object.keys(book[0]).sort(), ['change', 'date', 'id', 'mode']);
    assert.equal(book[0].mode, 'cross');
    assert.match(book[0].date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isInteger(book[0].id) && book[0].id >= 1 && book[0].id <= 64);
    assert.ok(Number.isInteger(book[0].change) && book[0].change >= 1 && book[0].change <= 64);
    await page.reload();
    await page.click('#btn-journal');
    const list = page.locator('#journal-list');
    assert.equal(await list.locator('details').count(), 1);
    await list.locator('summary').click();
    const description = await list.innerText();
    assert.ok(description.includes(got.name.split(' ')[0]));
    assert.doesNotMatch(description, /诸葛亮|2024年1月1日/);
    await list.locator('details button').click();
    assert.equal(await list.locator('summary').count(), 0);
    assert.deepEqual(await readBook(page), []);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#journal').isVisible(), false);
});

scenario('藏卦簿过滤损坏条目，清空需再次确认', async page => {
    await page.evaluate(key => {
        const item = {mode: 'daily', date: '2026-01-01', id: 1, change: 0};
        localStorage.setItem(key, JSON.stringify([
            null, {...item, mode: 'toString'}, {...item, id: 99}, item
        ]));
    }, bookKey);
    await page.click('#btn-journal');
    assert.equal(await page.locator('#journal-list details').count(), 1);
    await page.click('#btn-clear');
    assert.equal(await page.locator('#journal-list details').count(), 1);
    await page.click('#btn-clear');
    assert.deepEqual(await readBook(page), []);
    assert.equal(await page.locator('#journal-list details').count(), 0);
});

scenario('收藏超过 30 条时只淘汰最早的一条', async page => {
    await page.evaluate(key => {
        const previous = Array.from({length: 30}, (_, i) => ({
            mode: 'daily', date: '2026-01-01', id: i + 1, change: 0
        }));
        localStorage.setItem(key, JSON.stringify(previous));
    }, bookKey);
    await page.click('#tab-lot');
    await page.click('#btn-lot-cast');
    await result(page);
    await page.click('#btn-save');
    const book = await readBook(page);
    assert.equal(book.length, 30);
    assert.equal(book[0].mode, 'lot');
    assert.deepEqual(book.slice(1).map(item => item.id), Array.from({length: 29}, (_, i) => i + 1));
});

scenario('掷爻动画中切换到灵签，旧计时器不会改写结果', async page => {
    await page.clock.install();
    await page.click('#btn-cast');
    await page.locator('#motion[data-scene=tongqian] canvas').first().waitFor();
    await page.click('#tab-lot');
    await page.click('#btn-lot-cast');
    const got = await result(page);
    await page.clock.runFor(5200);
    assert.deepEqual(await result(page), got);
    assert.equal(await page.locator('#motion[data-scene=tongqian] canvas').count(), 0);
    await page.click('#tab-tongqian');
    assert.equal(await page.locator('#result').isVisible(), false);
    assert.ok(await page.locator('#btn-cast').isEnabled());
});

scenario('禁用本地存储时明确提示，并仅在当前页面保留收藏', async page => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage disabled', 'SecurityError'); }
        });
    });
    await page.reload();
    await page.click('#tab-lot');
    await page.click('#btn-lot-cast');
    await page.click('#btn-save');
    assert.match(await page.locator('#save-status').innerText(), /仅在本页/);
    await page.click('#btn-journal');
    assert.equal(await page.locator('#journal-list details').count(), 1);
    await page.reload();
    await page.click('#btn-journal');
    assert.equal(await page.locator('#journal-list details').count(), 0);
});

scenario('跨过本地午夜后，旧日卦失效，新日卦可重新生成', async page => {
    await page.clock.setFixedTime(new Date(2026, 11, 22, 23, 59));
    await page.click('#tab-daily');
    await page.click('#btn-daily-cast');
    const yesterday = await result(page);
    await page.clock.setFixedTime(new Date(2026, 11, 23, 0, 1));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await page.locator('#result').isVisible(), false);
    await page.click('#btn-daily-cast');
    assert.notEqual((await result(page)).name, yesterday.name);
    assert.match(await page.locator('#hint').innerText(), /2026-12-23/);
}, 320);

scenario('小屏键盘起卦、无动画偏好和农历闰月校验', async page => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.click('#btn-cast');
    await result(page);
    await page.click('#tab-birth');
    await page.check('input[name=calendar][value=lunar]');
    await page.check('#birth-leap');
    await fill(page, 'birth-', {year: 2025, month: 6, day: 30, hour: 23});
    await page.locator('#birth-hour').press('Enter');
    assert.equal(await page.locator('#result').isVisible(), false);
    await page.fill('#birth-day', '29');
    await page.locator('#birth-day').press('Enter');
    assert.match((await result(page)).text, /闰6月29日.*子时/);
}, 320);

scenario('横竖屏插画、两套本地字体和八种入口在不同屏宽可用', async page => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1024, 700], [1440, 900]]) {
        await page.setViewportSize({width, height});
        const ui = await page.evaluate(async () => {
            const sky = getComputedStyle(document.body, '::before').backgroundImage;
            const image = new Image();
            image.src = sky.match(/url\("([^"]+)"\)/)[1];
            await Promise.all([image.decode(), document.querySelector('.coin-art').decode(), document.fonts.ready]);
            const tabs = [...document.querySelectorAll('.mode-tab')];
            return {
                photo: new URL(image.src).pathname.split('/').pop(),
                fonts: [...document.fonts].filter(f => f.status === 'loaded').length,
                count: tabs.filter(t => t.querySelector('use').getBBox().width > 0 &&
                    t.getBoundingClientRect().height >= 44).length,
                overflow: document.documentElement.scrollWidth - innerWidth,
                end: document.querySelector('#mode-tabs').getBoundingClientRect().bottom
            };
        });
        assert.equal(ui.photo, width / height <= 9 / 8 ? 'night-portrait.webp' : 'night.webp');
        assert.equal(ui.count, 8);
        assert.equal(ui.fonts, 2);
        assert.equal(ui.overflow, 0);
        assert.ok(ui.end <= height + 1, JSON.stringify({width, height, ui}));
    }
    for (const width of [320, 1280]) {
        await page.setViewportSize({width, height: 800});
        for (const mode of ['lot', 'daily', 'jiaobei', 'liuren', 'meihua', 'birth', 'name', 'tongqian']) {
            await page.click('#tab-' + mode);
            assert.equal(await page.locator('.mode-tab[aria-pressed=true]').count(), 1);
            assert.equal(await page.locator('#dial-art').getAttribute('href'), '#art-' + mode);
            assert.equal(await page.locator('.coin-art').isVisible(), mode === 'tongqian');
            assert.equal(await page.locator('.mode-art').isVisible(), mode !== 'tongqian');
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, mode);
            assert.equal(await page.evaluate(() => window.scrollY), 0, mode);
        }
    }
}, 390);

scenario('农历日期、音效开关、返回盘面和再次阅读', async page => {
    await page.clock.setFixedTime(new Date(2024, 1, 10, 13, 30));
    await page.click('#tab-tongqian');
    assert.equal(await page.locator('#lunar-today').innerText(), '甲辰年 正月初一 未时');
    await page.click('#btn-sound');
    assert.equal(await page.locator('#btn-sound').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => ensureAudio()), null);
    await page.click('#btn-cast');
    await page.waitForSelector('#motion[data-scene=tongqian] canvas');
    assert.equal(await page.locator('.coin-art').isVisible(), false);
    await page.click('#btn-skip');
    const reading = await result(page);
    await page.click('#btn-top');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'prompt');
    await page.click('#btn-sound');
    assert.equal(await page.locator('#btn-sound').getAttribute('aria-pressed'), 'true');
    await page.click('#btn-read');
    assert.equal((await result(page)).name, reading.name);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'result');
    await reset(page);
    assert.equal(await page.locator('#btn-read').isVisible(), false);
    assert.equal(await page.locator('.coin-art').isVisible(), true);
});

scenario('小屏六次杯象和动爻都留在盘心范围内', async page => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    for (const [mode, action, target] of [['jiaobei', 'btn-jiaobei', '.jiaobei-result'], ['tongqian', 'btn-cast', '.yao']]) {
        await page.click('#tab-' + mode);
        await page.click('#' + action);
        await result(page);
        await page.click('#btn-top');
        const items = page.locator('#gua-display ' + target);
        assert.equal(await items.count(), 6);
        assert.ok(await items.evaluateAll(list => {
            const dial = document.querySelector('.dial').getBoundingClientRect();
            const center = [dial.x + dial.width / 2, dial.y + dial.height / 2];
            return list.every(el => [el, ...el.children].every(part => {
                const r = part.getBoundingClientRect();
                return [r.left, r.right].every(x => [r.top, r.bottom].every(y =>
                    Math.hypot(x - center[0], y - center[1]) <= dial.width * .26));
            }));
        }), mode);
    }
}, 320);
