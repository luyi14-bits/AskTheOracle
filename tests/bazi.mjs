// Run without network, location permissions or the browser: node --test tests/bazi.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({});
for (const path of ['vendor/lunar-1.7.9/lunar.js', 'js/bazi.js']) {
    vm.runInContext(readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
        context, {filename: path});
}
const bazi = vm.runInContext('Bazi', context);
const base = {year: 2024, month: 2, day: 10, hour: 13, minute: 30, zone: 480};
const chart = (input = {}) => structuredClone(bazi.resolve({...base, ...input}));
const names = input => chart(input).pillars.map(p => p.text);
const yearMonth = input => names(input).slice(0, 2);
const dayHour = input => names(input).slice(2);

// 2024-02-10 正月初一，甲辰年、丙寅月、甲辰日。甲日子时起甲，未时为辛未。
// https://www.hko.gov.hk/en/gts/astron2024/files/2024cal02.pdf
test('春节午后排出甲辰、丙寅、甲辰、辛未及对应五行、纳音、藏干与十神', () => {
    const {pillars, counts, offset, civil, effective} = chart();
    assert.equal(offset, 480);
    assert.deepEqual(effective, civil);
    assert.deepEqual(names(), ['甲辰', '丙寅', '甲辰', '辛未']);
    assert.deepEqual(pillars.map(p => p.elements), ['木土', '火木', '木土', '金土']);
    assert.deepEqual(pillars.map(p => p.sound), ['覆灯火', '炉中火', '覆灯火', '路旁土']);
    assert.deepEqual(pillars.map(p => p.role), ['比肩', '食神', '日主', '正官']);
    assert.deepEqual(pillars[0].hidden, ['戊·偏财', '乙·劫财', '癸·正印']);
    assert.deepEqual(pillars[1].hidden, ['甲·比肩', '丙·食神', '戊·偏财']);
    assert.deepEqual(pillars[3].hidden, ['己·正财', '丁·伤官', '乙·劫财']);
    assert.deepEqual(counts, {木: 3, 火: 1, 土: 3, 金: 1, 水: 0});
});

// 香港天文台《2024 年年历》公布到分钟，前后各取一分钟，避免把四舍五入当作精确交节秒。
// https://www.hko.gov.hk/en/gts/astron2024/files/2024cal03.pdf
// https://www.hko.gov.hk/en/gts/astron2024/files/2024SolarTerms24.pdf
test('立春换年换月，雨水作为中气不换月，惊蛰换月', () => {
    assert.deepEqual(names({day: 4, hour: 16, minute: 26}), ['癸卯', '乙丑', '戊戌', '庚申']);
    assert.deepEqual(names({day: 4, hour: 16, minute: 28}), ['甲辰', '丙寅', '戊戌', '庚申']);
    for (const minute of [12, 14]) {
        const input = {day: 19, hour: 12, minute};
        assert.deepEqual(yearMonth(input), ['甲辰', '丙寅']);
        const result = chart(input);
        assert.match(result.previousTerm, /^立春 2024-02-04 16:27:/);
        assert.match(result.nextTerm, /^惊蛰 2024-03-05 10:2[23]:/);
    }
    assert.deepEqual(yearMonth({month: 3, day: 5, hour: 10, minute: 22}), ['甲辰', '丙寅']);
    assert.deepEqual(yearMonth({month: 3, day: 5, hour: 10, minute: 24}), ['甲辰', '丁卯']);
});

test('同一瞬间的年、月柱与节气不受出生地时区和经度修正影响', () => {
    const local = {day: 4, hour: 16, minute: 28};
    const expected = chart(local);
    for (const input of [
        {day: 4, hour: 8, minute: 28, zone: 0},
        {day: 4, hour: 3, minute: 28, zone: 'America/New_York'},
        {day: 3, hour: 22, minute: 28, zone: 'Pacific/Honolulu'},
        {day: 4, hour: 14, minute: 13, zone: 'Asia/Kathmandu'},
        {...local, apparent: true, longitude: 87.62},
    ]) {
        const actual = chart(input);
        assert.deepEqual(yearMonth(input), ['甲辰', '丙寅']);
        assert.equal(actual.previousTerm, expected.previousTerm);
        assert.equal(actual.nextTerm, expected.nextTerm);
    }
    assert.deepEqual(dayHour({...local, apparent: true, longitude: 87.62}), ['戊戌', '己未']);
    assert.deepEqual(dayHour({day: 3, hour: 22, minute: 28, zone: 'Pacific/Honolulu'}), ['丁酉', '辛亥']);
});

test('23 点换日开关只改晚子日柱与日主，子时时干按次日推', () => {
    assert.deepEqual(dayHour({hour: 22, minute: 59, lateZi: true}), ['甲辰', '乙亥']);
    for (const minute of [0, 59]) {
        const late = {hour: 23, minute};
        assert.deepEqual(dayHour(late), ['甲辰', '丙子']);
        assert.deepEqual(dayHour({...late, lateZi: true}), ['乙巳', '丙子']);
        assert.equal(chart(late).pillars[3].role, '食神');
        assert.equal(chart({...late, lateZi: true}).pillars[3].role, '伤官');
    }
    for (const lateZi of [false, true]) {
        assert.deepEqual(dayHour({day: 11, hour: 0, minute: 0, lateZi}), ['乙巳', '丙子']);
    }
});

test('经度每度四分钟，均时差叠加后日柱、时柱允许跨日', () => {
    const west = chart({apparent: true, longitude: 105});
    const east = chart({apparent: true, longitude: 135});
    assert.equal(west.meridian, -60);
    assert.equal(east.meridian, 60);
    assert.equal(east.eot, west.eot);
    assert.ok(west.eot > -15 && west.eot < -13, '二月上旬均时差约负十四分钟');
    assert.equal(east.correction - west.correction, 120);
    assert.equal(east.effective.hour - west.effective.hour, 2);
    const input = {hour: 0, minute: 10, longitude: 87.62, apparent: true};
    const result = chart(input);
    assert.equal(bazi.format(result.effective), '2024-02-09 21:46');
    assert.deepEqual(dayHour(input), ['癸卯', '癸亥']);
    assert.deepEqual(dayHour({...input, apparent: false}), ['甲辰', '甲子']);
    const forward = {hour: 23, minute: 45, longitude: 132, apparent: true};
    assert.equal(chart(forward).effective.day, 11);
    assert.deepEqual(dayHour(forward), ['乙巳', '丙子']);
});

test('跨国际日期变更线以当地民用日为基准，等价经度不额外偏移一天', () => {
    for (const [zone, longitude, offset] of [
        ['Pacific/Kiritimati', -157.4, 840], ['Pacific/Apia', -171.75, 780],
        [720, -180, 720], [-720, 180, -720]
    ]) {
        const input = {hour: 12, minute: 0, zone, longitude, apparent: true};
        const actual = chart(input);
        assert.equal(actual.offset, offset);
        assert.ok(Math.abs(actual.meridian) < 31, '当地平太阳时与钟表时间的偏差应小于 31 分钟');
        assert.equal(actual.effective.day, 10);
        assert.deepEqual(dayHour(input), ['甲辰', '庚午']);
    }
});

test('夏令时缺失或重复的钟点需人工消歧，明确 UTC 偏移后可排盘', () => {
    const zone = 'America/New_York';
    assert.throws(() => chart({month: 3, day: 10, hour: 2, zone}), /跳快|不存在/);
    assert.throws(() => chart({month: 11, day: 3, hour: 1, zone}), /重复/);
    assert.equal(chart({month: 3, day: 10, hour: 1, zone}).offset, -300);
    assert.equal(chart({month: 3, day: 10, hour: 3, zone}).offset, -240);
    for (const explicit of [-240, -300]) {
        const input = {month: 11, day: 3, hour: 1, zone: explicit, longitude: -74, apparent: true};
        assert.equal(chart(input).offset, explicit);
        assert.equal(chart(input).meridian, -296 - explicit);
    }
    assert.equal(chart({year: 1990, month: 6, day: 1, zone: 'Asia/Shanghai'}).offset, 540);
    assert.equal(chart({year: 1990, month: 6, day: 1, zone: 480}).offset, 480);
});

test('非法公历、空时间、缺经度、无效时区均不会静默归一化', () => {
    for (const bad of [
        {year: 1899}, {year: 2102}, {year: 1900, day: 29}, {year: 2100, day: 29},
        {month: 0}, {month: 13}, {day: 0}, {day: 30}, {hour: -1}, {hour: 24}, {hour: 5.5},
        {minute: -1}, {minute: 60}, {minute: ''}, {minute: null}, {minute: undefined},
        {zone: -721}, {zone: 841}, {zone: ''}, {zone: null}, {zone: 'Asia/InvalidCity'}
    ]) assert.throws(() => chart(bad), {name: 'RangeError'});
    for (const longitude of [undefined, null, '', NaN, Infinity, -180.001, 180.001]) {
        assert.throws(() => chart({apparent: true, longitude}), /经度/);
    }
    assert.equal(chart({apparent: true, longitude: 0, zone: 0}).meridian, 0);
    assert.equal(chart({year: 2000, day: 29}).civil.day, 29);
    assert.equal(chart({year: 2101, month: 1, day: 1}).civil.year, 2101); // 农历 2100 年末
});

test('六十天覆盖干支一轮，按五行生克与阴阳独立核对十神和十二地支藏干', () => {
    const stems = '甲乙丙丁戊己庚辛壬癸';
    const branches = '子丑寅卯辰巳午未申酉戌亥';
    const hidden = ['癸', '己癸辛', '甲丙戊', '乙', '戊乙癸', '丙庚戊', '丁己', '己丁乙', '庚壬戊', '辛', '戊辛丁', '壬甲'];
    const roles = [['比肩', '劫财'], ['食神', '伤官'], ['偏财', '正财'], ['七杀', '正官'], ['偏印', '正印']];
    const seen = new Set();
    // 从 2024 年正月初一甲辰日起，每天干、支各前移一位，覆盖所有日主。
    for (let i = 0; i < 60; i++) {
        const date = new Date(Date.UTC(2024, 1, 10 + i));
        const {pillars, counts} = chart({month: date.getUTCMonth() + 1, day: date.getUTCDate()});
        const master = i % 10;
        const role = stem => {
            const other = stems.indexOf(stem);
            assert.notEqual(other, -1);
            const direction = (Math.floor(other / 2) - Math.floor(master / 2) + 5) % 5;
            seen.add(stems[master] + stem);
            return roles[direction][(other + master) % 2];
        };
        assert.equal(pillars[2].text, stems[master] + branches[(i + 4) % 12]);
        assert.equal(Object.values(counts).reduce((sum, n) => sum + n, 0), 8);
        pillars.forEach((p, index) => {
            assert.equal(p.role, index === 2 ? '日主' : role(p.stem));
            const stored = [...hidden[branches.indexOf(p.branch)]];
            assert.deepEqual(p.hidden, stored.map(stem => stem + '·' + role(stem)));
        });
    }
    assert.equal(seen.size, 100, '十位日主分别遇到十种天干');
});
