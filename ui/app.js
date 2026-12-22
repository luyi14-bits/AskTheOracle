/**
 * AskTheOracle — 主逻辑
 *
 * Copyright (C) 2026 天问 (AskTheOracle)
 * Licensed under GNU AGPL v3.0
 */

// --- 农历转换模块 ---

var LunarCalendar = (function () {
    /* 农历年 1900–2100。低四位为闰月序号，bit15 至 bit4 对应正月至腊月，
     * bit16 为闰月大小。1 表示 30 天，0 表示 29 天。
     * 1901–2100 年公历日期按香港天文台《公历与农历对照表》校核。
     * https://www.hko.gov.hk/tc/gts/time/conversion.htm
     */
    var LUNAR_YEAR_INFO = [
        0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
        0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
        0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
        0x06566, 0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
        0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
        0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
        0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
        0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
        0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
        0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0,
        0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
        0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
        0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
        0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
        0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
        0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06aa0, 0x1a6c4, 0x0aae0,
        0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
        0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
        0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
        0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
        0x0d520
    ];

    const BASE_YEAR = 1900;
    const EPOCH = Date.UTC(BASE_YEAR, 0, 31); // 庚子年正月初一
    const DAY_MS = 86400000;

    function lunarMonthDays(year, month, isLeap = false) {
        if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return 0;
        const info = LUNAR_YEAR_INFO[year - BASE_YEAR];
        if (info === undefined || (isLeap && (info & 15) !== month)) return 0;
        return (info & (isLeap ? 0x10000 : 0x10000 >> month)) ? 30 : 29;
    }

    // 年长和月长使用同一张表，保证闰月和年界不会逐年漂移。
    const years = LUNAR_YEAR_INFO.map((info, index) => {
        const year = BASE_YEAR + index;
        const months = [];
        for (let month = 1; month <= 12; month++) {
            months.push({ month, isLeap: false, days: lunarMonthDays(year, month) });
            if ((info & 15) === month) {
                months.push({ month, isLeap: true, days: lunarMonthDays(year, month, true) });
            }
        }
        return { months, days: months.reduce((sum, item) => sum + item.days, 0) };
    });

    function lunarDate(lunarYear, lunarMonth, lunarDay, isLeap) {
        const yearZhiNum = (lunarYear - 4) % 12 + 1; // 子=1，亥=12
        return { lunarYear, lunarMonth, lunarDay, isLeap, yearZhiNum };
    }

    function fromLunar(year, month, day, isLeap = false) {
        if (!Number.isInteger(day) || day < 1 || day > lunarMonthDays(year, month, isLeap)) return null;
        return lunarDate(year, month, day, isLeap);
    }

    function solarToLunar(year, month, day) {
        if (![year, month, day].every(Number.isInteger) || year < BASE_YEAR || year > 2100 ||
            month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) {
            return null;
        }
        // 只对日期做差，避免本地夏令时造成不足整天的偏移。
        let offset = (Date.UTC(year, month - 1, day) - EPOCH) / DAY_MS;
        if (offset < 0) return lunarDate(1899, 12, day, false); // 1900-01-01 即己亥年腊月初一
        let index = 0;
        while (offset >= years[index].days) {
            offset -= years[index++].days;
        }
        for (const item of years[index].months) {
            if (offset < item.days) return lunarDate(BASE_YEAR + index, item.month, offset + 1, item.isLeap);
            offset -= item.days;
        }
        return null;
    }

    function hourToShift(hour) {
        if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
        return Math.floor((hour + 1) / 2) % 12 + 1; // 23、0 点为子时，1、2 点为丑时
    }

    // 由同一份年、月表逆推，避免按两套历法处理手填闰月。
    function lunarToSolar(year, month, day, isLeap = false) {
        if (!fromLunar(year, month, day, isLeap)) return null;
        const index = year - BASE_YEAR;
        let offset = day - 1;
        for (let i = 0; i < index; i++) offset += years[i].days;
        for (const entry of years[index].months) {
            if (entry.month === month && entry.isLeap === isLeap) break;
            offset += entry.days;
        }
        const d = new Date(EPOCH + offset * DAY_MS);
        return {year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate()};
    }

    return { solarToLunar, lunarToSolar, fromLunar, lunarMonthDays, hourToShift };
})();

var YAO_LABELS = ["初", "二", "三", "四", "五", "上"];

var XIANTIAN_TRIGRAM = [null, '☰','☱','☲','☳','☴','☵','☶','☷'];

var TRIGRAM_TO_BINARY = {
    '☰':'111','☱':'110','☲':'101','☳':'100',
    '☴':'011','☵':'010','☶':'001','☷':'000'
};

var TRIGRAM_WUXING = {
    '☰':'金','☱':'金','☲':'火','☳':'木',
    '☴':'木','☵':'水','☶':'土','☷':'土'
};

var WUXING_SHENG = { '木':'火','火':'土','土':'金','金':'水','水':'木' };
var WUXING_KE   = { '木':'土','土':'水','水':'火','火':'金','金':'木' };

var currentMode = 'tongqian';
var currentLiurenSubMode = 'lunar';
var isCrossModeActive = false;

// --- 交叉起卦命运等级 ---

const CROSS_FATE = {
    5: { label: '相生相扶', text: '按这套规则，体用相生，五格与三才也没有触发降级。可以把这份呼应当作一个话题，请家人各讲一件与名字寓意相近的真实经历。' },
    4: { label: '相辅相成', text: '合参结果偏向互相配合。回想别人第一次听到名字时的印象，再和自己最喜欢的那层含义对照，看看两者有哪些地方相通。' },
    3: { label: '有同有异', text: '几种看法组合起来落在中间。你可以分别看字义、声调和家人取名时的愿望，试着找出自己最愿意保留的部分。' },
    2: { label: '侧重不同', text: '笔画和生辰在这个算法里得到的方向有些差别。若名字寄托的期待和你的兴趣不同，先和家人谈谈期待从何而来，再讲自己的选择。' },
    1: { label: '留意分歧', text: '这一级可能来自体用受制，也可能来自几项数理叠加。分数不能判断人的前途，更不必因此改名。日常称呼是否舒服、字义是否喜欢，更值得亲自确认。' }
};

// [FIX B3] COMPOUND_SURNAMES 去重：移除 司马/宇文/慕容/诸葛/欧阳/梁丘 重复条目
var COMPOUND_SURNAMES = {
    '歐陽':1,'司馬':1,'諸葛':1,
    '欧阳':1,'司马':1,'上官':1,'诸葛':1,'夏侯':1,'慕容':1,'宇文':1,
    '端木':1,'皇甫':1,'令狐':1,'尉迟':1,'公孙':1,'长孙':1,'轩辕':1,
    '申屠':1,'独孤':1,'司徒':1,'司空':1,'司寇':1,'鲜于':1,
    '淳于':1,'钟离':1,'万俟':1,'单于':1,'沮渠':1,'拓跋':1,
    '赫连':1,'呼延':1,'闾丘':1,'梁丘':1,'左丘':1,'东门':1,
    '西门':1,'南宫':1,'第五':1,'公羊':1,'公冶':1,'宗政':1,'濮阳':1,
    '太史':1,'叔孙':1,'仲孙':1,'闻人':1,'东方':1,
    '百里':1,'微生':1,'即墨':1,'公西':1,'颛孙':1,'子车':1
};

function castOnce() {
    const coins = [Math.random(), Math.random(), Math.random()];
    const heads = coins.filter(c => c >= 0.5).length;
    const type = (heads === 2 || heads === 0) ? 'yang' : 'yin';
    const changing = (heads === 3 || heads === 0);
    return { type, changing, value: (type === 'yang' ? 1 : 0) };
}

function castJiaoBei() {
    var r = Math.random();
    if (r < 0.5) {
        return { type: 'shengbei', label: '圣杯', yao: { type: 'yang', changing: false, value: 1 } };
    } else if (r < 0.75) {
        return { type: 'xiaobei', label: '笑杯', yao: { type: 'yin', changing: false, value: 0 } };
    } else {
        return { type: 'yinbei', label: '阴杯', yao: { type: 'yang', changing: true, value: 1 } };
    }
}

// 数据表先写上卦、后写下卦，每组三爻从下往上。掷爻和爻辞则从初爻排到上爻。
// 两种顺序之间只交换前后三位，互卦和变爻始终按实际爻序计算。
function swapTrigrams(bits) {
    return bits.slice(3) + bits.slice(0, 3);
}

function guaToYaoLines(gua, dongYao = 0) {
    return swapTrigrams(gua.binary).split('').map((bit, i) => ({
        value: Number(bit), type: bit === '1' ? 'yang' : 'yin', changing: i + 1 === dongYao
    }));
}

function findGua(yaoLines) {
    const bits = yaoLines.map(y => y.value).join('');
    return GUA_BY_BINARY[swapTrigrams(bits)] || null;
}

function getBianGua(benGua, yaoLines) {
    const indices = [];
    const bits = yaoLines.map((y, i) => {
        if (y.changing) { indices.push(i); return 1 - y.value; }
        return y.value;
    }).join('');
    return { gua: indices.length ? GUA_BY_BINARY[swapTrigrams(bits)] : null, indices };
}

function getInterpretationFocus(benGua, bianGua, changingIndices) {
    const count = changingIndices.length;
    const result = { type: '', primary: '', secondary: '' };

    if (count === 0) {
        result.type = 'ben-gua-judgement';
        result.primary = benGua.judgement;
    } else if (count === 1) {
        const idx = changingIndices[0];
        result.type = 'changing-yao';
        result.primary = benGua.lines[idx];
    } else if (count === 2) {
        const maxIdx = Math.max(...changingIndices);
        const minIdx = Math.min(...changingIndices);
        result.type = 'two-changing-yao';
        result.primary = benGua.lines[maxIdx];
        result.secondary = benGua.lines[minIdx];
    } else if (count === 3) {
        result.type = 'three-changing-yao';
        result.primary = benGua.judgement;
        if (bianGua) result.secondary = bianGua.judgement;
    } else if (count === 4) {
        const unchanged = [0, 1, 2, 3, 4, 5].filter(i => !changingIndices.includes(i));
        const unchangedMin = Math.min(...unchanged);
        const unchangedMax = Math.max(...unchanged);
        result.type = 'four-changing-yao';
        if (bianGua) {
            result.primary = bianGua.lines[unchangedMin];
            result.secondary = bianGua.lines[unchangedMax];
        }
    } else if (count === 5) {
        const unchangedIdx = [0, 1, 2, 3, 4, 5].find(i => !changingIndices.includes(i));
        result.type = 'five-changing-yao';
        if (bianGua && unchangedIdx !== undefined) {
            result.primary = bianGua.lines[unchangedIdx];
        }
    } else if (count === 6) {
        result.type = 'six-changing-yao';
        if (benGua.id === 1 && benGua.yong) {
            result.primary = benGua.yong;
        } else if (benGua.id === 2 && benGua.yong) {
            result.primary = benGua.yong;
        } else {
            if (bianGua) result.primary = bianGua.judgement;
            if (!result.primary) result.primary = benGua.judgement || '';
        }
    }

    return result;
}

function getYaoLabel(index, type) {
    if (index < 0 || index > 5) {
        console.warn(`[getYaoLabel] invalid index: ${index}`);
        return '';
    }
    const pos = YAO_LABELS[index];
    if (index === 5) {
        return type === 'yang' ? '上九' : '上六';
    }
    if (index === 0) {
        return type === 'yang' ? '初九' : '初六';
    }
    return type === 'yang' ? '九' + pos : '六' + pos;
}

// --- 音效系统 ---

var audioCtx = null;
function ensureAudio() {
    if (elById('btn-sound').getAttribute('aria-pressed') === 'false') return null;
    if (!audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) { console.warn('[audio] AudioContext not available:', e); }
    }
    return audioCtx;
}

function playCastSound() {
    try {
        var ctx = ensureAudio();
        if (!ctx) return;
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = 800;
        o.type = 'sine';
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        o.start();
        o.stop(ctx.currentTime + 0.1);
    } catch(e) { console.warn('[audio] playCastSound failed:', e); }
}

function playChangingSound() {
    try {
        var ctx = ensureAudio();
        if (!ctx) return;
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = 1200;
        o.type = 'sine';
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        o.start();
        o.stop(ctx.currentTime + 0.2);
    } catch(e) { console.warn('[audio] playChangingSound failed:', e); }
}

// 每个子模式独立保留本页结果。输入内容仅留在内存中。
const readings = new Map();
const elById = id => document.getElementById(id);
const symbols = '子丑寅卯辰巳午未申酉戌亥';
const modeInfo = {
    tongqian: ['controls', '铜钱掷爻', '默念所问之事，三枚铜钱连掷六次成卦。'],
    daily: ['daily-controls', '每日一卦', '依当地日期取卦，今日重看仍是同一卦。'],
    lot: ['lot-controls', '灵签', '心有所问，从六十四支签中抽取一支。'],
    meihua: ['meihua-controls', '梅花易数', '输入三个 1 到 9999 之间的整数，也可按时间起卦。'],
    birth: ['birthday-controls', '生辰八字', '填写出生地当时的日期与时间，按 24 小时制输入，分钟留空按整点。'],
    name: ['name-controls', '姓名起卦', '输入中文姓名看笔画与五格。选择交叉分析，可加入公历生辰和八字命盘。'],
    jiaobei: ['jiaobei-controls', '掷筊问杯', '连掷六次，从初爻到上爻，记录每一次杯象。'],
    liuren: ['liuren-controls', '掐指小六壬', '按月、日、时三步推算。农历时辰编号从子时 1 到亥时 12。']
};
let castingToken = 0;
let visibleReading = null;

function readingKey() {
    if (currentMode === 'name' && isCrossModeActive) return 'cross';
    if (currentMode === 'liuren' && currentLiurenSubMode === 'solar') return 'solar';
    return currentMode;
}

function formatAlmanac({lunarYear, lunarMonth, lunarDay, isLeap}, hour) {
    const stem = '甲乙丙丁戊己庚辛壬癸'[(lunarYear - 4) % 10];
    const branch = symbols[(lunarYear - 4) % 12];
    const month = ['正','二','三','四','五','六','七','八','九','十','冬','腊'][lunarMonth - 1];
    const day = lunarDay === 20 ? '二十' : lunarDay === 30 ? '三十' :
        '初十廿'[Math.floor((lunarDay - 1) / 10)] + '一二三四五六七八九十'[(lunarDay - 1) % 10];
    return stem + branch + '年 ' + (isLeap ? '闰' : '') + month + '月' + day +
        ' ' + symbols[LunarCalendar.hourToShift(hour) - 1] + '时';
}

function refreshDate() {
    const now = new Date();
    elById('today').textContent = now.toLocaleDateString('zh-CN', {
        year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
    });
    const lunar = LunarCalendar.solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate());
    elById('lunar-today').textContent = lunar ? formatAlmanac(lunar, now.getHours()) : '';
    const daily = readings.get('daily');
    if (daily && daily.castDate !== Journal.day(now)) {
        readings.delete('daily');
        if (currentMode === 'daily') clearStage();
    }
}

function clearStage() {
    visibleReading = null;
    const display = elById('gua-display');
    display.replaceChildren();
    display.className = '';
    elById('result').classList.add('hidden');
    elById('btn-read').hidden = elById('btn-top').hidden = true;
    for (const id of ['gua-name', 'gua-symbol', 'gua-interpretation', 'save-status', 'messages']) {
        elById(id).replaceChildren();
    }
    elById('prompt').textContent = modeInfo[currentMode][1];
    elById('hint').textContent = readingKey() === 'solar'
        ? '填写当地公历时间，自动换算农历日期和时辰。' : modeInfo[currentMode][2];
}

function showReading(key, result, restore = false) {
    if (!result.castDate) result.castDate = Journal.day();
    readings.set(key, result);
    if (key !== readingKey()) return;
    clearStage();
    visibleReading = { key, result };
    const display = elById('gua-display');
    const section = elById('result');
    const heading = elById('gua-name');
    if (key === 'solar' || key === 'liuren') {
        Animation.animateLiuren(display, result);
        renderLiurenResult(result);
    } else if (result.upper) {
        display.className = 'meihua-mode';
        for (const trigram of [result.upper, result.lower]) {
            const symbol = document.createElement('span');
            symbol.className = 'meihua-trigram';
            symbol.textContent = trigram.symbol;
            display.append(symbol);
        }
        renderResult(result);
        if (key === 'birth') {
            const l = result.lunar;
            const origin = document.createElement('p');
            origin.className = 'stroke-detail';
            origin.textContent = '农历' + l.lunarYear + '年' + (l.isLeap ? '闰' : '') +
                l.lunarMonth + '月' + l.lunarDay + '日 · ' + symbols[result.shichen - 1] + '时';
            elById('gua-interpretation').prepend(origin);
        }
    } else {
        if (result.cups) {
            display.className = 'cups';
            result.cups.forEach(cup => Animation.animateJiaobei(display, cup));
        } else {
            result.yaoLines.forEach(line => Animation.drawGua(display, line));
        }
        renderResult(result);
        if (key === 'lot') heading.prepend('第' + result.benGua.id + '签 · ');
        if (key === 'daily') heading.prepend('今日 · ');
    }
    if (result.chart) elById('gua-interpretation').prepend(BirthPanel.render(result.chart));
    elById('prompt').textContent = heading.textContent;
    if (key === 'daily') elById('hint').textContent = result.castDate + ' · 一日一卦';
    if (key === 'lot') elById('hint').textContent = result.benGua.judgement;
    section.classList.remove('hidden');
    elById('btn-read').hidden = false;
    if (!restore) openReading();
}

function openReading() {
    const section = elById('result');
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
}

function returnToDial() {
    elById('prompt').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
}

function restoreReading() {
    const key = readingKey();
    const result = readings.get(key);
    if (result) showReading(key, result, true);
    else clearStage();
}

function switchMode(mode) {
    if (!Object.hasOwn(modeInfo, mode)) return;
    castingToken++;
    currentMode = mode;
    for (const [id, [controls]] of Object.entries(modeInfo)) {
        const tab = elById('tab-' + id);
        tab.classList.toggle('active', mode === id);
        tab.setAttribute('aria-pressed', String(mode === id));
        elById(controls).classList.toggle('hidden', mode !== id);
    }
    elById('app').dataset.mode = mode;
    elById('app').classList.toggle('form-mode', ['birth', 'meihua', 'name', 'liuren'].includes(mode));
    elById('dial-art').setAttribute('href', '#art-' + mode);
    elById('liuren-tab-lunar').setAttribute('aria-pressed', String(currentLiurenSubMode === 'lunar'));
    elById('liuren-tab-solar').setAttribute('aria-pressed', String(currentLiurenSubMode === 'solar'));
    elById('btn-cast').disabled = elById('btn-jiaobei').disabled = false;
    elById('btn-cast').textContent = readings.has('tongqian') ? '再掷一卦' : '掷爻起卦';
    elById('btn-jiaobei').textContent = readings.has('jiaobei') ? '再掷一卦' : '掷杯';
    refreshDate();
    restoreReading();
}

function castFromLines(key, yaoLines, cups) {
    const benGua = findGua(yaoLines);
    const { gua: bianGua, indices: changingIndices } = getBianGua(benGua, yaoLines);
    const focus = getInterpretationFocus(benGua, bianGua, changingIndices);
    showReading(key, { benGua, bianGua, changingIndices, focus, yaoLines, cups });
}

async function animatedCast(key, button) {
    const token = ++castingToken;
    const cups = key === 'jiaobei' ? [] : null;
    const lines = [];
    const display = elById('gua-display');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearStage();
    button.disabled = true;
    if (cups) display.className = 'cups';
    try {
        for (let i = 0; i < 6; i++) {
            button.textContent = (cups ? '掷杯' : '掷爻') + ' · ' + (i + 1) + ' / 6';
            if (cups) {
                const cup = castJiaoBei();
                cups.push(cup);
                lines.push(cup.yao);
                Animation.animateJiaobei(display, cup);
            } else {
                const line = castOnce();
                lines.push(line);
                Animation.animateCoinFlip(display, line);
                if (!reduced) {
                    playCastSound();
                    if (line.changing) setTimeout(() => { if (token === castingToken) playChangingSound(); }, 180);
                }
            }
            if (!reduced) await new Promise(resolve => setTimeout(resolve, cups ? 620 : 440));
            if (token !== castingToken) return;
        }
        castFromLines(key, lines, cups);
    } finally {
        if (token === castingToken) {
            button.disabled = false;
            button.textContent = '再掷一卦';
        }
    }
}

function showDateLimit() {
    elById('messages').textContent = '校正后的日期超出历表范围，请检查出生地、时区和日期。';
}

function computeChart(key, date, hour) {
    try {
        return BirthPanel.compute(key, date, hour);
    } catch (error) {
        elById('messages').textContent = error instanceof RangeError ? error.message : '命盘暂时无法生成，请重新加载完整页面。';
        if (!(error instanceof RangeError)) console.error(error);
        return null;
    }
}

function doBirthCast() {
    const inputs = ['year', 'month', 'day', 'hour'].map(field => elById('birth-' + field));
    inputs.forEach(input => input.classList.remove('error'));
    const lunar = document.querySelector('input[name=calendar]:checked').value === 'lunar';
    const values = inputs.map(readWholeNumber);
    const leap = lunar && elById('birth-leap').checked;
    const [year, month, day, hour] = values;
    let result = birthCast(...values, lunar, leap);
    if (!result) {
        const first = inputs.find(input => !input.value || !input.validity.valid) || inputs[2];
        first.classList.add('error');
        first.focus();
        elById('messages').textContent = '请核对日期和小时，农历闰月需与当年的历法一致。';
        return;
    }
    const date = lunar ? LunarCalendar.lunarToSolar(year, month, day, leap) : {year, month, day};
    const chart = computeChart('birth', date, hour);
    if (!chart) return;
    const t = chart.effective;
    if (t.year === date.year && t.month === date.month && t.day === date.day) {
        result = birthCast(year, month, day, t.hour, lunar, leap);
    } else {
        result = birthCast(t.year, t.month, t.day, t.hour);
    }
    if (!result) return showDateLimit();
    showReading('birth', { ...result, chart });
}

function toggleCross(active) {
    isCrossModeActive = active;
    elById('birth-controls').classList.toggle('hidden', !active);
    elById('btn-name-cast').classList.toggle('hidden', active);
    elById('btn-toggle-cross').textContent = active ? '返回姓名起卦' : '交叉分析';
    elById('btn-toggle-cross').setAttribute('aria-expanded', String(active));
    restoreReading();
}

function resetReading() {
    readings.delete(readingKey());
    const panel = elById(modeInfo[currentMode][0]);
    panel.querySelectorAll('input').forEach(field => {
        if (field.type === 'number' || field.type === 'text') field.value = '';
        if (field.type === 'checkbox') field.checked = false;
        field.classList.remove('error');
    });
    if (currentMode === 'birth' || currentMode === 'name') BirthPanel.reset(currentMode === 'name' ? 'cross' : 'birth');
    if (readingKey() === 'solar') {
        const now = new Date();
        elById('liuren-sel-year').value = now.getFullYear();
        elById('liuren-sel-month').value = now.getMonth() + 1;
        updateLiurenDayOptions();
        elById('liuren-sel-day').value = now.getDate();
        elById('liuren-sel-hour').value = now.getHours();
        elById('liuren-sel-minute').value = now.getMinutes();
    }
    if (currentMode === 'name') {
        readings.delete('name');
        readings.delete('cross');
    }
    switchMode(currentMode);
    elById('tab-' + currentMode).focus();
    elById('app').scrollIntoView({block: 'start'});
}

document.addEventListener('DOMContentLoaded', () => {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
            const worker = registration.installing;
            if (!worker || registration.active) return;
            const update = () => {
                if (worker.state === 'redundant' && !registration.active) {
                    elById('offline-status').textContent = '离线资源未就绪，请联网刷新。';
                }
            };
            worker.addEventListener('statechange', update);
            update();
        }).catch(error => {
            console.warn('离线资源未就绪', error);
            elById('offline-status').textContent = '离线资源未就绪，请联网刷新。';
        });
    }
    BirthPanel.init();
    document.querySelectorAll('.place').forEach(panel => {
        panel.addEventListener('placechange', () => {
            const key = panel.id.split('-')[0];
            readings.delete(key);
            if (readingKey() === key) clearStage();
        });
    });
    Journal.init();
    switchMode('tongqian');
    document.addEventListener('visibilitychange', refreshDate);
    window.addEventListener('pageshow', refreshDate);
    setInterval(refreshDate, 60000);
    for (const key of Object.keys(modeInfo)) {
        elById('tab-' + key).addEventListener('click', () => {
            switchMode(key);
            returnToDial();
        });
    }
    const onClick = (id, fn) => elById(id).addEventListener('click', fn);
    onClick('btn-sound', event => {
        const button = event.currentTarget;
        const enabled = button.getAttribute('aria-pressed') === 'false';
        button.setAttribute('aria-pressed', String(enabled));
        button.title = enabled ? '关闭掷爻音效' : '打开掷爻音效';
    });
    onClick('btn-read', openReading);
    onClick('btn-top', returnToDial);
    const topButton = elById('btn-top');
    const reading = elById('result');
    window.addEventListener('scroll', () => {
        topButton.hidden = !visibleReading || reading.getBoundingClientRect().top > 32;
    }, { passive: true });
    onClick('btn-cast', event => animatedCast('tongqian', event.currentTarget));
    onClick('btn-jiaobei', event => animatedCast('jiaobei', event.currentTarget));
    onClick('btn-daily-cast', () => {
        const now = new Date();
        // Use local calendar components so daylight-saving changes cannot shift the day.
        const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
        const gua = GUA_DATA[((day * 37) % 64 + 64) % 64];
        castFromLines('daily', guaToYaoLines(gua));
    });
    onClick('btn-lot-cast', () => {
        const gua = GUA_DATA[Math.floor(Math.random() * GUA_DATA.length)];
        castFromLines('lot', guaToYaoLines(gua));
    });
    onClick('btn-birth-cast', doBirthCast);
    document.querySelectorAll('input[name=calendar]').forEach(control => {
        control.addEventListener('change', () => {
            elById('leap-choice').hidden = control.value !== 'lunar';
            readings.delete('birth');
            clearStage();
        });
    });
    onClick('btn-meihua-cast', doMeihuaCast);
    onClick('btn-meihua-random', () => {
        for (let i = 1; i <= 3; i++) elById('input-num' + i).value = Math.floor(Math.random() * 999) + 1;
        doMeihuaCast();
    });
    onClick('btn-meihua-time', () => {
        const now = new Date();
        const total = now.getFullYear() + now.getMonth() + 1 + now.getDate();
        const sum = total + LunarCalendar.hourToShift(now.getHours());
        elById('input-num1').value = total % 8 || 8;
        elById('input-num2').value = sum % 8 || 8;
        elById('input-num3').value = sum % 6 || 6;
        doMeihuaCast();
    });
    onClick('btn-name-cast', doNameCast);
    onClick('btn-toggle-cross', () => toggleCross(!isCrossModeActive));
    onClick('btn-cross-cast', doCrossCast);
    onClick('btn-liuren-cast', doLiuren);
    onClick('btn-liuren-solar', doLiurenSolar);
    onClick('liuren-tab-lunar', () => switchLiurenSubMode('lunar'));
    onClick('liuren-tab-solar', () => switchLiurenSubMode('solar'));
    onClick('btn-reset', resetReading);
    onClick('btn-save', () => {
        if (visibleReading) Journal.save(visibleReading.key, visibleReading.result);
    });
    onClick('btn-share', () => {
        if (visibleReading) Journal.download(visibleReading.key, visibleReading.result);
    });
    document.querySelectorAll('main input, main select').forEach(input => {
        if (input.type === 'number' && input.dataset.field !== 'longitude') input.inputMode = 'numeric';
        input.addEventListener('input', () => {
            input.classList.remove('error');
            readings.delete(readingKey());
            if (currentMode === 'name' && input.id === 'input-name') {
                readings.delete('cross');
                readings.delete('name');
            }
            clearStage();
        });
        input.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || event.isComposing) return;
            const panel = elById(modeInfo[currentMode][0]);
            const action = [...panel.querySelectorAll('.btn-primary')].find(btn => btn.offsetWidth > 0);
            if (action) { event.preventDefault(); action.click(); }
        });
    });
    elById('main-stage').addEventListener('click', event => {
        if (!event.target.closest('.btn-primary')) return;
        if (visibleReading || elById('messages').textContent) return;
        const invalid = [...document.querySelectorAll('input.error')].find(input => input.offsetWidth > 0);
        if (!invalid) return;
        if (!elById('messages').textContent) {
            elById('messages').textContent = invalid.id === 'input-name'
                ? '请输入至少两个汉字，遇到未收录的字请更换姓名。' : '请核对标记的字段，填写范围内的整数和有效日期。';
        }
        invalid.focus();
    });
});

// 所有六十四卦结果共用一套解签。姓名、出生日期等输入只在当前页面展示。
function renderResult(result) {
    const {benGua, strokes, lunar, shichen, upper, lower, dongYao} = result;
    elById('gua-name').textContent = benGua.name + ' ' + benGua.symbol;
    elById('gua-symbol').textContent = benGua.symbol;
    const fragment = document.createDocumentFragment();
    if (strokes) {
        const detail = document.createElement('div');
        detail.className = 'stroke-detail';
        const letters = [...strokes.surnameChars, ...strokes.givenChars];
        detail.textContent = letters.map(x => x.char + ' ' + x.stroke + '画').join(' / ');
        const origin = document.createElement('p');
        origin.className = 'stroke-sum';
        origin.textContent = lunar
            ? '农历' + lunar.lunarYear + '年' + (lunar.isLeap ? '闰' : '') + lunar.lunarMonth + '月' +
                lunar.lunarDay + '日 ' + symbols[shichen - 1] + '时。姓加年支取上卦，名加农历月取下卦，日加时辰取动爻。'
            : '姓 ' + strokes.surnameStrokes + ' 画，名 ' + strokes.givenStrokes + ' 画，共 ' + strokes.totalStrokes + ' 画。';
        detail.append(origin);
        fragment.append(detail);
        Readings.nameCard(fragment, result);
    }
    if (upper) {
        const source = document.createElement('p');
        source.className = 'meihua-source';
        source.textContent = '上卦 ' + upper.xiantianNum + ' ' + upper.symbol +
            '　下卦 ' + lower.xiantianNum + ' ' + lower.symbol + '　动在第 ' + dongYao + ' 爻';
        fragment.append(source);
    }
    Readings.appendGua(fragment, result);
    if (strokes) renderWuge(result, fragment);
    elById('gua-interpretation').replaceChildren(fragment);
}

function numberToTrigram(n) {
    let num = n % 8;
    if (num === 0) num = 8;
    return { symbol: XIANTIAN_TRIGRAM[num], xiantianNum: num };
}

function meihuaCast(num1, num2, num3) {
    const upper = numberToTrigram(num1);
    const lower = numberToTrigram(num2);
    const dongYao = num3 % 6 === 0 ? 6 : num3 % 6;
    const binary = TRIGRAM_TO_BINARY[upper.symbol] + TRIGRAM_TO_BINARY[lower.symbol];
    const benGua = GUA_BY_BINARY[binary];
    const huGua = calcHuGua(benGua);
    const { gua: bianGua, indices } = getBianGua(benGua, guaToYaoLines(benGua, dongYao));
    const tiYong = calcTiYong(upper, lower, dongYao);
    const shengke = judgeShengKe(TRIGRAM_WUXING[tiYong.tiGua.symbol], TRIGRAM_WUXING[tiYong.yongGua.symbol]);
    const focus = getInterpretationFocus(benGua, bianGua, indices);
    return { upper, lower, dongYao, benGua, huGua, bianGua, tiYong, shengke, focus };
}

function calcHuGua(benGua) {
    const lines = swapTrigrams(benGua.binary);
    // 上互取第三至第五爻，下互取第二至第四爻。
    return GUA_BY_BINARY[lines.slice(2, 5) + lines.slice(1, 4)];
}

// 年月日时法。公历先转农历，闰月沿用本月月序。两种输入均使用 0–23 点。
function birthCast(year, month, day, hour, isLunar = false, isLeap = false) {
    const lunar = isLunar ? LunarCalendar.fromLunar(year, month, day, isLeap)
        : LunarCalendar.solarToLunar(year, month, day);
    const shichen = LunarCalendar.hourToShift(hour);
    if (!lunar || !shichen) return null;
    const base = lunar.yearZhiNum + lunar.lunarMonth + lunar.lunarDay;
    return { ...meihuaCast(base, base + shichen, base + shichen), lunar, shichen };
}

function calcTiYong(upper, lower, dongYao) {
    if (dongYao >= 1 && dongYao <= 3) {
        return { tiGua: upper, yongGua: lower };
    } else {
        return { tiGua: lower, yongGua: upper };
    }
}

function judgeShengKe(tiWuxing, yongWuxing) {
    if (WUXING_SHENG[yongWuxing] === tiWuxing) return { relation: '用生体', judgment: '大吉', level: 5 };
    if (tiWuxing === yongWuxing)               return { relation: '体用比和', judgment: '吉', level: 4 };
    if (WUXING_KE[tiWuxing] === yongWuxing)    return { relation: '体克用', judgment: '小吉', level: 3 };
    if (WUXING_SHENG[tiWuxing] === yongWuxing) return { relation: '体生用', judgment: '泄气', level: 2 };
    if (WUXING_KE[yongWuxing] === tiWuxing)    return { relation: '用克体', judgment: '凶', level: 1 };
    return { relation: '未知', judgment: '', level: 0 };
}

// number 输入框也允许指数和小数。先核对十进制整数文本，避免 parseInt 静默截断。
function readWholeNumber(input) {
    const text = input.value.trim();
    return /^\d+$/.test(text) ? Number(text) : NaN;
}

function validateMeihuaInput() {
    const inputs = [
        document.getElementById('input-num1'),
        document.getElementById('input-num2'),
        document.getElementById('input-num3')
    ];
    let valid = true;

    inputs.forEach(inp => {
        const num = readWholeNumber(inp);
        inp.classList.remove('error');
        if (!Number.isInteger(num) || num < 1 || num > 9999) {
            inp.classList.add('error');
            valid = false;
        }
    });

    return valid;
}

function doMeihuaCast() {
    if (!validateMeihuaInput()) return;

    const result = meihuaCast(
        Number(document.getElementById('input-num1').value),
        Number(document.getElementById('input-num2').value),
        Number(document.getElementById('input-num3').value)
    );
    showReading('meihua', result);
}

// --- 姓名起卦 ---

function parseName(name) {
    if (typeof name !== 'string') return null;
    name = name.trim();
    if (name.length === 0) return null;
    if (name.length === 2) {
        return { type: 'single-single', surname: [name[0]], given: [name[1]] };
    }
    if (name.length === 3) {
        if (COMPOUND_SURNAMES[name.substring(0, 2)]) {
            return { type: 'compound-single', surname: [name[0], name[1]], given: [name[2]] };
        }
        return { type: 'single-double', surname: [name[0]], given: [name[1], name[2]] };
    }
    if (name.length >= 4) {
        if (COMPOUND_SURNAMES[name.substring(0, 2)]) {
            return { type: 'compound-double', surname: [name[0], name[1]], given: name.substring(2).split('') };
        }
        return { type: 'single-triple', surname: [name[0]], given: name.substring(1).split('') };
    }
    return null;
}

function calcNameStrokes(parsed) {
    function lookup(char) {
        const stroke = STROKE_MAP.get(char);
        return { char, stroke, found: Number.isInteger(stroke) && stroke > 0 };
    }
    var surnameChars = parsed.surname.map(lookup);
    var givenChars = parsed.given.map(lookup);
    var surnameStrokes = surnameChars.reduce(function (s, x) { return s + (x.stroke || 0); }, 0);
    var givenStrokes = givenChars.reduce(function (s, x) { return s + (x.stroke || 0); }, 0);
    var totalStrokes = surnameStrokes + givenStrokes;
    var missing = surnameChars.concat(givenChars).filter(function (x) { return !x.found; });
    return { surnameChars: surnameChars, givenChars: givenChars, surnameStrokes: surnameStrokes, givenStrokes: givenStrokes, totalStrokes: totalStrokes, missing: missing };
}

function nameCast(name) {
    var parsed = parseName(name);
    if (!parsed) return null;

    var strokes = calcNameStrokes(parsed);
    if (strokes.missing.length > 0 || strokes.surnameStrokes === 0 || strokes.givenStrokes === 0) return null;

    return {
        ...meihuaCast(strokes.surnameStrokes, strokes.givenStrokes, strokes.totalStrokes),
        parsed,
        strokes
    };
}

// --- 交叉起卦 (姓名+生辰) ---

/**
 * crossCast 姓名+生辰交叉起卦
 * @param {string} name 姓名
 * @param {number} year 公历年
 * @param {number} month 公历月
 * @param {number} day 公历日
 * @param {number} hour 小时(0-23)
 */
function crossCast(name, year, month, day, hour) {
    var parsed = parseName(name);
    if (!parsed) return null;

    var strokes = calcNameStrokes(parsed);
    if (strokes.missing.length > 0 || strokes.surnameStrokes === 0 || strokes.givenStrokes === 0) return null;

    var lunar = LunarCalendar.solarToLunar(year, month, day);
    var shichen = LunarCalendar.hourToShift(hour);

    if (!lunar || !shichen) return null;

    const reading = meihuaCast(
        strokes.surnameStrokes + lunar.yearZhiNum,
        strokes.givenStrokes + lunar.lunarMonth,
        lunar.lunarDay + shichen
    );
    var fateLevel = reading.shengke.level;

    // 【FIX A3】交叉参考五格数理评分调整 fateLevel
    var wuge = calcWuge({ parsed: parsed, strokes: strokes });
    var badCount = 0;
    var wugeKeys = ['tian', 'ren', 'di', 'zong', 'wai'];
    for (var wk = 0; wk < wugeKeys.length; wk++) {
        var level = wuge[wugeKeys[wk]].judgment.level;
        if (level === '凶' || level === '大凶') badCount++;
    }
    // badCount>=2 → 降1级；>=3 → 降2级；>=4 → 降3级
    if (badCount >= 4) {
        fateLevel = Math.max(1, fateLevel - 3);
    } else if (badCount >= 3) {
        fateLevel = Math.max(1, fateLevel - 2);
    } else if (badCount >= 2) {
        fateLevel = Math.max(1, fateLevel - 1);
    }
    // 三才凶 → 额外降1级
    if (wuge.sancai && wuge.sancai.judgment && wuge.sancai.judgment.indexOf('凶') !== -1) {
        fateLevel = Math.max(1, fateLevel - 1);
    }

    return { ...reading, parsed, strokes, lunar, shichen, fateLevel, wuge };
}

function doCrossCast() {
    var nameInput = document.getElementById('input-name');
    var yearInput = document.getElementById('input-birth-year');
    var monthInput = document.getElementById('input-birth-month');
    var dayInput = document.getElementById('input-birth-day');
    var hourInput = document.getElementById('input-birth-hour');

    nameInput.classList.remove('error');
    yearInput.classList.remove('error');
    monthInput.classList.remove('error');
    dayInput.classList.remove('error');
    hourInput.classList.remove('error');

    var name = nameInput.value.trim();
    var year = readWholeNumber(yearInput);
    var month = readWholeNumber(monthInput);
    var day = readWholeNumber(dayInput);
    var hour = readWholeNumber(hourInput);

    if (name.length < 2) { nameInput.classList.add('error'); return; }
    if (isNaN(year) || year < 1900 || year > 2100) { yearInput.classList.add('error'); return; }
    if (isNaN(month) || month < 1 || month > 12) { monthInput.classList.add('error'); return; }
    if (!LunarCalendar.solarToLunar(year, month, day)) { dayInput.classList.add('error'); return; }
    if (isNaN(hour) || hour < 0 || hour > 23) { hourInput.classList.add('error'); return; }

    const chart = computeChart('cross', {year, month, day}, hour);
    if (!chart) return;
    const t = chart.effective;
    if (!LunarCalendar.solarToLunar(t.year, t.month, t.day)) return showDateLimit();
    var result = crossCast(name, t.year, t.month, t.day, t.hour);
    if (!result) {
        nameInput.classList.add('error');
        return;
    }

    showReading('cross', { ...result, chart });
}

function doNameCast() {
    var input = document.getElementById('input-name');
    var name = input.value.trim();

    input.classList.remove('error');

    if (name.length < 2) {
        input.focus();
        input.classList.add('error');
        return;
    }

    var result = nameCast(name);
    if (!result) {
        input.classList.add('error');
        return;
    }

    showReading('name', result);
}

// --- 小六壬 (Xiao Liu Ren) ---

var LIUREN_DATA = [
    { name: '大安', judgment: '身不动时', meaning: '大安事事昌，求谋在东方，失物去不远，宅舍保安康。行人身未动，病者主无妨，将军回田野，仔细与推详。', level: 5, color: '#4caf50', element: '木', direction: '东' },
    { name: '留连', judgment: '卒未归时', meaning: '留连事难成，求谋日不明，官事只宜缓，去者未回程。失物南方见，急讨方称心，更须防口舌，人口且平平。', level: 2, color: '#e05555', element: '水', direction: '南' },
    { name: '速喜', judgment: '人便至时', meaning: '速喜喜来临，求财向南行，失物申午未，逢人路上寻。官事有福德，病者无祸侵，田宅六畜吉，行人有信音。', level: 4, color: '#2196f3', element: '火', direction: '南' },
    { name: '赤口', judgment: '官事凶时', meaning: '赤口主口舌，官非切要防，失物急去寻，行人有惊慌。鸡犬多作怪，病者出西方，更须防诅咒，恐怕染瘟癀。', level: 1, color: '#d32f2f', element: '金', direction: '西' },
    { name: '小吉', judgment: '人来喜时', meaning: '小吉最吉昌，路上好商量，阴人来报喜，失物在坤方。行人立便至，交关真是强，凡事皆和合，病者叩穹苍。', level: 5, color: '#4caf50', element: '木', direction: '坤(西南)' },
    { name: '空亡', judgment: '音信稀时', meaning: '空亡事不长，阴人小乖张，求财无利益，行人有灾殃。失物寻不见，官事有刑伤，病人逢暗鬼，禳解保安康。', level: 1, color: '#9e9e9e', element: '土', direction: '中' }
];

/**
 * 小六壬掐算
 * @param {number} month 农历月(1-12)
 * @param {number} day 农历日(1-30)
 * @param {number} hour 时辰编号(1=子,2=丑,...,12=亥)
 * @returns {{ position: number, result: object, steps: Array }}
 */
function xiaoliuren(month, day, hour) {
    if (![month, day, hour].every(Number.isInteger) || month < 1 || month > 12 ||
        day < 1 || day > 30 || hour < 1 || hour > 12) return null;
    var idx = 0; // 从大安(index=0)开始
    var steps = [{ idx: idx, name: LIUREN_DATA[idx].name, phase: '起始' }];

    // 月上起日：从大安起正月，顺数到 month
    idx = (month - 1) % 6;
    steps.push({ idx: idx, name: LIUREN_DATA[idx].name, phase: '月上' });

    // 日上起时：从月上位置顺数 day-1 步
    var dayIdx = (idx + day - 1) % 6;
    steps.push({ idx: dayIdx, name: LIUREN_DATA[dayIdx].name, phase: '日上' });

    // 时上查掌诀：从日上位置顺数 hour-1 步
    var finalIdx = (dayIdx + hour - 1) % 6;
    steps.push({ idx: finalIdx, name: LIUREN_DATA[finalIdx].name, phase: '时上(最终)' });

    return { position: finalIdx, result: LIUREN_DATA[finalIdx], steps: steps, month: month, day: day, hour: hour };
}

function renderLiurenResult(liuren) {
    var interpEl = document.getElementById('gua-interpretation');
    var nameEl = document.getElementById('gua-name');
    var symbolEl = document.getElementById('gua-symbol');

    nameEl.textContent = liuren.result.name;
    symbolEl.textContent = '';

    interpEl.textContent = '';
    var fragment = document.createDocumentFragment();

    // 结果主卡片
    var card = document.createElement('div');
    card.className = 'liuren-result-card';
    card.style.borderColor = liuren.result.color;

    var cardName = document.createElement('div');
    cardName.className = 'liuren-result-name';
    cardName.style.color = liuren.result.color;
    cardName.textContent = liuren.result.name + ' (' + liuren.result.judgment + ')';
    card.appendChild(cardName);

    var cardInfo = document.createElement('div');
    cardInfo.className = 'liuren-result-info';
    cardInfo.textContent = '五行: ' + liuren.result.element + ' | 方位: ' + liuren.result.direction;
    card.appendChild(cardInfo);

    Readings.signDetail(card, liuren.result);

    fragment.appendChild(card);

    // 推算过程
    var stepsDiv = document.createElement('div');
    stepsDiv.className = 'liuren-steps';
    var stepsTitle = document.createElement('div');
    stepsTitle.className = 'liuren-steps-title';
    if (liuren.solarSource) {
        stepsTitle.textContent = '推算过程: 公历' + liuren.solarSource + ' → 农历' + (liuren.isLeap ? '闰' : '') + liuren.month + '月' + liuren.day + '日 ' + symbols[liuren.hour - 1] + '时（序号 ' + liuren.hour + '）';
    } else {
        stepsTitle.textContent = '推算过程: 农历' + liuren.month + '月' + liuren.day + '日 ' + symbols[liuren.hour - 1] + '时（序号 ' + liuren.hour + '）';
    }
    stepsDiv.appendChild(stepsTitle);

    var stepsList = document.createElement('div');
    stepsList.className = 'liuren-steps-list';
    liuren.steps.forEach(function (s, i) {
        var item = document.createElement('span');
        item.className = 'liuren-step-item';
        if (i === liuren.steps.length - 1) item.classList.add('liuren-step-final');
        item.textContent = (i > 0 ? ' → ' : '') + s.phase + ':' + s.name;
        stepsList.appendChild(item);
    });
    stepsDiv.appendChild(stepsList);
    fragment.appendChild(stepsDiv);

    interpEl.appendChild(fragment);
}

// --- 小六壬子模式路由 ---

function switchLiurenSubMode(mode) {
    currentLiurenSubMode = mode;

    var tabLunar = document.getElementById('liuren-tab-lunar');
    var tabSolar = document.getElementById('liuren-tab-solar');
    var lunarControls = document.getElementById('liuren-lunar-controls');
    var solarControls = document.getElementById('liuren-solar-controls');

    tabLunar.classList.toggle('active', mode === 'lunar');
    tabSolar.classList.toggle('active', mode === 'solar');
    lunarControls.classList.toggle('hidden', mode !== 'lunar');
    solarControls.classList.toggle('hidden', mode !== 'solar');

    if (mode === 'solar') initLiurenSolarSelects();
    tabLunar.setAttribute('aria-pressed', String(mode === 'lunar'));
    tabSolar.setAttribute('aria-pressed', String(mode === 'solar'));
    restoreReading();
}

var _liurenSolarInitialized = false;

function initLiurenSolarSelects() {
    if (_liurenSolarInitialized) return;
    _liurenSolarInitialized = true;

    var selYear = document.getElementById('liuren-sel-year');
    for (var y = 1900; y <= 2100; y++) {
        var opt = document.createElement('option');
        opt.value = y;
        opt.textContent = y;
        selYear.appendChild(opt);
    }
    const now = new Date();
    selYear.value = now.getFullYear();

    var selMonth = document.getElementById('liuren-sel-month');
    for (var m = 1; m <= 12; m++) {
        var opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        selMonth.appendChild(opt);
    }

    selMonth.value = now.getMonth() + 1;
    var selDay = document.getElementById('liuren-sel-day');
    updateLiurenDayOptions();
    selDay.value = now.getDate();

    selYear.addEventListener('change', updateLiurenDayOptions);
    selMonth.addEventListener('change', updateLiurenDayOptions);

    var selHour = document.getElementById('liuren-sel-hour');
    for (var h = 0; h <= 23; h++) {
        var opt = document.createElement('option');
        opt.value = h;
        opt.textContent = h;
        selHour.appendChild(opt);
    }
    selHour.value = now.getHours();

    var selMinute = document.getElementById('liuren-sel-minute');
    for (var mi = 0; mi <= 59; mi++) {
        var opt = document.createElement('option');
        opt.value = mi;
        opt.textContent = mi < 10 ? '0' + mi : '' + mi;
        selMinute.appendChild(opt);
    }
    selMinute.value = now.getMinutes();
}

function updateLiurenDayOptions() {
    var selYear = document.getElementById('liuren-sel-year');
    var selMonth = document.getElementById('liuren-sel-month');
    var selDay = document.getElementById('liuren-sel-day');
    var year = parseInt(selYear.value, 10);
    var month = parseInt(selMonth.value, 10);
    var maxDay = (month === 2) ? ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28)
                : ([31,0,31,30,31,30,31,31,30,31,30,31][month - 1]);

    var currentDay = parseInt(selDay.value, 10);
    selDay.replaceChildren();
    for (var d = 1; d <= maxDay; d++) {
        var opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        selDay.appendChild(opt);
    }
    if (currentDay >= 1) selDay.value = Math.min(currentDay, maxDay);
}

function doLiurenSolar() {
    var year = readWholeNumber(document.getElementById('liuren-sel-year'));
    var month = readWholeNumber(document.getElementById('liuren-sel-month'));
    var day = readWholeNumber(document.getElementById('liuren-sel-day'));
    var hour = readWholeNumber(document.getElementById('liuren-sel-hour'));

    var lunar = LunarCalendar.solarToLunar(year, month, day);
    if (!lunar || !LunarCalendar.hourToShift(hour)) {
        elById('messages').textContent = '请选择有效的公历日期和时间。';
        return;
    }

    var lunarMonth = lunar.lunarMonth;
    var lunarDay = lunar.lunarDay;

    var hourZhi = LunarCalendar.hourToShift(hour);

    var result = xiaoliuren(lunarMonth, lunarDay, hourZhi);
    result.isLeap = lunar.isLeap;
    var minute = document.getElementById('liuren-sel-minute').value;
    result.solarSource = year + '/' + month + '/' + day + ' ' + hour + ':' + minute.padStart(2, '0');
    showReading('solar', result);
}

function doLiuren() {
    var monthInput = document.getElementById('input-liuren-month');
    var dayInput = document.getElementById('input-liuren-day');
    var hourInput = document.getElementById('input-liuren-hour');

    monthInput.classList.remove('error');
    dayInput.classList.remove('error');
    hourInput.classList.remove('error');

    var month = readWholeNumber(monthInput);
    var day = readWholeNumber(dayInput);
    var hour = readWholeNumber(hourInput);

    if (isNaN(month) || month < 1 || month > 12) { monthInput.classList.add('error'); return; }
    if (isNaN(day) || day < 1 || day > 30) { dayInput.classList.add('error'); return; }
    if (isNaN(hour) || hour < 1 || hour > 12) { hourInput.classList.add('error'); return; }

    var result = xiaoliuren(month, day, hour);
    showReading('liuren', result);
}

// --- 五格姓名学 (Wuge) ---

var WUGE_JUDGMENT = {
    1:  { name: '太极之数', level: '大吉', note: "太极像万事开头的一点，许多可能还合在一起。面对满桌计划，先选最想解决的一个问题，试出第一种做法。" },
    2:  { name: '两仪之数', level: '凶', note: "两仪分出阴阳，差别随之显现。两个念头相持时，写下各自最看重的东西，看看能否在次序上调和。" },
    3:  { name: '三才之数', level: '大吉', note: "天、地、人各有位置，一件事情也讲究时机、条件和人手。动工之前逐样核对，看看哪一项还得等一等。" },
    4:  { name: '四象之数', level: '凶', note: "四象分呈，容易让人顾了一角又惦记另一角。给同时涌来的任务排个先后，先完成会影响其他人的那一件。" },
    5:  { name: '五行之数', level: '大吉', note: "五行在相生相制中维持平衡。若某一方面占去了全部精力，不妨给睡眠、家人或独处重新腾一块地方。" },
    6:  { name: '六爻之数', level: '大吉', note: "六爻由下往上累积，处在不同位置就有不同做法。把长目标分成几段，每一段只设一个能看见的完成标志。" },
    7:  { name: '七政之数', level: '大吉', note: "七政借日月星辰各循轨道的景象说秩序。把经常忘记的小事固定到每周同一天，少靠临时想起来补救。" },
    8:  { name: '八卦之数', level: '大吉', note: "八卦用有限的线条组合出多种景象。遇到老办法失灵，试着换一个观察角度，或把手头的工具重新组合。" },
    9:  { name: '大成之数', level: '凶', note: "越接近大功告成，越容易松开最后一道把关。交付之前留出一段完整时间，换个人从头检查一遍。" },
    10: { name: '终结之数', level: '凶', note: "终结让一个阶段有了边界。决定停下的事也值得好好收尾，把物品归还、约定交代清楚，再腾手做下一件。" },
    11: { name: '旱苗逢雨', level: '大吉', note: "旱地里的幼苗最需要一场及时雨。有人伸手帮忙时，说清眼下最缺哪一点，让有限的帮助真正浇到根上。" },
    12: { name: '掘井无泉', level: '凶', note: "井挖得很深却仍不见水，提醒人留意选址。继续加力之前，找熟悉情况的人核实最初的判断有没有偏差。" },
    13: { name: '春日牡丹', level: '大吉', note: "牡丹在春日盛放，积攒许久的心血终于可供欣赏。挑一件满意的作品给人看，也听一听别人记住了什么。" },
    14: { name: '破兆之数', level: '凶', note: "完整的东西出现一道细缝，正是检查受力处的机会。留意反复出错的环节，别只把每次的小差错补过去。" },
    15: { name: '福寿之数', level: '大吉', note: "福寿二字寄托着人们对长久安稳的珍惜。把喜欢的日常安排成能持续的节奏，忙时也保留一点相聚的时间。" },
    16: { name: '厚重之数', level: '大吉', note: "厚重让人联想到能承重的地基。答应长期照管一件事前，先给它留足时间，再约好自己不在时由谁接手。" },
    17: { name: '刚强之数', level: '半吉', note: "刚强能撑住压力，也容易在转弯时用力过猛。坚持最在意的原则，做法上给对方提另一种方案的机会。" },
    18: { name: '铁镜重磨', level: '半吉', note: "蒙尘的铁镜重新打磨，才照得清楚。拾起一项生疏的手艺时，先重做熟悉的基本练习，找回手感再加难度。" },
    19: { name: '多难之数', level: '凶', note: "好几道难题挤在一起，容易让人一筹莫展。先找出其中互相牵连的两件，解决能替另一件松绑的那一件。" },
    20: { name: '屋下藏金', level: '凶', note: "金子藏在屋下，近在脚边也可能毫无察觉。需要新资源时，先翻一遍旧资料和工具箱，看看手里已有多少。" },
    21: { name: '明月中天', level: '大吉', note: "明月高悬，周围的路都被照亮。承担带头的角色时，把选择的理由和依据讲开，让同行的人也看得见方向。" },
    22: { name: '秋草逢霜', level: '凶', note: "秋草遇霜，提醒人留意外界条件的改变。精力有限时，先照料最有必要保留的部分，把次要安排挪到以后。" },
    23: { name: '壮丽之数', level: '大吉', note: "壮丽的景象能鼓起心气，也要靠许多细节支撑。把远大的构想画成一张草图，标出最先能动手做的地方。" },
    24: { name: '掘藏得金', level: '大吉', note: "从埋藏处掘出有用之物，需要耐心也需要眼力。回看一次以往搁置的尝试，找找其中值得重新使用的经验。" },
    25: { name: '资性英敏', level: '大吉', note: "领会得快是好事，容易略过中间的推理却是隐忧。学会新东西后试着教给别人，看能否把关键一步说清。" },
    26: { name: '变怪之数', level: '凶', note: "事情突然变了样，原先的计划未必还适用。先核对究竟哪项条件发生变化，保留仍然有效的安排。" },
    27: { name: '欲望无止', level: '凶', note: "愿望一个接着一个，满足的界线就会越退越远。开始之前写下怎样算够，达成时给自己一个安心停下的理由。" },
    28: { name: '阔水浮萍', level: '凶', note: "水面辽阔，浮萍容易随波漂走。生活变化频繁时，固定一件能每天做到的小事，让自己在新地方也有熟悉的节奏。" },
    29: { name: '智谋之数', level: '半吉', note: "智谋可贵之处在于看清不同走法的后果。比较两套方案时，把各自最怕出现的意外写出来，再问谁有能力应对。" },
    30: { name: '非运之数', level: '凶', note: "有些起伏来自时机和环境，单靠努力难以左右。遇到计划落空，把能改进的步骤和偶然碰上的阻碍分开记录。" },
    31: { name: '春日花开', level: '大吉', note: "花开有赖整个春天的积累。若几样准备已经齐备，可以挑个合适的场合，把练习已久的本领用在一件真事上。" },
    32: { name: '宝马金鞍', level: '大吉', note: "好马配合身的鞍具，长处才能发挥。挑选工具、伙伴或岗位时，实际试一回，看看用起来是否顺手、相处是否自在。" },
    33: { name: '旭日升天', level: '大吉', note: "朝阳升起，照亮的地方逐渐变多。刚获得关注时，把最拿手的一件事做扎实，给尚在学习的部分留足成长时间。" },
    34: { name: '破家之数', level: '大凶', note: "这个旧称借家中失和提醒人留心共同生活的根基。遇到分歧，先查一查家务、照料和开销是否长期压在一人身上。" },
    35: { name: '高楼望月', level: '大吉', note: "登高望月，眼前的遮挡少了，脚下的台阶却也远了。做长远打算时，回头看看从今天到目标之间还缺哪一级。" },
    36: { name: '波澜重叠', level: '凶', note: "一波刚过又起一波，最耗人的是没有喘息的空当。应付接连到来的任务时，主动挪开一项能延期的安排。" },
    37: { name: '猛虎出林', level: '大吉', note: "猛虎走出树林，力量从隐藏转为显露。轮到自己承担难事，可以明确表态愿意负责，也给同伴留下表达意见的空间。" },
    38: { name: '磨铁成针', level: '半吉', note: "铁杵磨针，靠的是方向稳定、日复一日。给一项难学的本领安排短而固定的练习，每周留一份样本检查进步。" },
    39: { name: '富贵荣华', level: '大吉', note: "荣华容易吸引目光，更值得想的是丰足能带来什么。手里有了余量，优先改善自己和家人每天都要面对的小麻烦。" },
    40: { name: '退安之数', level: '凶', note: "退一步有时是为了找到能安顿自己的位置。若每次见面都在消耗彼此，先缩短相处时间，再商量舒服的距离。" },
    41: { name: '有德之数', level: '大吉', note: "德行体现在没人提醒时也肯守约。把随口答应的一件小事记下来，能按时做完就做，做不到也提前告诉对方。" },
    42: { name: '寒蝉在柳', level: '凶', note: "寒蝉栖在细柳上，落脚处容易随风摇动。临时的依靠可以解燃眉之急，同时也该另找一处更稳妥的支撑。" },
    43: { name: '散财破产', level: '凶', note: "这个说法借钱财流散提醒人看清去向。把自动续费、闲置服务和替人垫付的款项列在一起，核实哪些还需要保留。" },
    44: { name: '烦闷之数', level: '凶', note: "烦闷常把几个不同的心结揉成一团。找张纸写下最挂心的三件事，选一件能在今天得到明确答复的先去问。" },
    45: { name: '顺风之数', level: '大吉', note: "顺风时走路省力，适合把先前费劲的环节向前推一推。记下是谁、什么条件帮了忙，方便以后再现这样的配合。" },
    46: { name: '浪里淘金', level: '凶', note: "浪里淘金，要从大量泥沙中辨出少数有用的颗粒。面对纷杂的信息，先列筛选条件，再决定哪些值得继续细读。" },
    47: { name: '点石成金', level: '大吉', note: "点石成金的妙处在于发现寻常材料的新用法。翻出一份旧作品，换个对象或场景，试试看还能替谁解决问题。" },
    48: { name: '古松立鹤', level: '大吉', note: "古松扎根深，白鹤立得高。想保留独到的见解，先把基本功练牢，也给自己一点远离人群、独立思考的时间。" },
    49: { name: '转变之数', level: '半吉', note: "转变往往同时带来新机会和旧习惯的牵扯。更换做法前，挑一小段时间让两种方式并行，亲自比较得失。" },
    50: { name: '小舟入海', level: '凶', note: "小舟到了大海，原先熟悉的尺度全变了。进入更大的环境时，先摸清求助渠道和停靠地点，再往远处探索。" },
    51: { name: '沉浮之数', level: '半吉', note: "水面有起有落，凭一次结果很难看出长势。把几次表现并排比较，留意哪些条件下更稳，哪些时候需要减轻负担。" },
    52: { name: '达眼之数', level: '大吉', note: "眼光通达，贵在能从眼前望见后续的影响。作决定时多问一步，今天图了方便，会不会把麻烦留给明天接手的人。" },
    53: { name: '曲卷难星', level: '凶', note: "曲折的路容易让人看不清远处的星光。遇到说法前后矛盾的事，顺着时间理清来龙去脉，别急着替空白处编答案。" },
    54: { name: '石上栽花', level: '凶', note: "花种在石头上，再勤快浇水也难扎根。努力许久仍没起色，值得检查环境是否具备所需条件，必要时换个地方试。" },
    55: { name: '善恶之数', level: '凶', note: "同一件事可能让一方受益，却给另一方添了难处。作出选择前，分别从两边想一遍，看看有没有更公平的做法。" },
    56: { name: '浪里行舟', level: '凶', note: "浪中行舟，船头的方向要随水势细调。遇到突发变化时，先让一起做事的人知道当前最紧要的目标，免得各自用力。" },
    57: { name: '日照春松', level: '大吉', note: "春日阳光落在常青的松树上，旧枝也能抽新芽。把已有的手艺带进一个新场合，看看还能长出怎样的兴趣。" },
    58: { name: '晚行遇月', level: '半吉', note: "夜路走到一半，月光照见前方一段。迟来的提示也有价值，借它看清最近的路口，尚未照到的地方慢些走。" },
    59: { name: '寒蝉悲风', level: '凶', note: "寒风里的蝉鸣容易显得孤单。想让别人听懂自己的难处，可以找个清静的时候，具体说说哪件事最需要有人分担。" },
    60: { name: '无谋之数', level: '凶', note: "仓促行动容易漏掉关键准备。出发前用几分钟想清要带什么、谁能接应，以及遇到临时变动时怎样联系。" },
    61: { name: '牡丹芙蓉', level: '大吉', note: "牡丹与芙蓉各有花期，姿态也不一样。与人合作时，看看谁擅长开场、谁擅长收尾，让两种长处都有用武之地。" },
    62: { name: '衰败之数', level: '凶', note: "许多东西在长期缺少照料时慢慢失去作用。检查一件曾经很顺手、近来却常出问题的物品，衡量修理还是替换。" },
    63: { name: '舟归平海', level: '大吉', note: "船从风浪中返回平静海面，适合整顿行装。忙完一阵后，把散落的记录归好，也留一天恢复平常的作息。" },
    64: { name: '非命之数', level: '凶', note: "旧称里带着对意外的担忧。生活里总有无法安排的部分，给重要文件留个备份，给出行时间留点余地就很实际。" },
    65: { name: '巨流归海', level: '大吉', note: "多条大河汇入海中，各有不同来路。整合众人的成果时，先对齐共同目标，保留每一份材料的来源和署名。" },
    66: { name: '岩头步马', level: '凶', note: "马走在岩石边缘，一脚踩空就难转身。面对几乎没有余地的决定，找人陪你再查一遍条件，给自己留条退路。" },
    67: { name: '顺风通达', level: '大吉', note: "风向合适，道路也通畅，正好打通平常难联系的两端。趁彼此都有空，把今后直接沟通的方式约定下来。" },
    68: { name: '顺风吹帆', level: '大吉', note: "好风还得有帆来接，帆面也要转对方向。已有外部支持时，把所需材料和具体请求备好，别让机会只停在口头。" },
    69: { name: '非业之数', level: '凶', note: "所做的事与擅长之处脱了节，时间就容易花得吃力。核对实际任务和当初约定，看看哪些职责值得重新分配。" },
    70: { name: '残菊逢霜', level: '凶', note: "菊花到晚秋仍有余香，再经霜打就更需珍惜。事情接近尾声时，先保存最有价值的部分，别为追求齐全耗尽力气。" },
    71: { name: '石上金花', level: '半吉', note: "岩石上的金花引人注目，扎根的地方却很窄。成果受人称赞时，也要检查支撑它的时间、人手和条件能否维持。" },
    72: { name: '劳苦之数', level: '凶', note: "辛劳若总靠自己硬扛，很难看清哪些步骤可以省去。把一天的事情按耗时写下来，挑一件重复劳动试着简化。" },
    73: { name: '无勇之数', level: '半吉', note: "犹豫有时源于还没试过第一步。选一个即使失败也能收拾的小场合，练习主动提一次要求，慢慢熟悉开口的感觉。" },
    74: { name: '残花经霜', level: '凶', note: "残花又受一场霜，脆弱的时候尤其经不起反复折腾。给刚结束的事情留一点消化时间，不必马上接下同样重的任务。" },
    75: { name: '退守之数', level: '凶', note: "退守讲究选对要保全的东西。暂时顾不过来时，先列出三项不能中断的日常责任，其他安排逐一协商延后。" },
    76: { name: '离散之数', level: '凶', note: "各自走向不同的地方，容易留下无人接手的空缺。团队或住处有变动，把钥匙、资料和未完事项当面交接清楚。" },
    77: { name: '半吉之数', level: '半吉', note: "一件事可以有一半合意，也有一半让人为难。把满意和存疑之处分开写，先争取解决那项最影响日常使用的问题。" },
    78: { name: '晚苦之数', level: '凶', note: "前面安排得太满，辛苦容易集中到后半程。估算工期时把修改、整理和交接也算进去，给最后几天留一份余力。" },
    79: { name: '云头望月', level: '凶', note: "隔着云层望月，轮廓时明时暗。若消息总来自转述，先找到最初的说法，等关键事实看得清楚再作判断。" },
    80: { name: '遁吉之数', level: '凶', note: "隐退有时能避开无谓的消耗。离开一场反复拉扯的讨论前，把自己的意见和仍愿承担的责任交代清楚。" },
    81: { name: '万物回春', level: '大吉', note: "万物回春，新芽常从旧根长出。重新开始时，挑一件过去做来顺手的小事恢复起来，让熟悉的节奏带出新的尝试。" }
 };

/**
 * 计算五格数理
 * @param {object} nameResult nameCast 返回的结果
 * @returns {{ tian: number, ren: number, di: number, zong: number, wai: number }}
 */
function calcWuge(nameResult) {
    var strokes = nameResult.strokes;
    var parsed = nameResult.parsed;

    // 天格: 姓氏笔画 + 1 (单姓) 或 姓氏笔画总和 (复姓)
    var tian;
    if (parsed.type === 'compound-single' || parsed.type === 'compound-double') {
        tian = strokes.surnameStrokes;
    } else {
        tian = strokes.surnameStrokes + 1;
    }

    // 人格: 姓氏末字 + 名字首字
    var ren;
    var lastSurnameStroke = parsed.surname.length === 1
        ? strokes.surnameStrokes
        : (strokes.surnameChars[strokes.surnameChars.length - 1].stroke || 0);
    var firstGivenStroke = strokes.givenChars[0].stroke || 0;
    ren = lastSurnameStroke + firstGivenStroke;

    // 地格: 名字总笔画 (单名则+1)
    var di;
    if (parsed.given.length === 1) {
        di = strokes.givenStrokes + 1;
    } else {
        di = strokes.givenStrokes;
    }

    // 总格: 姓+名总笔画
    var zong = strokes.totalStrokes;

    // 本项目使用总格 - 人格 + 1，只有单姓单名补足两侧虚数。
    var wai = parsed.type === 'single-single' ? 2 : zong - ren + 1;

    // 限制在 1-81 范围内
    var clamp = function (n) { return Math.max(1, Math.min(81, n)); };

    var wuge = {
        tian: { value: clamp(tian), name: '天格', raw: tian },
        ren:  { value: clamp(ren), name: '人格', raw: ren },
        di:   { value: clamp(di), name: '地格', raw: di },
        zong: { value: clamp(zong), name: '总格', raw: zong },
        wai:  { value: clamp(wai), name: '外格', raw: wai }
    };

    // 附加五行属性
    var wuxingMap = function (n) {
        var x = n % 10;
        if (x === 1 || x === 2) return '木';
        if (x === 3 || x === 4) return '火';
        if (x === 5 || x === 6) return '土';
        if (x === 7 || x === 8) return '金';
        return '水';
    };

    wuge.tian.wuxing = wuxingMap(clamp(tian));
    wuge.ren.wuxing = wuxingMap(clamp(ren));
    wuge.di.wuxing = wuxingMap(clamp(di));
    wuge.zong.wuxing = wuxingMap(clamp(zong));
    wuge.wai.wuxing = wuxingMap(clamp(wai));

    wuge.tian.judgment = WUGE_JUDGMENT[clamp(tian)] || { name: '未知', level: '--' };
    wuge.ren.judgment = WUGE_JUDGMENT[clamp(ren)] || { name: '未知', level: '--' };
    wuge.di.judgment = WUGE_JUDGMENT[clamp(di)] || { name: '未知', level: '--' };
    wuge.zong.judgment = WUGE_JUDGMENT[clamp(zong)] || { name: '未知', level: '--' };
    wuge.wai.judgment = WUGE_JUDGMENT[clamp(wai)] || { name: '未知', level: '--' };

    wuge.sancai = calcSancai(wuge);

    return wuge;
}

/**
 * 三才五行配置
 */
function calcSancai(wuge) {
    var t = wuge.tian.wuxing;
    var r = wuge.ren.wuxing;
    var d = wuge.di.wuxing;

    var result = { tianWuxing: t, renWuxing: r, diWuxing: d, config: t + r + d, judgment: '', level: 3 };

    // 三才相生的最佳组合
    // 天格生人格、人格生地格：大吉
    if (WUXING_SHENG[t] === r && WUXING_SHENG[r] === d) {
        result.judgment = '大吉·三才相生';
        result.level = 5;
    } else if (WUXING_SHENG[t] === r && r === d) {
        result.judgment = '吉·天人相生，人地比和';
        result.level = 4;
    } else if (t === r && WUXING_SHENG[r] === d) {
        result.judgment = '吉·天人比和，人地相生';
        result.level = 4;
    } else if (t === r && r === d) {
        result.judgment = '平·三才比和';
        result.level = 3;
    } else if (WUXING_SHENG[t] === r && WUXING_KE[r] === d) {
        result.judgment = '弱·天生人，人克地';
        result.level = 2;
    } else if (WUXING_SHENG[d] === r && WUXING_SHENG[r] === t) {
        result.judgment = '凶·地生人，人生天';
        result.level = 1;
    } else {
        // 检查相克
        if (WUXING_KE[t] === r) {
            result.judgment = '凶·天克人';
            result.level = 1;
        } else if (WUXING_KE[r] === d) {
            result.judgment = '弱·人克地';
            result.level = 2;
        } else {
            result.judgment = '平·三才一般';
            result.level = 3;
        }
    }

    return result;
}

/**
 * 在命名结果中追加五格姓名学卡片
 */
function renderWuge(nameResult, fragment) {
    var wuge = nameResult.wuge || calcWuge(nameResult);

    var card = document.createElement('div');
    card.className = 'wuge-card';

    var cardTitle = document.createElement('div');
    cardTitle.className = 'wuge-card-title';
    cardTitle.textContent = '五格姓名学';
    card.appendChild(cardTitle);

    const guide = document.createElement('p');
    guide.className = 'notice';
    guide.textContent = '下列名称和吉凶沿用传统数理表。可把每格当作一个观察角度，数字不决定性格、健康或命运。';
    card.append(guide);
    const sources = {
        tian: '天格看姓氏，单姓加一，复姓合计。这里借指家庭与成长环境。',
        ren: '人格取姓氏末字和名字首字的笔画之和，借指日常处事。',
        di: '地格看名字笔画，单字名加一，借指学习与起步条件。',
        zong: '总格合计全名笔画，借指长期积累和整体取向。',
        wai: '外格由总格减人格再加一，单姓单名取二，借指与人相处。'
    };
    var keys = ['tian', 'ren', 'di', 'zong', 'wai'];
    keys.forEach(function (k) {
        var g = wuge[k];
        var row = document.createElement('div');
        row.className = 'wuge-row';

        var label = document.createElement('span');
        label.className = 'wuge-label';
        label.textContent = g.name;
        row.appendChild(label);

        var val = document.createElement('span');
        val.className = 'wuge-value';
        val.textContent = g.value + '画 (' + g.wuxing + ')';
        row.appendChild(val);

        var jud = document.createElement('span');
        jud.className = 'wuge-judgment';
        var j = g.judgment;
        if (j.level === '大吉') jud.classList.add('wuge-daji');
        else if (j.level === '吉') jud.classList.add('wuge-ji');
        else if (j.level === '半吉') jud.classList.add('wuge-banji');
        else if (j.level === '凶') jud.classList.add('wuge-xiong');
        else if (j.level === '大凶') jud.classList.add('wuge-daxiong');
        jud.textContent = j.name + ' (' + j.level + ')';
        row.appendChild(jud);

        card.appendChild(row);
        const note = document.createElement('p');
        note.className = 'number-note';
        note.textContent = sources[k] + (g.raw === g.value ? '' : '实际数为 ' + g.raw + '，按本表上限 81 解读。') + j.note;
        card.append(note);
    });

    // 三才配置
    var sancai = wuge.sancai;
    var scRow = document.createElement('div');
    scRow.className = 'wuge-sancai';
    var scLabel = document.createElement('span');
    scLabel.className = 'wuge-label';
    scLabel.textContent = '三才';
    scRow.appendChild(scLabel);
    var scVal = document.createElement('span');
    scVal.className = 'wuge-sancai-config';
    scVal.textContent = sancai.config + ' ' + sancai.judgment;
    scRow.appendChild(scVal);
    card.appendChild(scRow);
    const link = (from, to) => {
        const a = from.wuxing, b = to.wuxing;
        const relation = a === b ? '同属' + a + '，取步调一致之意' :
            WUXING_SHENG[a] === b ? a + '生' + b + '，前者给后者支持' :
            WUXING_SHENG[b] === a ? b + '生' + a + '，后者反过来滋养前者' :
            WUXING_KE[a] === b ? a + '克' + b + '，前者约束后者' :
            b + '克' + a + '，后者约束前者';
        return from.name + '与' + to.name + relation + '。';
    };
    const scNote = document.createElement('p');
    scNote.className = 'number-note';
    scNote.textContent = '三才依次取天格、人格、地格的五行。' + link(wuge.tian, wuge.ren) +
        link(wuge.ren, wuge.di) + '把家庭期待、自己的做法和眼下条件分别写下一句，看看哪两处能相互帮忙，哪一处还需要商量。';
    card.append(scNote);

    fragment.appendChild(card);
}