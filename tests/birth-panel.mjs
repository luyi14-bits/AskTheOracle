// Node.js + Playwright. Use ORACLE_URL for a served build, CHROMIUM_PATH for another browser.
import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.ORACLE_URL || new URL('../index.html', import.meta.url).href;
const festival = {year: 2024, month: 2, day: 10, hour: 13, minute: 30};
const overnight = {...festival, hour: 0, minute: 5};
let browser;

before(async () => {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio']});
});
after(async () => browser?.close());

// Block real permissions. Hold both callbacks until each scenario explicitly answers the mock request.
function mockLocation() {
    const pending = [];
    window.locationProbe = {
        requests: 0,
        reply(allowed) {
            const {ok, fail} = pending.shift();
            if (allowed) ok({coords: {longitude: 87.62349, latitude: 43.83105}});
            else fail({code: 1, message: 'Permission denied'});
        }
    };
    Object.defineProperty(navigator, 'geolocation', {
        configurable: false,
        value: {getCurrentPosition(ok, fail) {
            ++window.locationProbe.requests;
            pending.push({ok, fail});
        }}
    });
}

function scenario(title, fn, width = 360) {
    test(title, async () => {
        const context = await browser.newContext({
            viewport: {width, height: 800}, locale: 'zh-CN', timezoneId: 'Asia/Shanghai',
            isMobile: width <= 600, hasTouch: width <= 600, permissions: []
        });
        try {
            await context.addInitScript(mockLocation);
            const page = await context.newPage();
            page.setDefaultTimeout(6000);
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('console', message => {
                if (message.type() === 'error' && /content security policy/i.test(message.text())) {
                    errors.push(message.text());
                }
            });
            await page.goto(url, {timeout: 30000});
            assert.equal(await requests(page), 0, '启动不得请求定位');
            await fn(page);
            assert.deepEqual(errors, []);
        } finally {
            await context.close();
        }
    });
}

const requests = page => page.evaluate(() => window.locationProbe.requests);
const reply = (page, allowed) => page.evaluate(value => window.locationProbe.reply(value), allowed);
const visible = page => page.locator('#result').isVisible();
const value = (page, id) => page.locator('#' + id).inputValue();

async function enter(page, mode, date) {
    if (mode === 'cross') {
        await page.click('#tab-name');
        await page.fill('#input-name', '诸葛亮');
        await page.click('#btn-toggle-cross');
    } else {
        await page.click('#tab-birth');
    }
    await fill(page, mode, date);
    assert.equal(await requests(page), 0, '填写表单不得请求定位');
}

async function fill(page, mode, date) {
    const prefix = mode === 'birth' ? '#birth-' : '#input-birth-';
    for (const [field, input] of Object.entries(date)) {
        const selector = field === 'minute' ? '#' + mode + '-minute' : prefix + field;
        await page.fill(selector, String(input));
    }
}

async function chart(page) {
    const panel = page.locator('#gua-interpretation .chart');
    await panel.waitFor({state: 'visible'});
    const rows = await panel.locator('table tr').evaluateAll(nodes =>
        nodes.map(row => [...row.cells].map(cell => cell.textContent.trim())));
    assert.deepEqual(rows[0], ['四柱', '年柱', '月柱', '日柱', '时柱']);
    assert.deepEqual(rows.slice(1).map(row => row[0]), ['干支', '十神', '五行', '藏干', '纳音']);
    for (const cells of rows) {
        assert.equal(cells.length, 5);
        assert.ok(cells.every(Boolean));
    }
    assert.doesNotMatch(await panel.textContent(), /undefined|NaN|\[object Object\]/);
    const counts = (await panel.locator('.elements').innerText()).match(/\d+/g);
    assert.equal(counts.length, 5);
    assert.equal(counts.reduce((sum, n) => sum + Number(n), 0), 8);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
        '页面横向溢出');
    return {
        pillars: rows[1].slice(1),
        clock: await panel.locator('.chart-clock').innerText(),
        title: await page.locator('#gua-name').innerText(),
        origin: await page.locator('#gua-interpretation .stroke-detail').first().innerText()
    };
}

async function resetPlace(page, mode) {
    await page.click('#btn-reset');
    assert.equal(await visible(page), false);
    assert.equal(await value(page, mode + '-longitude'), '');
    assert.equal(await value(page, mode + '-city'), '');
    assert.equal(await value(page, mode + '-zone'), '480');
    assert.equal(await page.locator('#' + mode + '-apparent').isChecked(), false);
    assert.equal(await page.locator('#' + mode + '-late').isChecked(), false);
    assert.equal(await value(page, mode + '-minute'), '');
}

async function saveOnlySummary(page, mode) {
    await page.click('#btn-save');
    const data = await page.evaluate(() => ({
        saved: JSON.parse(localStorage.getItem('AskTheOracle:book:1')),
        storage: JSON.stringify([localStorage, sessionStorage])
    }));
    assert.equal(data.saved.length, 1);
    assert.equal(data.saved[0].mode, mode);
    assert.deepEqual(Object.keys(data.saved[0]).sort(), ['change', 'date', 'id', 'mode']);
    assert.doesNotMatch(data.storage, /诸葛亮|乌鲁木齐|87\.62|43\.83|Asia\/Shanghai|2024-02-10|甲辰|longitude|latitude/);
}

scenario('默认东八区，公历与农历同一时刻的四柱、卦象相同，键盘可排盘', async page => {
    await enter(page, 'birth', festival);
    assert.equal(await value(page, 'birth-zone'), '480');
    assert.equal(await value(page, 'birth-longitude'), '');
    assert.equal(await page.isChecked('#birth-apparent'), false);
    await page.press('#birth-minute', 'Enter');
    const solar = await chart(page);
    assert.match(solar.clock, /未指定出生地.*UTC\+08:00.*2024-02-10 13:30/);
    assert.deepEqual(solar.pillars, ['甲辰', '丙寅', '甲辰', '辛未']);
    await page.click('.chart summary');
    assert.match(await page.locator('.chart details').innerText(), /立春.*惊蛰/s);
    assert.equal(await page.locator('.chart .hidden-stems').count(), 4);
    await page.check('input[name=calendar][value=lunar]');
    assert.equal(await visible(page), false);
    await fill(page, 'birth', {...festival, month: 1, day: 1});
    await page.click('#btn-birth-cast');
    assert.deepEqual(await chart(page), solar);
    assert.equal(await requests(page), 0);
}, 320);

scenario('乌鲁木齐真太阳时跨到除夕亥时，关掉校正恢复正月初一子时', async page => {
    await enter(page, 'birth', overnight);
    await page.selectOption('#birth-city', '乌鲁木齐');
    assert.equal(await value(page, 'birth-longitude'), '87.62');
    assert.ok(await page.isChecked('#birth-apparent'));
    await page.click('#btn-birth-cast');
    const adjusted = await chart(page);
    assert.match(adjusted.clock, /乌鲁木齐.*东经87\.62°.*真太阳时.*2024-02-09 21:4\d/);
    assert.match(adjusted.origin, /农历2023年12月30日.*亥时/s);
    assert.deepEqual(adjusted.pillars, ['甲辰', '丙寅', '癸卯', '癸亥']);
    await saveOnlySummary(page, 'birth');
    await page.uncheck('#birth-apparent');
    assert.equal(await visible(page), false);
    await page.click('#btn-birth-cast');
    const civil = await chart(page);
    assert.match(civil.origin, /农历2024年1月1日.*子时/s);
    assert.match(civil.clock, /2024-02-10 00:05/);
    assert.notEqual(civil.title, adjusted.title);
    assert.equal(await requests(page), 0);
    await resetPlace(page, 'birth');
});

scenario('姓名交叉分析复用出生地校正，命盘、五格和收藏互不混淆', async page => {
    await enter(page, 'cross', overnight);
    await page.selectOption('#cross-city', '乌鲁木齐');
    await page.press('#cross-minute', 'Enter');
    const adjusted = await chart(page);
    assert.match(adjusted.clock, /乌鲁木齐.*2024-02-09 21:4\d/);
    assert.match(adjusted.origin, /农历2023年12月30日.*亥时/s);
    assert.equal(await page.locator('.wuge-row').count(), 5);
    await saveOnlySummary(page, 'cross');
    await page.click('#tab-birth');
    assert.equal(await value(page, 'birth-longitude'), '');
    assert.equal(await visible(page), false);
    await page.click('#tab-name');
    assert.deepEqual(await chart(page), adjusted);
    await resetPlace(page, 'cross');
    assert.equal(await value(page, 'input-name'), '');
    assert.equal(await requests(page), 0);
}, 1280);

scenario('真太阳时拒绝空白与越界经度，分钟不可写成 60，修正后可重试', async page => {
    await enter(page, 'birth', festival);
    await page.selectOption('#birth-city', 'custom');
    for (const invalid of ['', '-180.1', '181']) {
        await page.fill('#birth-longitude', invalid);
        await page.click('#btn-birth-cast');
        assert.equal(await visible(page), false);
        assert.match(await page.innerText('#messages'), /经度/);
    }
    await page.fill('#birth-longitude', '121.473');
    await page.fill('#birth-minute', '60');
    await page.click('#btn-birth-cast');
    assert.match(await page.innerText('#messages'), /分钟/);
    assert.equal(await visible(page), false);
    await page.fill('#birth-minute', '30');
    await page.click('#btn-birth-cast');
    assert.match((await chart(page)).clock, /自定经度.*东经121\.473°/);
    assert.equal(await requests(page), 0);
});

scenario('模拟许可，仅点击后请求一次设备位置，填入经度但不留存坐标', async page => {
    await enter(page, 'birth', festival);
    await page.click('#btn-birth-cast');
    await chart(page);
    assert.equal(await requests(page), 0);
    await page.click('#birth-locate');
    assert.equal(await requests(page), 1);
    assert.ok(await page.isDisabled('#birth-locate'));
    await reply(page, true);
    assert.equal(await visible(page), false);
    assert.equal(await value(page, 'birth-longitude'), '87.623');
    assert.equal(await value(page, 'birth-zone'), 'Asia/Shanghai');
    assert.equal(await value(page, 'birth-city'), 'device');
    assert.ok(await page.isChecked('#birth-apparent'));
    await page.click('#btn-birth-cast');
    assert.match((await chart(page)).clock, /设备位置.*87\.623°/);
    await saveOnlySummary(page, 'birth');
    await resetPlace(page, 'birth');
    assert.equal(await requests(page), 1);
});

scenario('模拟拒绝定位，仍能手选城市完成交叉排盘', async page => {
    await enter(page, 'cross', festival);
    await page.click('#cross-locate');
    assert.equal(await requests(page), 1);
    await reply(page, false);
    assert.match(await page.innerText('#cross-status'), /定位不可用/);
    assert.ok(await page.isEnabled('#cross-locate'));
    assert.equal(await value(page, 'cross-longitude'), '');
    await page.selectOption('#cross-city', '北京');
    await page.click('#btn-cross-cast');
    assert.match((await chart(page)).clock, /北京.*116\.41°/);
    assert.equal(await requests(page), 1);
});

scenario('用户改选城市后，迟到的模拟定位回调不能覆盖手选地点', async page => {
    await enter(page, 'birth', festival);
    await page.click('#birth-locate');
    await page.click('#btn-birth-cast');
    assert.match(await page.innerText('#messages'), /等待定位/);
    await page.selectOption('#birth-city', '上海');
    await reply(page, true);
    assert.equal(await value(page, 'birth-city'), '上海');
    assert.equal(await value(page, 'birth-longitude'), '121.47');
    await page.click('#btn-birth-cast');
    assert.match((await chart(page)).clock, /上海.*121\.47°/);
    assert.equal(await requests(page), 1);
});

scenario('晚子时只切换日柱，起卦的民用日期保持不变', async page => {
    await enter(page, 'birth', {...festival, hour: 23});
    await page.click('#btn-birth-cast');
    const early = await chart(page);
    await page.check('#birth-late');
    assert.equal(await visible(page), false);
    await page.click('#btn-birth-cast');
    const late = await chart(page);
    assert.deepEqual(early.pillars.slice(0, 2), late.pillars.slice(0, 2));
    assert.equal(early.pillars[3], late.pillars[3]);
    assert.equal(early.pillars[2], '甲辰');
    assert.equal(late.pillars[2], '乙巳');
    assert.deepEqual({...early, pillars: null}, {...late, pillars: null});
    assert.equal(await requests(page), 0);
    await resetPlace(page, 'birth');
});

scenario('纽约夏令时跳过和重复的时刻均提示核实，可改用固定时区消歧', async page => {
    await enter(page, 'birth', {...festival, month: 3, day: 10, hour: 2});
    await page.selectOption('#birth-city', '纽约');
    assert.equal(await value(page, 'birth-zone'), 'America/New_York');
    await page.click('#btn-birth-cast');
    assert.equal(await visible(page), false);
    assert.match(await page.innerText('#messages'), /夏令时/);
    await fill(page, 'birth', {month: 11, day: 3, hour: 1});
    await page.click('#btn-birth-cast');
    assert.equal(await visible(page), false);
    assert.match(await page.innerText('#messages'), /重复.*UTC/);
    await page.selectOption('#birth-zone', '-300');
    await page.click('#btn-birth-cast');
    assert.match((await chart(page)).clock, /纽约.*西经74\.01°.*UTC[−-]05:00/);
    assert.equal(await requests(page), 0);
});

scenario('无定位也能填写零度经线与非整点时差，重置不保留坐标', async page => {
    await enter(page, 'birth', festival);
    await page.selectOption('#birth-city', 'custom');
    await page.fill('#birth-longitude', '0');
    await page.selectOption('#birth-zone', '345');
    await page.click('#btn-birth-cast');
    const result = await chart(page);
    assert.match(result.clock, /0°.*UTC\+05:45.*真太阳时.*2024-02-10 07:3\d/);
    await resetPlace(page, 'birth');
    assert.equal(await requests(page), 0);
});
