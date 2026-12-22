/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 出生时间与四柱。节气由 lunar-javascript 1.7.9 按东八区计算。 */
const Bazi = (() => {
    const minuteMs = 60000;
    const dayMs = 86400000;
    const pad = n => String(n).padStart(2, '0');
    const format = t => [t.year, pad(t.month), pad(t.day)].join('-') + ' ' + pad(t.hour) + ':' + pad(t.minute);
    function parts(ms) {
        const date = new Date(ms);
        return {year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(),
            hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds()};
    }

    function localTimestamp(t) {
        const {year, month, day, hour, minute} = t;
        const ms = Date.UTC(year, month - 1, day, hour, minute);
        if (![year, month, day, hour, minute].every(Number.isInteger) ||
            year < 1900 || year > 2101 || format(parts(ms)) !== format(t)) {
            throw new RangeError('请填写有效日期、0 到 23 点和 0 到 59 分。');
        }
        return ms;
    }

    // 反查民用时间。历史夏令时可能造成缺失或重复的一小时，不能静默选其中一个。
    function civilInstant(local, zone) {
        if (typeof zone === 'number') {
            if (!Number.isInteger(zone) || zone < -720 || zone > 840) throw new RangeError('时区偏移超出范围。');
            return {utc: local - zone * minuteMs, offset: zone};
        }
        let formatter;
        try {
            if (!zone) throw new RangeError();
            formatter = new Intl.DateTimeFormat('en-GB', {
                timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
                day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
            });
        } catch {
            throw new RangeError('浏览器不支持该时区，请直接选择出生时使用的 UTC 偏移。');
        }
        const offsetAt = utc => {
            const p = {};
            for (const part of formatter.formatToParts(utc)) p[part.type] = Number(part.value);
            return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utc;
        };
        const offsets = new Set([-dayMs, 0, dayMs].map(delta => offsetAt(local + delta)));
        const matches = [...offsets].filter(delta => offsetAt(local - delta) === delta);
        if (!matches.length) throw new RangeError('当地时钟在这段时间跳快了。请核对夏令时或出生记录。');
        if (matches.length > 1) throw new RangeError('当地时钟重复经过了这个时刻。请在时区中指定出生当时的 UTC 偏移。');
        return {utc: local - matches[0], offset: matches[0] / minuteMs};
    }

    // NOAA 的分数年近似式，均时差单位为分钟。东经为正，西经为负。
    function equationOfTime(utc) {
        const year = new Date(utc).getUTCFullYear();
        const start = Date.UTC(year, 0, 1);
        const length = Date.UTC(year + 1, 0, 1) - start;
        const g = 2 * Math.PI * (utc - start - dayMs / 2) / length;
        return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
            - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    }

    function lunarAt(t) {
        return Solar.fromYmdHms(t.year, t.month, t.day, t.hour, t.minute, t.second || 0).getLunar();
    }

    function describe(text, master, index) {
        const [stem, branch] = text;
        const hidden = LunarUtil.ZHI_HIDE_GAN[branch].map(gan => gan + '·' + LunarUtil.SHI_SHEN[master + gan]);
        return {text, stem, branch, hidden, sound: LunarUtil.NAYIN[text],
            role: index === 2 ? '日主' : LunarUtil.SHI_SHEN[master + stem],
            elements: LunarUtil.WU_XING_GAN[stem] + LunarUtil.WU_XING_ZHI[branch]};
    }

    function resolve(input) {
        const {zone = 480, longitude = null, apparent = false, lateZi = false} = input;
        const local = localTimestamp(input);
        const {utc, offset} = civilInstant(local, zone);
        if (apparent && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
            throw new RangeError('真太阳时需要出生地经度，范围为西经 180° 到东经 180°。');
        }
        const eot = apparent ? equationOfTime(utc) : 0;
        // 经度以 360° 为周期。日期变更线附近选择离当地钟表最近的太阳日。
        const delta = 4 * longitude - offset;
        const meridian = apparent ? ((delta + 720) % 1440 + 1440) % 1440 - 720 : 0;
        const correction = meridian + eot;
        const effective = parts(local + Math.round(correction * 60) * 1000);
        // 年月柱的交节时刻是绝对时刻，不随日晷校正而移动。
        const reference = lunarAt(parts(utc + 480 * minuteMs));
        const dial = lunarAt(effective);
        const day = lateZi ? dial.getDayInGanZhiExact() : dial.getDayInGanZhiExact2();
        const names = [reference.getYearInGanZhiExact(), reference.getMonthInGanZhiExact(),
            day, dial.getTimeInGanZhi()];
        const pillars = names.map((name, i) => describe(name, day[0], i));
        const counts = {木: 0, 火: 0, 土: 0, 金: 0, 水: 0};
        for (const pillar of pillars) for (const element of pillar.elements) counts[element]++;
        const term = point => point.getName() + ' ' + point.getSolar().toYmdHms();
        return {civil: parts(local), effective, offset, apparent, lateZi, eot, meridian, correction,
            pillars, counts, previousTerm: term(reference.getPrevJie()), nextTerm: term(reference.getNextJie())};
    }

    return {resolve, format, equationOfTime};
})();

/* 把定位限制在用户点击之后。仅使用经度，不反向查询地址。 */
const BirthPanel = (() => {
    const locations = {
        '北京': [116.41], '上海': [121.47], '天津': [117.20], '重庆': [106.55],
        '广州': [113.26], '深圳': [114.06], '杭州': [120.16], '南京': [118.80],
        '苏州': [120.59], '宁波': [121.55], '合肥': [117.23], '南昌': [115.86],
        '福州': [119.30], '厦门': [118.09], '济南': [117.12], '青岛': [120.38],
        '武汉': [114.31], '郑州': [113.63], '长沙': [112.94], '石家庄': [114.51],
        '成都': [104.07], '西安': [108.94], '昆明': [102.83], '贵阳': [106.63],
        '南宁': [108.37], '海口': [110.20], '哈尔滨': [126.54], '长春': [125.32],
        '沈阳': [123.43], '大连': [121.61], '太原': [112.55], '呼和浩特': [111.75],
        '兰州': [103.83], '西宁': [101.78], '银川': [106.23], '乌鲁木齐': [87.62],
        '拉萨': [91.12], '香港': [114.17, 'Asia/Hong_Kong'], '澳门': [113.55, 'Asia/Macau'],
        '台北': [121.57, 'Asia/Taipei'], '新加坡': [103.82, 'Asia/Singapore'],
        '吉隆坡': [101.69, 'Asia/Kuala_Lumpur'], '东京': [139.69, 'Asia/Tokyo'],
        '首尔': [126.98, 'Asia/Seoul'], '悉尼': [151.21, 'Australia/Sydney'],
        '伦敦': [-0.13, 'Europe/London'], '巴黎': [2.35, 'Europe/Paris'],
        '纽约': [-74.01, 'America/New_York'], '洛杉矶': [-118.24, 'America/Los_Angeles'],
        '温哥华': [-123.12, 'America/Vancouver'], '多伦多': [-79.38, 'America/Toronto']
    };
    const controls = new Map();
    const element = (tag, text, className) => {
        const node = document.createElement(tag);
        node.textContent = text;
        if (className) node.className = className;
        return node;
    };
    function offsetLabel(minutes) {
        const abs = Math.round(Math.abs(minutes));
        return 'UTC' + (minutes < 0 ? '−' : '+') + String(Math.floor(abs / 60)).padStart(2, '0') +
            ':' + String(abs % 60).padStart(2, '0');
    }

    function attach(key) {
        const panel = document.getElementById(key + '-place');
        panel.append(document.getElementById('place-template').content.cloneNode(true));
        const fields = {};
        for (const node of panel.querySelectorAll('[data-field]')) {
            const field = node.dataset.field;
            fields[field] = node;
            node.id = key + '-' + field;
        }
        controls.set(key, fields);
        const {city, zone, longitude, apparent, locate, status} = fields;
        for (const name of Object.keys(locations)) city.add(new Option(name, name));
        city.add(new Option('手动输入经度', 'custom'));
        city.add(new Option('设备所在位置', 'device'));
        city.lastElementChild.disabled = true;
        const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const knownZones = new Set(['Asia/Shanghai', ...Object.values(locations).map(pair => pair[1]), systemZone]);
        for (const tz of knownZones) {
            if (tz) zone.add(new Option(tz === 'Asia/Shanghai' ? '中国内地 · 历史时区' : tz, tz));
        }
        for (let mins = -720; mins <= 840; mins += 15) zone.add(new Option(offsetLabel(mins), String(mins)));
        zone.value = '480';
        let sequence = 0;
        function invalidate() {
            sequence++;
            locate.disabled = false;
            status.textContent = '';
        }
        const notify = () => panel.dispatchEvent(new CustomEvent('placechange', {bubbles: true}));
        city.addEventListener('change', () => {
            invalidate();
            const choice = locations[city.value];
            longitude.value = choice ? choice[0] : '';
            zone.value = choice ? choice[1] || 'Asia/Shanghai' : '480';
            apparent.checked = !!city.value;
            if (city.value === 'custom') longitude.focus();
            notify();
        });
        longitude.addEventListener('input', () => {
            invalidate();
            city.value = 'custom';
            apparent.checked = true;
        });
        for (const field of [zone, apparent]) field.addEventListener('change', invalidate);
        locate.addEventListener('click', () => {
            const id = ++sequence;
            const fail = () => {
                if (sequence !== id) return;
                locate.disabled = false;
                status.textContent = '定位不可用。仍可选出生城市或手填经度与时区。';
            };
            if (!navigator.geolocation || !systemZone) return fail();
            locate.disabled = true;
            status.textContent = '正在读取设备经度…';
            try {
                navigator.geolocation.getCurrentPosition(position => {
                    if (sequence !== id) return;
                    city.value = 'device';
                    longitude.value = position.coords.longitude.toFixed(3);
                    zone.value = systemZone;
                    apparent.checked = true;
                    locate.disabled = false;
                    status.textContent = '已填入设备经度和系统时区。若出生地不同，请重新选择。';
                    notify();
                }, fail, {timeout: 10000, maximumAge: 60000});
            } catch { fail(); }
        });
        fields.reset = () => {
            invalidate();
            city.value = '';
            zone.value = '480';
            longitude.value = '';
            apparent.checked = fields.late.checked = false;
        };
    }

    function compute(key, date, hour) {
        const fields = controls.get(key);
        const minuteInput = document.getElementById(key + '-minute');
        const minute = minuteInput.value === '' && !minuteInput.validity.badInput ? 0 : readWholeNumber(minuteInput);
        if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
            minuteInput.classList.add('error');
            minuteInput.focus();
            throw new RangeError('分钟请填 0 到 59 之间的整数。');
        }
        if (fields.locate.disabled) throw new RangeError('请等待定位完成，或手动选择地点。');
        const value = fields.zone.value;
        const zone = /^-?\d+$/.test(value) ? Number(value) : value;
        const longitude = fields.longitude.value === '' ? null : Number(fields.longitude.value);
        if (fields.apparent.checked && (longitude === null || !fields.longitude.validity.valid)) {
            fields.longitude.classList.add('error');
            fields.longitude.focus();
            throw new RangeError('请填写出生地经度，东经为正，西经为负，或关闭真太阳时。');
        }
        const chart = Bazi.resolve({...date, hour, minute, zone, longitude,
            apparent: fields.apparent.checked, lateZi: fields.late.checked});
        chart.place = Object.hasOwn(locations, fields.city.value) ? fields.city.value :
            fields.city.value === 'device' ? '设备位置' : longitude === null ? '未指定出生地' : '自定经度';
        chart.longitude = longitude;
        chart.zone = zone;
        return chart;
    }

    const masters = {
        甲: '甲木取大树向上生长的形象。遇到好几个目标同时争时间，可以先挑一件值得长期投入的事，再看哪些旁枝消耗了它的养分。',
        乙: '乙木取藤蔓借势生长的形象。碰到阻碍时，试着换个方向，找一处能借力的支点，同时说清自己不愿让步的地方。',
        丙: '丙火像日光，容易让人想到分享和照亮。准备带头表达时，不妨也留一段安静的时间，听听还有谁没来得及开口。',
        丁: '丁火像灯烛，长处在于照清近处的细节。有人来请你帮忙时，可以一起解决眼下一个具体难题，也给自己留下休息的时间。',
        戊: '戊土常取山岳之象，重在承托和稳定。答应长期承担一项责任前，写下实际能投入的时间，看看哪部分需要别人共同分担。',
        己: '己土常取田园之象。照料一件事需要耐心，也需要留白。定下下一次检查的日子，给刚开始的合作留出自行生长的空间。',
        庚: '庚金取未经精磨的金石之象，常借来谈决断和修整。处理分歧时，先决定必须解决的一个问题，再选择不伤人的表达方式。',
        辛: '辛金常借珠玉说分寸和打磨。有意改进作品时，先问清使用者最在意哪一点，再判断哪些细节值得花时间反复修改。',
        壬: '壬水取江河之象，适合思考方向和汇流。面对许多机会，先画出它们各自通向哪里，选一条能汇入长期目标的路。',
        癸: '癸水像细雨，提醒人留心容易被忽略的信号。把零散观察记下来，向当事人确认一次，再决定是否需要调整相处方式。'
    };
    const roles = {
        比肩: '与日主同五行、同阴阳，借指同伴与自主。合作时先讲清各自能独立决定的部分。',
        劫财: '与日主同五行、异阴阳，借指竞争和共享。共用资源时宜事先讲清分配办法。',
        食神: '日主所生且同阴阳，借指稳定表达和日常积累。可以把熟练的事整理成别人也能用的方法。',
        伤官: '日主所生且异阴阳，借指质疑和创意。提出不同意见时，一并带上可试验的替代方案。',
        偏财: '日主所克且同阴阳，借指调动外部资源。机会增加时，先核实条件和实际成本。',
        正财: '日主所克且异阴阳，借指日常安排和持续经营。把固定责任与可选支出分开来看。',
        七杀: '克日主且同阴阳，借指压力与应变。碰到紧急任务时，先分清真正的期限和可以协商的部分。',
        正官: '克日主且异阴阳，借指规则与责任。把彼此的承诺写具体，减少只靠默契造成的误会。',
        偏印: '生日主且同阴阳，借指独立思考和非常规经验。新想法可以先在一个小例子上验证。',
        正印: '生日主且异阴阳，借指学习、照顾和支持。向有经验的人请教之后，试着独立复述和实践。'
    };

    function render(chart) {
        const section = element('section', '', 'chart');
        section.append(element('h3', '八字命盘'));
        const {pillars, counts, effective, civil} = chart;
        const clock = chart.apparent ? '真太阳时约 ' : '当地钟表时间 ';
        const timeText = Bazi.format(effective) + (chart.apparent ? ':' + String(effective.second).padStart(2, '0') : '');
        const location = chart.place + (chart.apparent ? ' · ' + (chart.longitude < 0 ? '西经' : '东经') + Math.abs(chart.longitude) + '°' : '');
        section.append(element('p', location + ' · ' + offsetLabel(chart.offset) + ' · ' + clock + timeText, 'chart-clock'));
        const table = element('table', '');
        table.setAttribute('aria-label', '年、月、日、时四柱');
        const row = (title, entries, head = false) => {
            const tr = element('tr', '');
            const label = element('th', title);
            label.scope = 'row';
            tr.append(label);
            for (const text of entries) {
                const cell = element(head ? 'th' : 'td', text);
                if (head) cell.scope = 'col';
                tr.append(cell);
            }
            table.append(tr);
        };
        row('四柱', ['年柱', '月柱', '日柱', '时柱'], true);
        for (const [key, label] of [['text', '干支'], ['role', '十神'], ['elements', '五行'], ['hidden', '藏干'], ['sound', '纳音']]) {
            row(label, pillars.map(p => key === 'hidden' ? p.hidden.map(s => s[0]).join(' ') : p[key]));
        }
        section.append(table);
        const master = pillars[2].stem;
        section.append(element('h4', '日主 · ' + master + pillars[2].elements[0]), element('p', masters[master]));
        const distribution = element('p', '', 'elements');
        for (const [key, value] of Object.entries(counts)) {
            const group = element('span', key + ' ' + value);
            group.dataset.element = key;
            distribution.append(group);
        }
        section.append(distribution);
        section.append(element('p', '这里只数四柱表面的八个字，未计藏干和季节旺衰。某一项为零，不能据此断定需要补哪一行。', 'notice'));
        const expand = element('details', '');
        expand.append(element('summary', '看十神、藏干与排盘依据'));
        expand.append(element('p', '日柱的天干称为日主，是这张表的参照。十神表示其他天干与日主的关系。地支内所藏的天干列在下方，纳音是另一套传统配名。'));
        const found = new Set();
        pillars.forEach((p, i) => {
            expand.append(element('p', '年月日时'[i] + '支' + p.branch + '藏 ' + p.hidden.join('、'), 'hidden-stems'));
            if (i !== 2) found.add(p.role);
            p.hidden.forEach(entry => found.add(entry.split('·')[1]));
        });
        for (const role of found) expand.append(element('p', role + '　' + roles[role]));
        expand.append(element('h4', '时间怎么算'));
        expand.append(element('p', '输入 ' + Bazi.format(civil) + '，按出生当时的 ' + offsetLabel(chart.offset) + ' 计算。' +
            (chart.apparent ? '经度与时区修正 ' + chart.meridian.toFixed(1) + ' 分钟，均时差约 ' + chart.eot.toFixed(1) +
                ' 分钟，合计 ' + chart.correction.toFixed(1) + ' 分钟。地名采用市区近似经度，临近时辰交界请核对出生时间。' :
                '未作经度和均时差校正。选择出生地可按当地真太阳时估算。')));
        expand.append(element('p', '以立春换年、十二节换月。本次处在 ' + chart.previousTerm + ' 与 ' + chart.nextTerm +
            ' 之间，两个交节时刻均按东八区列出。年、月柱取实际出生瞬间，日、时柱使用上方' + (chart.apparent ? '校正时间。' : '钟表时间。') +
            (chart.lateZi ? '日柱从 23 点换日。' : '日柱从 0 点换日，晚子时的时干按次日推。') +
            '起卦按民用日期或校正后的日期换算农历，年界与四柱可能不同。'));
        section.append(expand);
        return section;
    }

    return {init() { attach('birth'); attach('cross'); }, compute, render, reset(key) { controls.get(key)?.reset(); }};
})();
