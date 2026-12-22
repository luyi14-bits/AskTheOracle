// Run offline with node --test tests/calculations.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Load the same classic scripts as index.html without starting the interface.
const oracle = vm.createContext({ document: { addEventListener() {} } });
for (const file of ['js/gua-data', 'js/stroke-data', 'ui/app']) {
    vm.runInContext(readFileSync(new URL('../' + file + '.js', import.meta.url), 'utf8'),
        oracle, { filename: file + '.js' });
}
const guas = vm.runInContext('GUA_DATA', oracle);
const { LunarCalendar: cal, birthCast, meihuaCast, nameCast, crossCast } = oracle;

function lunarParts(lunar) {
    return [lunar.lunarYear, lunar.lunarMonth, lunar.lunarDay, Number(lunar.isLeap), lunar.yearZhiNum];
}

test('公历范围首尾、闰日、春节及闰六月', () => {
    for (const [date, expected] of [
        [[1900, 1, 1], [1899, 12, 1, 0, 12]],
        [[1900, 1, 30], [1899, 12, 30, 0, 12]],
        [[1900, 1, 31], [1900, 1, 1, 0, 1]],
        [[2024, 2, 9], [2023, 12, 30, 0, 4]],
        [[2024, 2, 10], [2024, 1, 1, 0, 5]],
        [[2024, 2, 29], [2024, 1, 20, 0, 5]],
        [[2025, 7, 25], [2025, 6, 1, 1, 6]],
        [[2025, 8, 23], [2025, 7, 1, 0, 6]],
        [[2100, 12, 31], [2100, 12, 1, 0, 9]],
    ]) assert.deepEqual(lunarParts(cal.solarToLunar(...date)), expected);
});

test('1901–2100 公农历转换逐日符合香港天文台的 73,049 条记录', () => {
    // Expected digest computed independently from Hong Kong Observatory public tables
    // https://www.hko.gov.hk/en/gts/time/calendar/text/files/T{year}e.txt
    // Start on lunar 1900/11/11. Each "Nth Lunar Month" row denotes day 1.
    // A repeated month is intercalary. Increment the year on non-leap month 1.
    // Serialize [year, month, day, leap 0/1, earthly branch 1–12] in date order.
    const days = [];
    for (let time = Date.UTC(1901, 0, 1); time < Date.UTC(2101, 0, 1); time += 86400000) {
        const date = new Date(time);
        days.push(lunarParts(cal.solarToLunar(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())));
    }
    assert.equal(days.length, 73049);
    assert.equal(createHash('sha256').update(JSON.stringify(days)).digest('hex'),
        '5b6c48e19b417e3208584de8421cd59f6b1d5da6ac06840423580223ec6ca70b');
});

test('公历日期拒绝跨月进位、越界和小数', () => {
    for (const date of [[1899, 12, 31], [2101, 1, 1], [1900, 2, 29], [2023, 2, 29],
        [2100, 2, 29], [2024, 4, 31], [2024, 0, 9], [2024, 2, 0], [2024, 2.5, 1]]) {
        assert.equal(cal.solarToLunar(...date), null);
        assert.equal(birthCast(...date, 0), null);
        assert.equal(crossCast('李白', ...date, 0), null);
    }
    assert.ok(cal.solarToLunar(2000, 2, 29));
});

test('手填农历校验大小月和闰月是否存在', () => {
    assert.equal(cal.lunarMonthDays(2025, 6), 30);
    assert.equal(cal.lunarMonthDays(2025, 6, true), 29);
    assert.equal(cal.lunarMonthDays(2024, 6, true), 0);
    assert.ok(birthCast(2025, 6, 30, 0, true));
    assert.ok(birthCast(2025, 6, 29, 0, true, true));
    for (const date of [[2025, 6, 30], [2024, 6, 1], [2025, 7, 1], [2025, 6, 0], [2025, 6, 1.5]]) {
        assert.equal(birthCast(...date, 0, true, true), null);
    }
});

test('子时从 23 点开始，丑时从 1 点开始，24 个钟点均映射到 1–12', () => {
    assert.deepEqual(Array.from({ length: 24 }, (_, hour) => cal.hourToShift(hour)),
        [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 1]);
    for (const hour of [-1, 24, NaN, 1.3, null, '']) {
        assert.equal(cal.hourToShift(hour), null);
        assert.equal(birthCast(2024, 2, 10, hour), null);
        assert.equal(crossCast('李白', 2024, 2, 10, hour), null);
    }
});

test('公历生辰与手填农历同日同时得到相同本卦、互卦、变卦', () => {
    const spring = birthCast(2024, 2, 10, 13);
    assert.deepEqual(spring, birthCast(2024, 1, 1, 13, true));
    assert.deepEqual(birthCast(2025, 7, 25, 23), birthCast(2025, 6, 1, 23, true, true));
    assert.deepEqual([spring.upper.xiantianNum, spring.lower.xiantianNum, spring.dongYao], [7, 7, 3]);
    assert.deepEqual([spring.benGua.name, spring.huGua.name, spring.bianGua.name], ['艮为山', '雷水解', '山地剥']);
});

// Derive line polarity independently from the original line labels (初九, 六二, …).
function fromText(gua) {
    return Array.from(gua.lines, line => Number(line.split('：')[0].includes('九'))).join('');
}
const byLines = new Map(guas.map(gua => [fromText(gua), gua]));

test('64 卦与爻辞逐位一致，初爻至上爻顺序可双向转换', () => {
    assert.equal(guas.length, 64);
    assert.equal(byLines.size, 64);
    for (const gua of guas) {
        const lines = oracle.guaToYaoLines(gua);
        assert.equal(lines.map(line => line.value).join(''), fromText(gua));
        assert.equal(oracle.findGua(lines), gua);
        assert.equal(oracle.getBianGua(gua, lines).gua, null);
    }
});

test('64 卦 × 64 种动爻组合，变卦及变爻序号均与爻辞相符', () => {
    for (const gua of guas) {
        const bits = fromText(gua);
        for (let mask = 0; mask < 64; mask++) {
            const lines = Array.from(bits, (bit, i) => ({ value: Number(bit), changing: Boolean(mask & (1 << i)) }));
            const expected = lines.map(line => line.changing ? 1 - line.value : line.value).join('');
            const { gua: changed, indices } = oracle.getBianGua(gua, lines);
            assert.equal(changed, mask ? byLines.get(expected) : null);
            assert.deepEqual(Array.from(indices), [0, 1, 2, 3, 4, 5].filter(i => mask & (1 << i)));
        }
    }
});

test('梅花 8 × 8 × 6 种组合核对互卦、动爻、体用及焦点', () => {
    for (let upper = 1; upper <= 8; upper++) {
        for (let lower = 1; lower <= 8; lower++) {
            for (let line = 1; line <= 6; line++) {
                const r = meihuaCast(upper, lower, line);
                const bits = fromText(r.benGua);
                assert.equal(r.benGua.upperTrigram, r.upper.symbol);
                assert.equal(r.benGua.lowerTrigram, r.lower.symbol);
                assert.equal(r.huGua, byLines.get(bits.slice(1, 4) + bits.slice(2, 5)));
                assert.equal(fromText(r.bianGua), Array.from(bits, (b, i) => i === line - 1 ? 1 - b : b).join(''));
                assert.equal(r.focus.primary, r.benGua.lines[line - 1]);
                assert.equal(r.tiYong.tiGua, line <= 3 ? r.upper : r.lower);
            }
        }
    }
    const r = meihuaCast(15, 9, 20);
    assert.deepEqual([r.benGua.name, r.huGua.name, r.bianGua.name], ['山天大畜', '雷泽归妹', '山火贲']);
    assert.equal(meihuaCast(6, 4, 1).bianGua.name, '水地比');
    assert.equal(meihuaCast(6, 4, 6).bianGua.name, '风雷益');
});

test('复姓按简繁同一笔画起卦，单名外格保留复姓首字', () => {
    for (const [simple, traditional, surname, given, wai] of [
        ['诸葛亮', '諸葛亮', 31, 9, 17], ['欧阳修', '歐陽修', 32, 10, 16], ['司马懿', '司馬懿', 15, 22, 6]
    ]) {
        const r = nameCast(simple);
        assert.equal(r.parsed.type, 'compound-single');
        assert.deepEqual([r.strokes.surnameStrokes, r.strokes.givenStrokes], [surname, given]);
        assert.equal(oracle.calcWuge(r).wai.raw, wai);
        assert.deepEqual(oracle.calcWuge(r), oracle.calcWuge(nameCast(traditional)));
        assert.equal(r.bianGua, meihuaCast(surname, given, surname + given).bianGua);
    }
    assert.equal(oracle.calcWuge(nameCast('李白')).wai.raw, 2);
    for (const name of ['', '张', '张?', '李〇白', '王𠮷', null]) {
        assert.equal(nameCast(name), null);
        assert.equal(crossCast(name, 2024, 2, 10, 13), null);
    }
});

test('交叉与小六壬共享公历转换和时辰，非法月日时不进入推演', () => {
    const r = crossCast('诸葛亮', 2024, 2, 10, 13);
    assert.deepEqual(lunarParts(r.lunar), [2024, 1, 1, 0, 5]);
    assert.equal(r.shichen, 8);
    assert.deepEqual([r.upper.xiantianNum, r.lower.xiantianNum, r.dongYao], [4, 2, 3]);
    assert.equal(r.bianGua, meihuaCast(36, 10, 9).bianGua);
    assert.equal(oracle.xiaoliuren(r.lunar.lunarMonth, r.lunar.lunarDay, r.shichen).position, 1);
    for (const args of [[1, 31, 1], [0, 12, 12], [1, 1, 0], [1, 1, 13], [1.2, 8, 3]]) {
        assert.equal(oracle.xiaoliuren(...args), null);
    }
});

test('数字输入不会把指数、小数或空白截断为合法整数', () => {
    for (const value of ['', ' ', '1.0', '4.7', '2e2', '-3', 'xx']) {
        assert.ok(Number.isNaN(oracle.readWholeNumber({ value })));
    }
    assert.equal(oracle.readWholeNumber({ value: '00' }), 0);
    assert.equal(oracle.readWholeNumber({ value: '09' }), 9);
});
