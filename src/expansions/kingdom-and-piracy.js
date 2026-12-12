// ============================================================
// kingdom-and-piracy.js
// 5. Пляшки з посланнями на березі (Message Bottles)
// 6. Можливість стати піратом (Pirate Career, Tricorne, Crew, Plunder)
// 7. Можливість заснувати своє королівство (Kingdom, Crown, Taxes, Guards, Laws)
// ============================================================
(function () {
    'use strict';

    // ─── 1. ПРЕДМЕТИ, РЕЦЕПТИ ТА БУДІВЛІ ─────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'pirate_hat': {
                id: 'pirate_hat', name: 'Піратський трикутник', icon: 'pirate_hat',
                category: 'armor', maxStack: 1,
                description: 'Капітанський капелюх. Пірати визнають вас за свого!'
            },
            'kingdom_throne_item': {
                id: 'kingdom_throne_item', name: 'Королівський трон', icon: 'kingdom_throne',
                category: 'building', maxStack: 1, placeable: 'kingdom_throne',
                description: 'Символ вашої влади. Засновує власне королівство!'
            }
        });
    }

    if (window.RECIPE_DB) {
        Object.assign(window.RECIPE_DB, {
            'pirate_hat': {
                id: 'pirate_hat', name: 'Піратський трикутник',
                result: { id: 'pirate_hat', count: 1 },
                materials: [{ id: 'fiber', count: 5 }, { id: 'rope', count: 2 }, { id: 'gold_coin', count: 3 }],
                requires: 'workbench'
            },
            'kingdom_throne_item': {
                id: 'kingdom_throne_item', name: 'Королівський трон',
                result: { id: 'kingdom_throne_item', count: 1 },
                materials: [{ id: 'plank', count: 10 }, { id: 'gold_coin', count: 5 }, { id: 'stone', count: 4 }],
                requires: 'workbench'
            }
        });
    }

    if (window.BUILDING_DB) {
        window.BUILDING_DB['kingdom_throne'] = {
            id: 'kingdom_throne', name: 'Королівський трон', width: 48, height: 48,
            passable: false, maxHealth: 350, func: 'kingdom',
            description: 'Центр вашого королівства'
        };
    }

    const BOTTLE_MESSAGES = [
        {
            title: 'Записка капітана Флінта',
            text: 'Якщо хтось читає це — наш галеон сів на мілину біля східного рифу. Частину золота я сховав неподалік від берега під пальмами!',
            reward: { id: 'gold_coin', count: 4 }
        },
        {
            title: 'Щоденник зниклого дослідника',
            text: 'Острів живий... Удень він тихий, але вночі прокидається туман. Я залишив набої та консерви в ящику, сподіваюся, тобі пощастить більше.',
            reward: { id: 'ammo', count: 8 }
        },
        {
            title: 'Послання вцілілої',
            text: 'Я бачила вогні на півночі острова, біля старого вулкану. Там багато сірки, але лава обпікає. Візьми цю перлину на згадку!',
            reward: { id: 'pearl', count: 2 }
        },
        {
            title: 'Таємна карта контрабандиста',
            text: 'Пірати приймають золото в данину, але справжній капітан носить трикутник і не платить нікому. Ось трохи пороху й металу для початку.',
            reward: { id: 'gunpowder', count: 3 }
        },
        {
            title: 'Лист додому',
            text: 'Ми збудували пліт, але шторм розбив його об скелі. Якщо знайдеш це послання — не втрачай надії й збудуй власний причал!',
            reward: { id: 'canned_food', count: 2 }
        }
    ];

    // ─── 2. ГОЛОВНА СИСТЕМА ──────────────────────────────────
    class KingdomAndPiracySystem {
        constructor(game) {
            this.game = game;

            // 5) Пляшки з посланнями на березі
            this.bottles = []; // [{ x, y, msgIdx, opened }]
            this.bottleWashCd = 90;
            this.readBottlesCount = 0;

            // 6) Піратство
            this.isPirate = false;
            this.pirateRank = 'Матрос';
            this.plunderBonus = 0;
            this.pirateCrew = []; // [{ x, y, hp, maxHp, attackCd, name }]

            // 7) Власне королівство
            this.kingdom = {
                founded: false,
                name: 'Острівне Королівство',
                law: 'peace', // 'peace' | 'war'
                treasury: 0,
                lastTaxDay: 1,
                guards: [] // [{ x, y, hp, maxHp, attackCd }]
            };

            this._spawnInitialBottles();
        }

        _spawnInitialBottles() {
            const w = this.game.world;
            if (!w || !w.tiles) return;
            const ts = w.tileSize || 32;
            const shoreSpots = [];
            for (let ty = 2; ty < w.height - 2; ty++) {
                for (let tx = 2; tx < w.width - 2; tx++) {
                    if (w.getTile(tx, ty) !== 2) continue;
                    const nearWater = w.getTile(tx + 1, ty) <= 1 || w.getTile(tx - 1, ty) <= 1 ||
                                      w.getTile(tx, ty + 1) <= 1 || w.getTile(tx, ty - 1) <= 1;
                    if (nearWater) shoreSpots.push({ x: tx * ts + 16, y: ty * ts + 16 });
                }
            }
            for (let i = 0; i < Math.min(8, shoreSpots.length); i++) {
                const spot = shoreSpots[Math.floor(Math.random() * shoreSpots.length)];
                if (this.bottles.some(b => Math.hypot(b.x - spot.x, b.y - spot.y) < 96)) continue;
                this.bottles.push({
                    x: spot.x, y: spot.y,
                    msgIdx: Math.floor(Math.random() * BOTTLE_MESSAGES.length),
                    opened: false
                });
            }
        }

        update(dt) {
            const p = this.game.player;
            if (!p) return;

            if (this.bottles.length === 0) this._spawnInitialBottles();

            // Викидання нових пляшок на берег з часом
            this.bottleWashCd -= dt;
            if (this.bottleWashCd <= 0) {
                this.bottleWashCd = 110;
                const activeCount = this.bottles.filter(b => !b.opened).length;
                if (activeCount < 8 && this.game.world) {
                    const w = this.game.world, ts = w.tileSize || 32;
                    for (let attempt = 0; attempt < 40; attempt++) {
                        const tx = 5 + Math.floor(Math.random() * (w.width - 10));
                        const ty = 5 + Math.floor(Math.random() * (w.height - 10));
                        if (w.getTile(tx, ty) === 2 && (w.getTile(tx + 1, ty) <= 1 || w.getTile(tx - 1, ty) <= 1)) {
                            this.bottles.push({
                                x: tx * ts + 16, y: ty * ts + 16,
                                msgIdx: Math.floor(Math.random() * BOTTLE_MESSAGES.length),
                                opened: false
                            });
                            break;
                        }
                    }
                }
            }

            // Автоматично стаємо піратом якщо в інвентарі або екіпіровано pirate_hat
            if (!this.isPirate && (p.equippedTool === 'pirate_hat' || p.inventory?.hasItem('pirate_hat', 1))) {
                this.becomePirate(true);
            }

            // Якщо гравець пірат — пірати не нападають
            if (this.isPirate) {
                if (this.game.survivalPlus?.reputation && this.game.survivalPlus.reputation.pirates < 60) {
                    this.game.survivalPlus.reputation.pirates = 60;
                }
                if (this.game.activeRaidPirates?.length) {
                    this.game.activeRaidPirates.length = 0;
                }
            }

            // Оновлення піратської команди та королівської варти
            this._updateAllies(dt, p, this.pirateCrew, true);
            this._updateAllies(dt, p, this.kingdom.guards, false);

            // Королівство: щоденні податки + бафи законів
            if (this.kingdom.founded) {
                const day = this.game.timeSystem ? this.game.timeSystem.day : 1;
                if (day > this.kingdom.lastTaxDay) {
                    const daysPassed = day - this.kingdom.lastTaxDay;
                    this.kingdom.lastTaxDay = day;
                    const buildingsCount = this.game.buildingSystem ? this.game.buildingSystem.buildings.length : 1;
                    const income = Math.max(2, Math.floor(buildingsCount * 0.8) + this.kingdom.guards.length) * daysPassed;
                    this.kingdom.treasury += income;
                    this.game.showNotification(`👑 Казна "${this.kingdom.name}" поповнилась на +${income} золота!`, 'success');
                }
                if (this.kingdom.law === 'peace') {
                    p.energy = Math.min(p.maxEnergy, p.energy + 0.7 * dt);
                    p.health = Math.min(p.maxHealth, p.health + 0.25 * dt);
                }
            }
        }

        _updateAllies(dt, p, allies, isPirateCrew) {
            const enemies = [
                ...(this.game.zombieManager?.zombies || []),
                ...(this.game.phantomPirateSystem?.pirates || [])
            ];
            if (!isPirateCrew && !this.isPirate && this.game.activeRaidPirates) {
                enemies.push(...this.game.activeRaidPirates);
            }

            for (let i = allies.length - 1; i >= 0; i--) {
                const a = allies[i];
                if (a.attackCd > 0) a.attackCd -= dt;

                // Шукаємо найближчого ворога біля гравця або союзника
                let target = null, bestD = 260;
                for (const en of enemies) {
                    const hp = en.hp !== undefined ? en.hp : en.health;
                    if (hp <= 0) continue;
                    const d = Math.hypot(en.x - a.x, en.y - a.y);
                    if (d < bestD) { bestD = d; target = en; }
                }

                if (target) {
                    const dist = Math.hypot(target.x - a.x, target.y - a.y);
                    if (dist > 28) {
                        a.x += ((target.x - a.x) / dist) * 92 * dt;
                        a.y += ((target.y - a.y) / dist) * 92 * dt;
                    } else if (a.attackCd <= 0) {
                        a.attackCd = 1.1;
                        const dmg = (!isPirateCrew && this.kingdom.law === 'war') ? 22 : 16;
                        if (target.hp !== undefined) target.hp = Math.max(0, target.hp - dmg);
                        else target.health = Math.max(0, target.health - dmg);
                        this.game.spawnParticles(target.x, target.y, isPirateCrew ? '#F59E0B' : '#38BDF8', 6);
                    }
                } else {
                    // Слідуємо за гравцем
                    const offsetAng = (i + 1) * 2.1;
                    const tx = p.x + Math.cos(offsetAng) * 52;
                    const ty = p.y + Math.sin(offsetAng) * 52;
                    const d = Math.hypot(tx - a.x, ty - a.y);
                    if (d > 24) {
                        a.x += ((tx - a.x) / d) * 105 * dt;
                        a.y += ((ty - a.y) / d) * 105 * dt;
                    }
                }
            }
        }

        becomePirate(silent = false) {
            if (this.isPirate) return;
            this.isPirate = true;
            this.pirateRank = 'Капітан';
            if (this.game.survivalPlus?.reputation) {
                this.game.survivalPlus.reputation.pirates = Math.max(60, this.game.survivalPlus.reputation.pirates);
            }
            if (!silent) {
                this.game.showNotification('🏴‍☠️ Ви підняли Чорний Прапор і стали ПІРАТОМ! Пірати більше не нападатимуть на вас!', 'success');
            }
        }

        foundKingdom(customName) {
            const p = this.game.player;
            if (!p) return;
            if (this.kingdom.founded) {
                if (customName) this.kingdom.name = customName;
                return;
            }
            const hasThrone = this.game.buildingSystem?.buildings?.some(b => b.type === 'kingdom_throne');
            const inv = p.inventory;
            if (!hasThrone) {
                if (!inv || !inv.hasItem('wood', 10) || !inv.hasItem('gold_coin', 5)) {
                    this.game.showNotification('Потрібно 10 Деревини та 5 Золотих монет (або збудуйте Королівський трон)!', 'warning');
                    return;
                }
                inv.removeItem('wood', 10);
                inv.removeItem('gold_coin', 5);
            }
            this.kingdom.founded = true;
            this.kingdom.name = (customName && customName.trim()) ? customName.trim() : 'Острівне Королівство';
            this.kingdom.lastTaxDay = this.game.timeSystem ? this.game.timeSystem.day : 1;
            this.kingdom.treasury += 5;
            p.addXP?.(100);
            this.game.spawnParticles(p.x, p.y, '#FACC15', 30);
            this.game.showNotification(`👑 Вітаємо! Засновано королівство «${this.kingdom.name}»!`, 'success');
        }

        // ── Взаємодія [E] ──────────────────────────────────────
        handleInteraction(p) {
            const idx = this.bottles.findIndex(b => !b.opened && Math.hypot(b.x - p.x, b.y - p.y) < 55);
            if (idx >= 0) {
                const bottle = this.bottles[idx];
                bottle.opened = true;
                this.readBottlesCount++;
                const msg = BOTTLE_MESSAGES[bottle.msgIdx % BOTTLE_MESSAGES.length];
                if (msg.reward && p.inventory) {
                    p.inventory.addItem(msg.reward.id, msg.reward.count);
                }
                p.addXP?.(20);
                this.openBottleModal(msg);
                return true;
            }

            // Якщо біля королівського трону — відкриваємо панель Королівства
            const throne = this.game.buildingSystem?.buildings?.find(b => b.type === 'kingdom_throne' && Math.hypot(b.x - p.x, b.y - p.y) < 60);
            if (throne) {
                if (!this.kingdom.founded) this.foundKingdom();
                this.openPanel('kingdom');
                return true;
            }

            return false;
        }

        // ── Рендер ─────────────────────────────────────────────
        render(ctx, camera) {
            const p = this.game.player;

            // 1) Пляшки з посланнями на березі
            for (const b of this.bottles) {
                if (b.opened || !camera.isVisible(b.x, b.y, 40)) continue;
                const pos = camera.worldToScreen(b.x, b.y);
                const bob = Math.sin(performance.now() / 350 + b.x) * 2;
                ctx.save();
                ctx.translate(pos.x, pos.y + bob);
                ctx.rotate(-0.45);
                // Скляна пляшка
                ctx.fillStyle = '#10B981';
                ctx.fillRect(-5, -9, 10, 18);
                ctx.fillStyle = '#34D399';
                ctx.fillRect(-3, -14, 6, 6);
                // Корок і сувій всередині
                ctx.fillStyle = '#92400E';
                ctx.fillRect(-2.5, -16, 5, 3);
                ctx.fillStyle = '#FEF3C7';
                ctx.fillRect(-2, -5, 4, 10);
                ctx.restore();

                if (p && Math.hypot(p.x - b.x, p.y - b.y) < 55) {
                    ctx.save();
                    ctx.fillStyle = '#FEF08A';
                    ctx.font = 'bold 11px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('🍾 [E] Прочитати послання', pos.x, pos.y - 18);
                    ctx.restore();
                }
            }

            // 2) Королівський трон
            if (this.game.buildingSystem) {
                for (const b of this.game.buildingSystem.buildings) {
                    if (b.type !== 'kingdom_throne' || !camera.isVisible(b.x, b.y, 60)) continue;
                    const pos = camera.worldToScreen(b.x, b.y);
                    ctx.save();
                    ctx.fillStyle = '#78350F'; ctx.fillRect(pos.x - 16, pos.y - 18, 32, 36);
                    ctx.fillStyle = '#DC2626'; ctx.fillRect(pos.x - 11, pos.y - 12, 22, 22);
                    ctx.fillStyle = '#FACC15'; ctx.fillRect(pos.x - 14, pos.y - 22, 28, 6);
                    if (this.kingdom.founded) {
                        ctx.fillStyle = '#FDE047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                        ctx.fillText(`👑 ${this.kingdom.name}`, pos.x, pos.y - 30);
                    }
                    ctx.restore();
                }
            }

            // 3) Піратська команда та Королівська варта
            for (const c of this.pirateCrew) {
                if (!camera.isVisible(c.x, c.y, 40)) continue;
                const pos = camera.worldToScreen(c.x, c.y);
                ctx.save();
                ctx.fillStyle = '#1E293B'; ctx.fillRect(pos.x - 8, pos.y - 4, 16, 16);
                ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 10, 7, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#DC2626'; ctx.fillRect(pos.x - 8, pos.y - 16, 16, 4);
                ctx.fillStyle = '#FCA5A5'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🏴‍☠️ Матрос', pos.x, pos.y - 22);
                ctx.restore();
            }
            for (const g of this.kingdom.guards) {
                if (!camera.isVisible(g.x, g.y, 40)) continue;
                const pos = camera.worldToScreen(g.x, g.y);
                ctx.save();
                ctx.fillStyle = '#1D4ED8'; ctx.fillRect(pos.x - 8, pos.y - 4, 16, 16);
                ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 10, 7, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#FACC15'; ctx.fillRect(pos.x - 7, pos.y - 17, 14, 5);
                ctx.fillStyle = '#BAE6FD'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🛡️ Вартовий', pos.x, pos.y - 23);
                ctx.restore();
            }

            // 4) Капелюх пірата або Золота корона на гравцеві
            if (p && !p.inBoat && !p.inBuggy) {
                const pos = camera.worldToScreen(p.x, p.y);
                if (this.kingdom.founded) {
                    ctx.save();
                    ctx.fillStyle = '#FACC15';
                    ctx.beginPath();
                    ctx.moveTo(pos.x - 9, pos.y - 22);
                    ctx.lineTo(pos.x - 6, pos.y - 31);
                    ctx.lineTo(pos.x, pos.y - 25);
                    ctx.lineTo(pos.x + 6, pos.y - 31);
                    ctx.lineTo(pos.x + 9, pos.y - 22);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                } else if (this.isPirate) {
                    ctx.save();
                    ctx.fillStyle = '#0F172A';
                    ctx.beginPath();
                    ctx.moveTo(pos.x - 14, pos.y - 20);
                    ctx.lineTo(pos.x, pos.y - 33);
                    ctx.lineTo(pos.x + 14, pos.y - 20);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#F8FAFC';
                    ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('☠', pos.x, pos.y - 22);
                    ctx.restore();
                }
            }
        }

        // ── UI Модалки ─────────────────────────────────────────
        openBottleModal(msg) {
            const modal = ensureModal('modal-bottle', '🍾 Послання в пляшці');
            const itemName = msg.reward ? (window.ITEM_DB?.[msg.reward.id]?.name || msg.reward.id) : '';
            modal.querySelector('.kp-body').innerHTML = `
                <div style="background:#FEF3C7;color:#451A03;padding:16px;border-radius:10px;border:2px solid #D97706;font-family:Georgia,serif;">
                    <h4 style="margin:0 0 8px 0;">📜 ${msg.title}</h4>
                    <p style="margin:0 0 10px 0;line-height:1.45;">"${msg.text}"</p>
                    ${msg.reward ? `<div style="font-weight:bold;color:#92400E;">🎁 Знайдено прикріплений пакунок: ${itemName} ×${msg.reward.count}</div>` : ''}
                </div>
            `;
            modal.style.display = 'flex';
        }

        openPanel(tab = 'kingdom') {
            const modal = ensureModal('modal-kingdom-piracy', '👑 Королівство та 🏴‍☠️ Піратство');
            const body = modal.querySelector('.kp-body');
            const p = this.game.player;
            const k = this.kingdom;

            body.innerHTML = `
                <div style="display:flex;gap:8px;margin-bottom:14px;">
                    <button id="tab-kingdom" style="flex:1;padding:8px;border:none;border-radius:6px;cursor:pointer;font-weight:bold;background:${tab === 'kingdom' ? '#CA8A04' : '#1E293B'};color:#fff;">👑 Королівство</button>
                    <button id="tab-piracy" style="flex:1;padding:8px;border:none;border-radius:6px;cursor:pointer;font-weight:bold;background:${tab === 'piracy' ? '#DC2626' : '#1E293B'};color:#fff;">🏴‍☠️ Піратство</button>
                </div>
                <div id="kp-tab-content"></div>
            `;

            body.querySelector('#tab-kingdom').onclick = () => this.openPanel('kingdom');
            body.querySelector('#tab-piracy').onclick = () => this.openPanel('piracy');

            const content = body.querySelector('#kp-tab-content');
            if (tab === 'kingdom') {
                if (!k.founded) {
                    content.innerHTML = `
                        <p style="color:#CBD5E1;margin-top:0;">Заснуйте власне королівство на острові! Ви отримаєте корону, щоденні податки золотом, закони та королівську варту.</p>
                        <input id="kingdom-name-input" value="${k.name}" placeholder="Назва королівства" style="width:100%;box-sizing:border-box;padding:8px;margin-bottom:10px;border-radius:6px;border:1px solid #475569;background:#0F172A;color:#fff;">
                        <button id="btn-found-kingdom" style="width:100%;padding:10px;background:#CA8A04;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">👑 Заснувати (10 Деревини + 5 Золота або Трон)</button>
                    `;
                    content.querySelector('#btn-found-kingdom').onclick = () => {
                        const nm = content.querySelector('#kingdom-name-input').value;
                        this.foundKingdom(nm);
                        this.openPanel('kingdom');
                    };
                } else {
                    content.innerHTML = `
                        <div style="background:#1E293B;padding:12px;border-radius:8px;margin-bottom:10px;">
                            <div style="font-size:16px;font-weight:bold;color:#FACC15;">👑 ${k.name}</div>
                            <div style="margin-top:6px;">💰 Казна: <b>${k.treasury}</b> золота | 🛡️ Варта: <b>${k.guards.length}/3</b></div>
                        </div>
                        <div style="display:flex;flex-direction:column;gap:8px;">
                            <button id="btn-collect-tax" style="padding:9px;background:#16A34A;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">💰 Забрати золото з казни (${k.treasury})</button>
                            <button id="btn-hire-guard" style="padding:9px;background:#0284C7;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">🛡️ Найняти Королівського вартового (5 золота)</button>
                            <button id="btn-toggle-law" style="padding:9px;background:#7C3AED;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">📜 Закон: ${k.law === 'peace' ? 'Мирний (регенерація)' : 'Військовий (+сила варти)'}</button>
                        </div>
                    `;
                    content.querySelector('#btn-collect-tax').onclick = () => {
                        if (k.treasury > 0) {
                            p?.inventory?.addItem('gold_coin', k.treasury);
                            this.game.showNotification(`💰 Зібрано ${k.treasury} золотих монет з казни!`, 'success');
                            k.treasury = 0;
                            this.openPanel('kingdom');
                        } else {
                            this.game.showNotification('Казна порожня! Приходьте наступного дня.', 'info');
                        }
                    };
                    content.querySelector('#btn-hire-guard').onclick = () => {
                        if (k.guards.length >= 3) return this.game.showNotification('Максимум 3 королівських вартових!', 'warning');
                        if (!p?.inventory?.hasItem('gold_coin', 5)) return this.game.showNotification('Потрібно 5 золотих монет!', 'warning');
                        p.inventory.removeItem('gold_coin', 5);
                        k.guards.push({ x: p.x + 30, y: p.y + 20, hp: 100, maxHp: 100, attackCd: 0 });
                        this.game.showNotification('🛡️ Королівський вартовий присягнув вам на вірність!', 'success');
                        this.openPanel('kingdom');
                    };
                    content.querySelector('#btn-toggle-law').onclick = () => {
                        k.law = k.law === 'peace' ? 'war' : 'peace';
                        this.openPanel('kingdom');
                    };
                }
            } else {
                content.innerHTML = `
                    <div style="background:#1E293B;padding:12px;border-radius:8px;margin-bottom:10px;">
                        Статус: <b style="color:${this.isPirate ? '#4ADE80' : '#94A3B8'};">${this.isPirate ? '🏴‍☠️ Капітан піратів' : 'Звичайний виживальник'}</b><br>
                        Команда матросів: <b>${this.pirateCrew.length}/3</b> | Прочитано пляшок: <b>${this.readBottlesCount}</b>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        ${!this.isPirate
                            ? `<button id="btn-become-pirate" style="padding:10px;background:#DC2626;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">🏴‍☠️ Стати піратом (3 золота або Трикутник)</button>`
                            : `<button id="btn-hire-pirate" style="padding:9px;background:#B45309;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">⚓ Найняти пірата-матроса (4 золота)</button>
                               <button id="btn-pirate-raid" style="padding:9px;background:#7F1D1D;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold;">💰 Надіслати матросів у набіг (раз на день)</button>`
                        }
                    </div>
                `;
                const btnBecome = content.querySelector('#btn-become-pirate');
                if (btnBecome) {
                    btnBecome.onclick = () => {
                        if (p?.inventory?.hasItem('pirate_hat', 1)) {
                            this.becomePirate();
                        } else if (p?.inventory?.hasItem('gold_coin', 3)) {
                            p.inventory.removeItem('gold_coin', 3);
                            p.inventory.addItem('pirate_hat', 1);
                            this.becomePirate();
                        } else {
                            return this.game.showNotification('Потрібно 3 золоті монети або скрафчений Піратський трикутник!', 'warning');
                        }
                        this.openPanel('piracy');
                    };
                }
                const btnHireP = content.querySelector('#btn-hire-pirate');
                if (btnHireP) {
                    btnHireP.onclick = () => {
                        if (this.pirateCrew.length >= 3) return this.game.showNotification('Максимум 3 матроси в команді!', 'warning');
                        if (!p?.inventory?.hasItem('gold_coin', 4)) return this.game.showNotification('Потрібно 4 золоті монети!', 'warning');
                        p.inventory.removeItem('gold_coin', 4);
                        this.pirateCrew.push({ x: p.x - 30, y: p.y + 20, hp: 90, maxHp: 90, attackCd: 0 });
                        this.game.showNotification('🏴‍☠️ Новий пірат приєднався до вашої команди!', 'success');
                        this.openPanel('piracy');
                    };
                }
                const btnRaid = content.querySelector('#btn-pirate-raid');
                if (btnRaid) {
                    btnRaid.onclick = () => {
                        const day = this.game.timeSystem ? this.game.timeSystem.day : 1;
                        if (this._lastRaidDay === day) return this.game.showNotification('Сьогодні матроси вже ходили в набіг!', 'warning');
                        this._lastRaidDay = day;
                        const gold = 2 + Math.floor(Math.random() * 4) + this.pirateCrew.length;
                        p?.inventory?.addItem('gold_coin', gold);
                        p?.inventory?.addItem('ammo', 5);
                        this.game.showNotification(`🏴‍☠️ Ваші пірати повернулися зі здобиччю: +${gold} золота та 5 набоїв!`, 'success');
                    };
                }
            }
            modal.style.display = 'flex';
        }
    }

    function ensureModal(id, title) {
        let m = document.getElementById(id);
        if (!m) {
            m = document.createElement('div');
            m.id = id;
            m.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.78);display:none;align-items:center;justify-content:center;z-index:9999;';
            m.innerHTML = `
                <div style="background:#0F172A;border:2px solid #334155;border-radius:14px;padding:20px;width:420px;max-width:92vw;color:#F8FAFC;font-family:system-ui,sans-serif;position:relative;">
                    <button class="kp-close" style="position:absolute;top:10px;right:12px;background:none;border:none;color:#94A3B8;font-size:22px;cursor:pointer;">&times;</button>
                    <h3 style="margin-top:0;color:#FACC15;">${title}</h3>
                    <div class="kp-body"></div>
                </div>
            `;
            m.querySelector('.kp-close').onclick = () => { m.style.display = 'none'; };
            document.body.appendChild(m);
        }
        return m;
    }

    // ─── 3. ІНТЕГРАЦІЯ З GAME ТА ЗБЕРЕЖЕННЯМ ──────────────────
    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.kingdomPiracy = new KingdomAndPiracySystem(this);
        };

        const origCollect = Game.prototype.collectSaveData;
        Game.prototype.collectSaveData = function (data) {
            data = origCollect.call(this, data);
            if (this.kingdomPiracy) {
                const kp = this.kingdomPiracy;
                data.kingdomPiracy = {
                    bottles: kp.bottles,
                    readBottlesCount: kp.readBottlesCount,
                    isPirate: kp.isPirate,
                    pirateCrew: kp.pirateCrew,
                    kingdom: kp.kingdom
                };
            }
            return data;
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            this.kingdomPiracy = new KingdomAndPiracySystem(this);
            const raw = window.SaveManager?.load();
            if (raw?.kingdomPiracy) {
                const s = raw.kingdomPiracy;
                if (s.bottles?.length) this.kingdomPiracy.bottles = s.bottles;
                this.kingdomPiracy.readBottlesCount = s.readBottlesCount || 0;
                this.kingdomPiracy.isPirate = !!s.isPirate;
                this.kingdomPiracy.pirateCrew = s.pirateCrew || [];
                if (s.kingdom) this.kingdomPiracy.kingdom = { ...this.kingdomPiracy.kingdom, ...s.kingdom };
            }
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            origUpdate.call(this, dt);
            if (this.kingdomPiracy) this.kingdomPiracy.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            origRender.call(this);
            if (this.kingdomPiracy && this.camera) {
                this.kingdomPiracy.render(this.ctx, this.camera);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.kingdomPiracy && this.kingdomPiracy.handleInteraction(this.player)) return true;
            return origInteract.call(this);
        };
    }

    // Не даємо піратським кораблям атакувати гравця, якщо він пірат
    if (window.PirateManager) {
        const origPMUpdate = PirateManager.prototype.update;
        PirateManager.prototype.update = function (dt, game) {
            if (game?.kingdomPiracy?.isPirate) return;
            origPMUpdate.call(this, dt, game);
        };
    }

    window.addEventListener('DOMContentLoaded', () => {
        const sideBtns = document.querySelector('.side-buttons');
        if (sideBtns && !document.getElementById('btn-toggle-kingdom')) {
            const b = document.createElement('button');
            b.className = 'side-btn';
            b.id = 'btn-toggle-kingdom';
            b.title = 'Королівство та Піратство';
            b.textContent = '👑';
            b.onclick = () => window.game?.kingdomPiracy?.openPanel('kingdom');
            sideBtns.appendChild(b);
        }
    });

    if (window.drawItemIcon) {
        const origIcon = window.drawItemIcon;
        window.drawItemIcon = function (ctx, itemId, x, y, size) {
            const cx = x + size / 2, cy = y + size / 2, s = size;
            if (itemId === 'pirate_hat') {
                ctx.save();
                ctx.fillStyle = '#0F172A';
                ctx.beginPath();
                ctx.moveTo(cx - s * 0.34, cy + s * 0.16);
                ctx.lineTo(cx, cy - s * 0.28);
                ctx.lineTo(cx + s * 0.34, cy + s * 0.16);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText('☠', cx, cy + s * 0.04);
                ctx.restore();
                return;
            }
            if (itemId === 'kingdom_throne_item') {
                ctx.save();
                ctx.fillStyle = '#FACC15';
                ctx.beginPath();
                ctx.moveTo(cx - s * 0.28, cy + s * 0.18);
                ctx.lineTo(cx - s * 0.22, cy - s * 0.2);
                ctx.lineTo(cx, cy - s * 0.02);
                ctx.lineTo(cx + s * 0.22, cy - s * 0.2);
                ctx.lineTo(cx + s * 0.28, cy + s * 0.18);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
                return;
            }
            origIcon.call(this, ctx, itemId, x, y, size);
        };
    }

    console.log('[kingdom-and-piracy.js] Пляшки з посланнями, Піратство та Власне Королівство — завантажено ✅');
})();
