/**
 * AskTheOracle — 动画控制
 *
 * Copyright (C) 2026 天问 (AskTheOracle)
 * Licensed under GNU AGPL v3.0
 */

const Animation = {
    drawGua(container, yao, animate = false) {
        const line = document.createElement('div');
        line.className = yao.type === 'yang' ? 'yao yao-yang' : 'yao yao-yin';
        if (animate) line.classList.add('coin-flip');
        if (yao.changing) {
            const mark = document.createElement('span');
            mark.className = 'yao-changing-mark';
            mark.textContent = yao.type === 'yang' ? '●' : '×';
            line.append(mark);
        }
        container.prepend(line);
    },

    animateCoinFlip(container, yao) {
        this.drawGua(container, yao, true);
    },

    animateJiaobei(container, result) {
        const pair = document.createElement('div');
        pair.className = 'jiaobei-result jiaobei-' + result.type;
        for (let i = 0; i < 2; i++) {
            const cup = document.createElement('span');
            cup.className = 'jiaobei-cup';
            if (result.type === 'xiaobei' || (result.type === 'shengbei' && i === 1)) {
                cup.classList.add('face-up');
            }
            pair.append(cup);
        }
        const label = document.createElement('div');
        label.className = 'jiaobei-label';
        label.textContent = result.label;
        pair.append(label);
        container.append(pair);
    },

    animateLiuren(container, liurenResult) {
        // 清除旧内容
        container.querySelectorAll('.yao, .coin-flip, .meihua-trigram, .liuren-palm').forEach(function (el) { el.remove(); });
        var placeholder = container.querySelector('.placeholder');
        if (placeholder) placeholder.style.display = 'none';
        container.classList.remove('meihua-mode');

        var palm = document.createElement('div');
        palm.className = 'liuren-palm';

        // 六掌诀位置
        var positions = [
            { name: '大安', top: '10%', left: '50%' },
            { name: '留连', top: '28%', left: '72%' },
            { name: '速喜', top: '52%', left: '72%' },
            { name: '赤口', top: '75%', left: '50%' },
            { name: '小吉', top: '52%', left: '28%' },
            { name: '空亡', top: '28%', left: '28%' }
        ];

        positions.forEach(function (pos, i) {
             var dot = document.createElement('div');
             dot.className = 'liuren-dot';
             dot.style.top = pos.top;
             dot.style.left = pos.left;
             dot.style.marginLeft = '-6px';
             dot.style.marginTop = '-6px';

            // 亮起步骤中的位置
            var isInSteps = false;
            liurenResult.steps.forEach(function (s) {
                if (s.idx === i) isInSteps = true;
            });
            if (isInSteps) {
                dot.classList.add('liuren-dot-active');
                dot.style.backgroundColor = liurenResult.result.color;
                dot.style.animationDelay = '0s';
            }
            if (i === liurenResult.position) {
                dot.classList.add('liuren-dot-final');
                dot.style.backgroundColor = liurenResult.result.color;
            }

            var label = document.createElement('div');
            label.className = 'liuren-dot-label';
            label.textContent = pos.name;
            if (i === liurenResult.position) {
                label.classList.add('liuren-dot-label-final');
                label.style.color = liurenResult.result.color;
            }
            dot.appendChild(label);

            palm.appendChild(dot);
        });

        container.appendChild(palm);
    }
};
