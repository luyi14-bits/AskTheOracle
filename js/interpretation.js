/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 结果、收藏与长图共用的解签内容 */
const Readings = (() => {
    const headings = [
        ['work', '工作与学业'], ['love', '感情与相处'], ['money', '钱财与取舍'],
        ['lost', '寻物与等消息'], ['action', '可以先做的事']
    ];
    const rules = {
        'ben-gua-judgement': '六爻都不变，先看整卦所处的情境。下方六条爻辞可以连起来读，看看同一件事在不同阶段有什么分别。',
        'changing-yao': '只有一爻变化。这一爻提示眼下最值得留心的地方，变卦提供另一种观察角度。',
        'two-changing-yao': '本卦有两处变化。先看位置更高的动爻，了解事情走到后面会遇到的取舍，再回看下面一爻给出的提醒。',
        'three-changing-yao': '动爻与静爻各半。把本卦和变卦的卦辞放在一起读，比较当下的处境和条件变动后的可能性。',
        'four-changing-yao': '四爻发生变化。到变卦中寻找仍在原位的两爻，先看靠下的一爻，再看靠上的一爻，辨认变化中可以保留的东西。',
        'five-changing-yao': '五爻都在变。变卦中只有这一爻没有翻转，适合用它来想一想，新的安排里还有哪件事值得坚持。',
        'six-changing-yao': '六爻全部翻转。本卦和变卦的处境差别很大，可从变卦卦辞重新审视原先的打算。'
    };
    const relations = {
        '用生体': '用卦生体卦，外部条件能给自己补充力量。想一想眼下有什么具体支持已经到位，哪些还只是一句意向。先用好已经确定的那一份。',
        '体用比和': '体与用同属一行，双方的节奏可能接近。最值得核实的是彼此口中的“差不多”是否真指同一件事。各自说一遍期待的结果，再一起安排。',
        '体克用': '体卦克用卦，表示你有机会主动调整局面，也要为推动它付出力气。挑一个自己真正能作主的环节试着改变，观察回应后再往前走。',
        '体生用': '体卦生用卦，力气多从自己流向所问之事。帮忙、学习或照料都需要持续投入，先算清能腾出的时间，再决定承诺多久。',
        '用克体': '用卦克体卦，外在约束比较显眼。分开列出必须遵守的条件与可以协商的要求。若只靠自己很难周全，可以先请对方收窄范围。'
    };
    const nameNotes = {
        5: '姓名构成的用卦生体卦，取彼此扶持的意思。可以把名字里寄托的愿望说给家人听，也听听使用这个名字的人是否喜欢这样的期待。',
        4: '上下卦的五行相同，给人的联想是协调与呼应。试着连姓读几遍名字，分别用熟悉的方言和普通话听听，有没有顺口却容易听错的地方。',
        3: '体卦对用卦有约束，适合拿来想一想名字的气势和日常使用是否相称。写一次全名，再试一次自我介绍，两次感受可能不同。',
        2: '体卦生用卦，常借来谈付出。若名字中承载了许多家人的愿望，可以只挑最喜欢的一层意思留下，给自己解释名字的余地。',
        1: '外在一侧对主体形成牵制。这个标签不能判定名字好坏。若确实遇到读错字、谐音或书写不便，先了解具体场合，再尝试更清楚的介绍方式。'
    };

    function node(tag, text, className) {
        const item = document.createElement(tag);
        if (text) item.textContent = text;
        if (className) item.className = className;
        return item;
    }

    function topics(data) {
        return headings.filter(([key]) => data[key]).map(([key, heading]) => [heading, data[key]]);
    }

    function context(parent, data, withImage = true) {
        if (withImage) parent.append(node('p', data.image, 'plain-card'));
        const list = node('dl', '', 'reading-topics');
        for (const [title, text] of topics(data)) {
            list.append(node('dt', title), node('dd', text));
        }
        parent.append(list);
    }

    function signDetail(parent, sign) {
        context(parent, SIX_READINGS[sign.name]);
        const poem = node('details', '', 'reading-extra');
        poem.append(node('summary', '查看传统歌诀'), node('p', sign.meaning),
            node('p', '歌诀中的吉凶、方位和病象是民俗意象，不能用来判断疾病、失物位置或现实安全。', 'notice'));
        parent.append(poem);
    }

    function focusParts(gua, change, focus) {
        const special = focus.type === 'six-changing-yao' && gua.yong;
        const rule = special ? '乾、坤六爻全变时有专门的辞。本次按' + (gua.id === 1 ? '乾卦用九' : '坤卦用六') + '来读。' : rules[focus.type];
        const quotes = [focus.primary, focus.secondary].filter(Boolean).map((text, index) => {
            const fromChange = ['four-changing-yao', 'five-changing-yao'].includes(focus.type) ||
                (focus.type === 'three-changing-yao' && index === 1) ||
                (focus.type === 'six-changing-yao' && !special);
            const source = fromChange ? change : gua;
            const line = source.lines.indexOf(text);
            let note = line < 0 ? '' : GUA_READINGS[source.id].lines[line];
            if (special) note = gua.id === 1 ?
                '群龙都能有所作为，仍愿意给彼此留出位置。到了人人都有主张的时候，轮流带头比争一个永远的首位更有用。' :
                '事情翻转，仍能守住长久的准则。可以改变配合的方式，别轻易丢掉已经答应他人的底线。';
            return {text, note, label: (index ? '次看' : '主看') + ' · ' + source.name};
        });
        return {rule, quotes};
    }

    function focusCard(gua, change, focus) {
        const {rule, quotes} = focusParts(gua, change, focus);
        const card = node('div', '', 'gua-focus');
        card.append(node('h3', '解读焦点', 'gua-focus-header'), node('p', rule));
        for (const {text, note, label} of quotes) {
            card.append(node('p', label + '　' + text, 'focus-source'));
            if (note) card.append(node('p', note, 'focus-explanation'));
        }
        return card;
    }

    function lineList(gua, changes, isMain = true) {
        const detail = node('details', '', 'reading-extra');
        detail.append(node('summary', '从初爻到上爻 · 六爻逐条解读'));
        const list = node('div', '', 'yao-lines-list');
        gua.lines.forEach((line, i) => {
            const active = changes.includes(i);
            const row = node('div', '', isMain ? 'yao-line-item' : 'other-line');
            if (active) row.classList.add('changing');
            row.append(node('strong', (active ? '动爻 · ' : '') + line),
                node('p', GUA_READINGS[gua.id].lines[i]));
            list.append(row);
        });
        detail.append(list);
        return detail;
    }

    function related(parent, gua, role, same) {
        const variant = role === '变卦';
        const card = node('section', '', variant ? 'bian-gua-card' : 'meihua-card');
        card.append(node('h3', role + ' · ' + gua.name + ' ' + gua.symbol, 'card-header'));
        if (same) {
            card.append(node('p', role + '与' + same + '相同，这个主题在两处反复出现。可以对照上面的解释，看看它在过程和结果里分别指向什么。'));
        } else {
            card.append(node('p', variant ? '若换一种做法，留意哪些条件会随之改变。这里描述一种可能，并非事情的定局。' :
                '互卦取自中间四爻。读它时，想想事情从开始到结果之间，哪个环节最容易被忽略。', 'notice'));
            card.append(node('p', gua.judgement, 'related-quote'), node('p', getPlainText(gua)));
            const extra = node('details', '', 'reading-extra');
            extra.append(node('summary', '展开' + role + '的分项解读'));
            context(extra, GUA_READINGS[gua.id], false);
            extra.append(lineList(gua, [], false));
            card.append(extra);
        }
        parent.append(card);
    }

    function appendGua(parent, result) {
        const {benGua: gua, bianGua: change, huGua: middle, focus, dongYao, changingIndices} = result;
        const changes = changingIndices || (dongYao ? [dongYao - 1] : []);
        parent.append(node('p', '卦辞　' + gua.judgement, 'gua-judgement'));
        parent.append(node('p', getPlainText(gua), 'plain-card'));
        if (changes.length) parent.append(focusCard(gua, change, focus));
        context(parent, GUA_READINGS[gua.id], false);
        if (!changes.length) parent.append(focusCard(gua, change, focus));
        parent.append(lineList(gua, changes));
        if (middle) related(parent, middle, '互卦', middle.id === gua.id ? '本卦' : '');
        if (change) related(parent, change, '变卦', change.id === middle?.id ? '互卦' : '');
        if (result.tiYong) {
            const {tiYong, shengke} = result;
            const card = node('section', '', 'tiyong-card tiyong-level-' + shengke.level);
            const trigram = tr => tr.symbol + '（' + TRIGRAM_WUXING[tr.symbol] + '）';
            card.append(node('h3', '体用生克 · ' + shengke.relation + ' · ' + shengke.judgment, 'card-header'),
                node('p', '体卦 ' + trigram(tiYong.tiGua) + ' 代表自身，用卦 ' + trigram(tiYong.yongGua) + ' 代表所问的事。'),
                node('p', relations[shengke.relation]));
            parent.append(card);
        }
    }

    function nameCard(parent, result) {
        const {shengke, wuge, fateLevel} = result;
        if (wuge) {
            const fate = CROSS_FATE[fateLevel];
            const card = node('section', '', 'cross-fate-card');
            const count = ['tian', 'ren', 'di', 'zong', 'wai'].filter(key => wuge[key].judgment.level.includes('凶')).length;
            const delta = wuge.sancai.judgment.includes('凶') ? 1 : 0;
            card.append(node('h3', '姓名与生辰合参 · ' + fate.label, 'card-header'), node('p', fate.text),
                node('p', '本次以体用关系“' + shengke.relation + '”起算 ' + shengke.level + ' 级，五格有 ' + count +
                    ' 项带“凶”字，调低 ' + Math.max(0, Math.min(3, count - 1)) + ' 级，三才调低 ' + delta +
                    ' 级，最低保留 1 级，最终为 ' + fateLevel + ' 级。这个分级仅沿用原有笔画与起卦规则，不是八字喜用神评分。', 'notice'));
            parent.append(card);
        } else {
            const card = node('section', '', 'name-eval-card');
            card.append(node('h3', '命名评价 · ' + shengke.relation, 'card-header'), node('p', nameNotes[shengke.level]));
            parent.append(card);
        }
    }

    function saved(row) {
        if (row.mode === 'liuren' || row.mode === 'solar') {
            const sign = LIUREN_DATA[row.id];
            return {title: sign.name, quote: sign.judgment, data: SIX_READINGS[sign.name]};
        }
        const gua = GUA_DATA[row.id - 1];
        const change = row.change ? GUA_DATA[row.change - 1] : null;
        const before = guaToYaoLines(gua);
        const after = change ? guaToYaoLines(change) : before;
        const changingIndices = before.map((line, i) => line.value !== after[i].value ? i : -1).filter(i => i >= 0);
        const focus = getInterpretationFocus(gua, change, changingIndices);
        const title = (row.mode === 'lot' ? '第' + row.id + '签 · ' : '') + gua.name + (change ? ' 之 ' + change.name : '');
        const reading = {benGua: gua, bianGua: change, focus, changingIndices};
        if (['name', 'cross', 'birth', 'meihua'].includes(row.mode)) reading.huGua = calcHuGua(gua);
        return {title, quote: gua.judgement, data: GUA_READINGS[gua.id], reading};
    }

    // 分享只从可收藏的编号重建，不读取表单、位置或命盘。
    function exportSections(savedItem) {
        const {data, reading} = savedItem;
        const output = [['白话解签', data.image], ...topics(data)];
        if (reading) {
            const {benGua: gua, bianGua: change, huGua: middle, focus, changingIndices} = reading;
            if (changingIndices.length) {
                const {rule, quotes} = focusParts(gua, change, focus);
                output.push(['解读焦点', rule], ...quotes.map(q => [q.label, q.text + (q.note ? '　' + q.note : '')]));
            }
            gua.lines.forEach((line, i) => output.push([line, data.lines[i]]));
            if (middle && middle.id !== gua.id) output.push(['互卦 · ' + middle.name, getPlainText(middle)]);
            if (change) output.push(['变卦 · ' + change.name, getPlainText(change)]);
        }
        return output;
    }
    return {appendGua, nameCard, signDetail, saved, exportSections, context, focusParts};
})();

// 旧离线缓存可能先交付 0.9 的 app.js 和卦库。提示重开，不在用户输入时强制刷新。
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('DOMContentLoaded', () => {
        if (typeof GUA_READINGS !== 'undefined' && typeof computeChart === 'function') return;
        const status = document.getElementById('messages');
        const ready = () => {
            const refresh = document.createElement('button');
            refresh.className = 'link-button';
            refresh.textContent = '新解签与命盘已就绪，点此刷新';
            refresh.addEventListener('click', () => location.reload());
            status.replaceChildren(refresh);
        };
        if (navigator.serviceWorker.controller) {
            status.textContent = '正在更新离线资源，请稍候…';
            navigator.serviceWorker.addEventListener('controllerchange', ready, {once: true});
            if (window.caches) caches.keys().then(names => {
                if (names.includes('asktheoracle:' + new URL('./', location.href).href + ':A0.12.0')) ready();
            }).catch(() => {});
        }
    }, {once: true});
}
