/* SPDX-License-Identifier: LicenseRef-MITNC-1.0 */
/* 天问 · 手动收藏及卡片导出 */
const Journal = (() => {
    const key = 'AskTheOracle:book:1';
    const labels = {
        tongqian: '铜钱掷爻', daily: '每日一卦', lot: '灵签', birth: '生辰起卦',
        meihua: '梅花易数', jiaobei: '掷筊问杯', name: '姓名起卦', cross: '交叉起卦',
        liuren: '小六壬', solar: '小六壬'
    };
    const byId = id => document.getElementById(id);
    const isSix = mode => mode === 'liuren' || mode === 'solar';
    const isGua = id => Number.isInteger(id) && id >= 1 && id <= 64;
    const limit = 30;
    let persistent = true;
    let entries = [];

    function day(date = new Date()) {
        return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
            .map(n => String(n).padStart(2, '0')).join('-');
    }

    // Never serialize a result object. Some readings contain a full name and birthday.
    function summary(mode, result) {
        return {
            mode, date: result.castDate, id: isSix(mode) ? result.position : result.benGua.id,
            change: result.bianGua?.id || 0
        };
    }

    function valid(row) {
        return row && Object.hasOwn(labels, row.mode) && typeof row.date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(row.date) && (isSix(row.mode)
                ? Number.isInteger(row.id) && row.id >= 0 && row.id < 6 && row.change === 0
                : isGua(row.id) && (row.change === 0 || isGua(row.change)));
    }

    function read() {
        if (!persistent) return;
        try {
            const data = JSON.parse(localStorage.getItem(key) || '[]');
            entries = Array.isArray(data) ? data.filter(valid).slice(0, limit) : [];
        } catch {
            persistent = false;
        }
    }

    function persist() {
        try {
            if (entries.length) localStorage.setItem(key, JSON.stringify(entries));
            else localStorage.removeItem(key);
            persistent = true;
        } catch {
            persistent = false;
        }
    }

    function save(mode, result) {
        read();
        const row = summary(mode, result);
        entries = entries.filter(e => e.mode !== row.mode || e.id !== row.id ||
            e.date !== row.date || e.change !== row.change);
        entries.unshift(row);
        entries.length = Math.min(entries.length, limit);
        persist();
        byId('save-status').textContent = persistent ? '已收藏到藏卦簿。' : '浏览器限制了存储，收藏仅在本页有效。';
    }

    function item(tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        return element;
    }

    function render() {
        const list = byId('journal-list');
        list.replaceChildren();
        if (!entries.length) list.append(item('p', '还没有收藏。起卦后可在解读下方收藏。'));
        byId('btn-clear').hidden = !entries.length;
        byId('btn-clear').textContent = '清空收藏';
        byId('journal-status').textContent = persistent ? '' : '本页无法正常使用本地存储。';
        entries.forEach((row, index) => {
            const data = Readings.saved(row);
            const detail = document.createElement('details');
            const title = item('summary', data.title);
            title.append(item('small', row.date + ' · ' + labels[row.mode]));
            const remove = item('button', '移除此条');
            remove.className = 'link-button';
            remove.setAttribute('aria-label', '移除' + data.title);
            remove.addEventListener('click', () => {
                entries.splice(index, 1);
                persist();
                render();
                (list.querySelector('summary') || byId('btn-close')).focus();
            });
            detail.append(title);
            // 旧版摘要也能还原卦象与焦点，打开时才建立较长的解读内容。
            detail.addEventListener('toggle', () => {
                if (!detail.open || detail.childElementCount > 1) return;
                if (data.reading) Readings.appendGua(detail, data.reading);
                else Readings.signDetail(detail, LIUREN_DATA[row.id]);
                detail.append(remove);
            });
            list.append(detail);
        });
    }

    function init() {
        const dialog = byId('journal');
        byId('btn-journal').addEventListener('click', () => {
            read();
            render();
            dialog.showModal();
        });
        byId('btn-close').addEventListener('click', () => dialog.close());
        byId('btn-clear').addEventListener('click', function () {
            if (this.textContent === '清空收藏') {
                this.textContent = '确认清空全部收藏';
                return;
            }
            entries = [];
            persist();
            render();
            byId('btn-close').focus();
        });
        window.addEventListener('storage', event => {
            if (dialog.open && (event.key === key || !event.key)) { read(); render(); }
        });
    }

    function drawCard(mode, result) {
        const row = summary(mode, result);
        const data = Readings.saved(row);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const width = 900;
        const margin = 72;
        const maxWidth = width - 2 * margin;
        const layout = [];
        let y = 80;

        // 先按实际字体测量全部段落，再设置画布高度，避免长签文被截断。
        function write(text, size, color, align = 'left', serif = false) {
            const font = size + 'px ' + (serif ? 'serif' : 'sans-serif');
            const lineHeight = Math.ceil(size * 1.56);
            ctx.font = font;
            let line = '';
            function flush() {
                if (line) {
                    layout.push({font, text: line, y, color, align});
                    y += lineHeight;
                }
                line = '';
            }
            for (const char of text) {
                if (ctx.measureText(line + char).width > maxWidth) flush();
                line += char;
            }
            flush();
        }
        const gold = '#efcd91';
        write('天 问   /   ' + labels[mode], 32, gold, 'center', true);
        y += 18;
        write(data.title, 46, '#fff1d1', 'center', true);
        write(row.date, 24, '#b9cfdf', 'center');
        y += 30;
        write(data.quote, 30, '#f3e9d5', 'left', true);
        for (const [label, body] of Readings.exportSections(data)) {
            y += 24;
            write(label, 29, gold, 'left', true);
            write(body, 27, '#e3eee6');
        }
        y += 45;
        write('仅供娱乐，请勿据此作出人生决策', 23, '#bbcbc4', 'center');
        canvas.height = y + 58;
        canvas.width = width;
        const gradient = ctx.createLinearGradient(0, 0, width, canvas.height);
        gradient.addColorStop(0, '#173651');
        gradient.addColorStop(1, '#071421');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, canvas.height);
        ctx.strokeStyle = '#b79863';
        ctx.strokeRect(25, 25, width - 50, canvas.height - 50);
        ctx.textBaseline = 'top';
        for (const line of layout) {
            ctx.font = line.font;
            ctx.fillStyle = line.color;
            ctx.textAlign = line.align;
            ctx.fillText(line.text, line.align === 'center' ? width / 2 : margin, line.y);
        }
        return {canvas, title: data.title};
    }

    function download(mode, result) {
        const {canvas, title} = drawCard(mode, result);
        canvas.toBlob(blob => {
            if (!blob) {
                byId('save-status').textContent = '图片生成失败，请重试。';
                return;
            }
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = title + '_天问.png';
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        }, 'image/png');
    }

    return { init, day, save, download };
})();
