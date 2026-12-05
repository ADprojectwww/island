// ============================================================
// ghost-merchant.js
// ТОРГОВЕЦЬ-ПРИВИД ІЗ «НЕМАТЕРІАЛЬНОЮ» ВАЛЮТОЮ:
//  1. Припливає на примарному човні в туман або виходить із тіні в затемнення (чи опівночі)
//  2. Торгує не за золото, а за характеристики та тимчасові прокляття:
//     • -40% макс. HP на 1 день → Коса Душ (легендарна зброя з вампіризмом)
//     • -40% макс. HP на 1 день → Карта Примарного Скарбу
//     • Без бігу (-45% швидкості) на 3 хв → 3 Кристали Пустоти
//     • -50% Психіки → +5 слотів інвентарю назавжди
//     • -50% Психіки → Рідкісний рецепт «Еліксир Привида»
// ============================================================
(function () {
    'use strict';

    const ONE_GAME_DAY_SEC = 600; // відповідає TimeSystem.dayDurationReal
    const NO_SPRINT_SEC = 180;    // 3 хвилини без бігу
    const GHOST_SPEED_SEC = 25;   // баф Еліксиру Привида

    // ─── 1. НОВІ ПРЕДМЕТИ ТА РЕЦЕПТ ──────────────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'soul_scythe': {
                id: 'soul_scythe',
                name: 'Коса Душ',
                icon: 'soul_scythe',
                category: 'tool',
                toolType: 'scythe',
                damage: 56,
                range: 78,
                cooldown: 0.42,
                maxStack: 1,
                description: 'Легендарна зброя Торговця-Привида: 56 шкоди і краде +6 HP за удар'
            },
            'ghost_treasure_map': {
                id: 'ghost_treasure_map',
                name: 'Карта Примарного Скарбу',
                icon: 'ghost_treasure_map',
                category: 'food',
                effects: {},
                maxStack: 3,
                description: 'Використайте в інвентарі, щоб позначити примарний скарб на карті (M)'
            },
            'phantom_elixir': {
                id: 'phantom_elixir',
                name: 'Еліксир Привида',
                icon: 'phantom_elixir',
                category: 'food',
                effects: { health: 60, energy: 40 },
                maxStack: 5,
                description: 'Рідкісне зілля: +60 HP, +60 Психіки, +40 Енергії та +35% швидкості на 25с'
            }
        });
    }

    if (window.RECIPE_DB) {
        window.RECIPE_DB['phantom_elixir'] = {
            id: 'phantom_elixir',
            name: 'Еліксир Привида',
            result: { id: 'phantom_elixir', count: 1 },
            materials: [
                { id: window.ITEM_DB?.void_crystal ? 'void_crystal' : 'rare_material', count: 1 },
                { id: 'berry', count: 3 },
                { id: 'water', count: 1 }
            ],
            requires: 'ghost_pact'
        };
    }

    // ─── 2. ДОПОМІЖНІ ЗВУКИ ──────────────────────────────────────
    function playGhostChime() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            const ctx = new Ctx();
            const now = ctx.currentTime;
            [330, 247, 196].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.14);
                gain.gain.setValueAtTime(0.001, now + idx * 0.14);
                gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.14 + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.9);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.14);
                osc.stop(now + idx * 0.14 + 0.95);
            });
            setTimeout(() => ctx.close().catch(() => {}), 1600);
        } catch (_) {}
    }

    function formatTimer(sec) {
        const s = Math.max(0, Math.ceil(sec));
        const m = Math.floor(s / 60);
        const rem = s % 60;
        return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }

    // ─── 3. ГОЛОВНИЙ МЕНЕДЖЕР ТОРГОВЦЯ-ПРИВИДА ───────────────────
    class GhostMerchantSystem {
        constructor(game) {
            this.game = game;
            this.merchant = {
                active: false,
                x: 0,
                y: 0,
                mode: 'boat', // 'boat' | 'eclipse'
                stayTimer: 0,
                bobPhase: 0,
                reason: 'fog'
            };
            this.cooldown = 35; // невелика затримка на старті
            this.curses = {
                hpSacrificeTimer: 0,
                hpSacrificeAmount: 0,
                noSprintTimer: 0,
                ghostSpeedTimer: 0
            };
            this.bonusSlots = 0;
            this.unlockedElixirRecipe = false;
            this.treasures = []; // { id, x, y, opened }
            this.modalOpen = false;
            this._hudEl = null;
        }

        // ── Поточна психіка з усіх підсистем ──────────────────────
        getSanity() {
            if (this.game.mysticSystem && Number.isFinite(this.game.mysticSystem.sanity)) {
                return this.game.mysticSystem.sanity;
            }
            if (this.game.megaSystem && Number.isFinite(this.game.megaSystem.sanity)) {
                return this.game.megaSystem.sanity;
            }
            return 100;
        }

        changeSanity(delta) {
            let newVal = Math.max(0, Math.min(100, this.getSanity() + delta));
            if (this.game.mysticSystem) {
                const maxS = this.game.mysticSystem.maxSanity || 100;
                this.game.mysticSystem.sanity = Math.max(0, Math.min(maxS, this.game.mysticSystem.sanity + delta));
                newVal = this.game.mysticSystem.sanity;
            }
            if (this.game.megaSystem) {
                const maxS = this.game.megaSystem.maxSanity || 100;
                this.game.megaSystem.sanity = Math.max(0, Math.min(maxS, this.game.megaSystem.sanity + delta));
            }
            const bar = document.getElementById('hud-sanity');
            const text = document.getElementById('hud-sanity-text');
            if (bar) bar.style.width = `${Math.round(newVal)}%`;
            if (text) text.textContent = `${Math.round(newVal)}/100`;
            const vignette = document.getElementById('sanity-vignette');
            if (vignette) {
                if (newVal < 50) {
                    const intensity = (50 - newVal) / 50;
                    vignette.style.opacity = (intensity * 0.85).toFixed(2);
                    vignette.style.boxShadow = `inset 0 0 ${Math.round(80 + intensity * 100)}px rgba(88, 28, 135, ${0.4 + intensity * 0.5})`;
                } else {
                    vignette.style.opacity = '0';
                }
            }
        }

        // ── Перевірка умов появи: туман або затемнення (або пізня ніч) ──
        getSpawnCondition() {
            const g = this.game;
            const p = g.player;
            if (!p) return null;

            if (g.worldEventsSystem?.eclipseActive) {
                return { reason: 'eclipse', mode: 'eclipse' };
            }
            if (g.weatherSystem?.current === 'fog') {
                return { reason: 'fog', mode: 'boat' };
            }
            if (g.viralFogSystem && g.viralFogSystem.strengthAt(p.x, p.y) >= 0.25) {
                return { reason: 'viral_fog', mode: 'eclipse' };
            }
            const hour = g.timeSystem ? g.timeSystem.hour : 12;
            if (hour >= 23.0 || hour < 3.0) {
                return { reason: 'midnight', mode: 'boat' };
            }
            return null;
        }

        // ── Пошук точки спавну біля берега або на суші ─────────────
        findSpawnPoint(mode) {
            const w = this.game.world;
            const p = this.game.player;
            const ts = this.game.tileSize || 32;
            if (!w || !p) return null;

            const ptx = Math.floor(p.x / ts);
            const pty = Math.floor(p.y / ts);

            if (mode === 'boat') {
                let bestCoast = null;
                let bestDist = Infinity;
                for (let dy = -18; dy <= 18; dy++) {
                    for (let dx = -18; dx <= 18; dx++) {
                        const tx = ptx + dx;
                        const ty = pty + dy;
                        if (tx < 2 || ty < 2 || tx >= w.width - 2 || ty >= w.height - 2) continue;
                        const t = w.getTile(tx, ty);
                        if (t !== 1 && t !== 0) continue; // вода або мілина
                        // Має межувати з берегом (тайл >= 2)
                        const hasShore = [
                            w.getTile(tx + 1, ty),
                            w.getTile(tx - 1, ty),
                            w.getTile(tx, ty + 1),
                            w.getTile(tx, ty - 1)
                        ].some(nt => nt >= 2 && nt <= 4);
                        if (!hasShore) continue;
                        const wx = (tx + 0.5) * ts;
                        const wy = (ty + 0.5) * ts;
                        const dist = Math.hypot(wx - p.x, wy - p.y);
                        if (dist >= 110 && dist <= 520 && dist < bestDist) {
                            bestDist = dist;
                            bestCoast = { x: wx, y: wy };
                        }
                    }
                }
                if (bestCoast) return bestCoast;
            }

            // Для затемнення або якщо берег далеко — на прохідній суші поруч
            for (let attempt = 0; attempt < 40; attempt++) {
                const ang = Math.random() * Math.PI * 2;
                const r = 135 + Math.random() * 110;
                const wx = p.x + Math.cos(ang) * r;
                const wy = p.y + Math.sin(ang) * r;
                if (w.isWalkable(wx, wy, 26, 26, this.game.buildingSystem, p.x, p.y)) {
                    return { x: wx, y: wy };
                }
            }
            return null;
        }

        spawnMerchant(cond) {
            const pt = this.findSpawnPoint(cond.mode);
            if (!pt) return;

            this.merchant = {
                active: true,
                x: pt.x,
                y: pt.y,
                mode: cond.mode,
                stayTimer: 85,
                bobPhase: 0,
                reason: cond.reason
            };
            this.cooldown = 210;

            playGhostChime();
            this.game.spawnParticles(pt.x, pt.y, '#2DD4BF', 28);

            if (cond.reason === 'eclipse') {
                this.game.showNotification('🌑 Крізь затемнення з’явився Торговець-Привид! Шукай бірюзовий силует поруч.', 'warning');
            } else if (cond.reason === 'fog' || cond.reason === 'viral_fog') {
                this.game.showNotification('🌫️ З туману виплив Торговець-Привид! Він торгує за прокляття й психіку.', 'info');
            } else {
                this.game.showNotification('💀 Опівночі до берега пристав Човен-Привид із загадковим торговцем!', 'info');
            }
        }

        // ── Оновлення щокадру ──────────────────────────────────────
        update(dt) {
            const g = this.game;
            const p = g.player;
            if (!p) return;

            // 1. Синхронізація слотів інвентарю (якщо куплено перманентну кишеню)
            if (p.inventory && this.bonusSlots > 0) {
                const minExpected = 30 + this.bonusSlots;
                if (p.inventory.maxSlots < minExpected) {
                    this.expandInventoryBy(minExpected - p.inventory.maxSlots);
                }
            }

            // 2. Таймери проклять і бафів
            if (this.curses.hpSacrificeTimer > 0) {
                this.curses.hpSacrificeTimer -= dt;
                if (this.curses.hpSacrificeTimer <= 0) {
                    this.curses.hpSacrificeTimer = 0;
                    const restore = this.curses.hpSacrificeAmount || 0;
                    this.curses.hpSacrificeAmount = 0;
                    if (restore > 0) {
                        p.maxHealth += restore;
                        p.health = Math.min(p.maxHealth, p.health + Math.round(restore * 0.5));
                    }
                    g.showNotification('🩸 Кровава застава минула! Ваше максимальне здоров’я відновлено.', 'success');
                    if (window.updateHUD) window.updateHUD();
                }
            }

            if (this.curses.noSprintTimer > 0) {
                this.curses.noSprintTimer -= dt;
                if (this.curses.noSprintTimer <= 0) {
                    this.curses.noSprintTimer = 0;
                    g.showNotification('🏃‍♂️ Ви знову згадали, як бігати! Прокляття повільності знято.', 'success');
                }
            }

            if (this.curses.ghostSpeedTimer > 0) {
                this.curses.ghostSpeedTimer -= dt;
                if (this.curses.ghostSpeedTimer <= 0) {
                    this.curses.ghostSpeedTimer = 0;
                    g.showNotification('👻 Дія Еліксиру Привида закінчилася.', 'info');
                }
            }

            // 3. Поява / зникнення Торговця-Привида
            const cond = this.getSpawnCondition();
            if (!this.merchant.active) {
                if (this.cooldown > 0) {
                    // У туман або затемнення перезарядка спавну прискорюється в 3 рази
                    const rate = (cond && (cond.reason === 'fog' || cond.reason === 'eclipse')) ? 3.5 : 1;
                    this.cooldown -= dt * rate;
                }
                if (this.cooldown <= 0 && cond) {
                    this.spawnMerchant(cond);
                }
            } else {
                this.merchant.bobPhase += dt * 2.4;
                if (!this.modalOpen) {
                    this.merchant.stayTimer -= dt;
                }
                // Поки діє туман або затемнення — не зникає раніше 45с
                if (this.merchant.stayTimer <= 0 && !cond && !this.modalOpen) {
                    this.merchant.active = false;
                    this.game.spawnParticles(this.merchant.x, this.merchant.y, '#A855F7', 20);
                    g.showNotification('🌫️ Торговець-Привид розчинився у повітрі...', 'info');
                }
            }

            // 4. Оновлення міні-HUD активних проклять
            this.updateCurseHUD();
        }

        // ── Розширення інвентарю ───────────────────────────────────
        expandInventoryBy(extra) {
            const inv = this.game.player?.inventory;
            if (!inv || extra <= 0) return;
            for (let i = 0; i < extra; i++) inv.slots.push(null);
            inv.maxSlots += extra;
            if (window.updateInventoryUI) window.updateInventoryUI();
        }

        // ── Активація Карти Примарного Скарбу ─────────────────────
        activateTreasureMap() {
            const w = this.game.world;
            const p = this.game.player;
            const ts = this.game.tileSize || 32;
            if (!w || !p) return false;

            let chosen = null;
            for (let attempt = 0; attempt < 80; attempt++) {
                const ang = Math.random() * Math.PI * 2;
                const dist = 260 + Math.random() * 640;
                const wx = p.x + Math.cos(ang) * dist;
                const wy = p.y + Math.sin(ang) * dist;
                const tx = Math.floor(wx / ts);
                const ty = Math.floor(wy / ts);
                if (tx < 3 || ty < 3 || tx >= w.width - 3 || ty >= w.height - 3) continue;
                const tile = w.getTile(tx, ty);
                if (tile >= 2 && tile <= 4 && w.isWalkable(wx, wy, 26, 26, this.game.buildingSystem, p.x, p.y)) {
                    chosen = { id: 'gt_' + Date.now() + '_' + attempt, x: (tx + 0.5) * ts, y: (ty + 0.5) * ts, opened: false };
                    break;
                }
            }
            if (!chosen) {
                chosen = { id: 'gt_' + Date.now(), x: p.x + 180, y: p.y, opened: false };
            }

            this.treasures.push(chosen);
            const dx = chosen.x - p.x;
            const dy = chosen.y - p.y;
            const dirH = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'схід' : 'захід') : (dy > 0 ? 'південь' : 'північ');
            this.game.showNotification(`🗺️ На карті (M) з’явився Примарний скарб! Напрямок: на ${dirH}.`, 'success');
            if (window.soundSystem) window.soundSystem.playPickup();
            return true;
        }

        // ── Взаємодія [E] ─────────────────────────────────────────
        handleInteraction() {
            const p = this.game.player;
            if (!p) return false;

            // 1. Взаємодія з Торговцем-Привидом
            if (this.merchant.active && Math.hypot(this.merchant.x - p.x, this.merchant.y - p.y) <= 88) {
                this.openMerchantModal();
                return true;
            }

            // 2. Викопування Примарного скарбу
            const idx = this.treasures.findIndex(t => !t.opened && Math.hypot(t.x - p.x, t.y - p.y) <= 64);
            if (idx >= 0) {
                const tr = this.treasures[idx];
                tr.opened = true;
                const inv = p.inventory;
                const rewards = [
                    { id: window.ITEM_DB?.meteoric_iron ? 'meteoric_iron' : 'metal_scrap', count: window.ITEM_DB?.meteoric_iron ? 2 : 6 },
                    { id: 'gold_coin', count: 5 },
                    { id: 'ammo', count: 16 },
                    { id: 'canned_food', count: 2 },
                    { id: window.ITEM_DB?.void_crystal ? 'void_crystal' : 'rare_material', count: 1 }
                ];
                for (const rw of rewards) {
                    if (!inv || inv.addItem(rw.id, rw.count) < rw.count) {
                        this.game.world?.addDroppedItem(rw.id, rw.count, tr.x, tr.y);
                    }
                }
                p.addXP(75);
                this.game.spawnParticles(tr.x, tr.y, '#FACC15', 30);
                this.game.spawnParticles(tr.x, tr.y, '#2DD4BF', 20);
                if (window.soundSystem) window.soundSystem.playPickup();
                if (window.updateInventoryUI) window.updateInventoryUI();
                this.game.showNotification('💎 Примарний скарб викопано! Отримано рідкісні ресурси та +75 XP.', 'success');
                return true;
            }

            return false;
        }

        // ── Список угод Торговця-Привида ──────────────────────────
        getDeals() {
            const p = this.game.player;
            const sanity = this.getSanity();
            const bloodCursed = this.curses.hpSacrificeTimer > 0;
            const cantAffordHp = !p || p.maxHealth <= 35;

            return [
                {
                    id: 'blood_scythe',
                    title: '⚔️ Коса Душ (Легендарна зброя)',
                    rewardDesc: '56 шкоди · краде +6 HP при кожному ударі',
                    costLabel: '🩸 Віддати 40% макс. HP на 1 день',
                    disabled: bloodCursed || cantAffordHp,
                    disabledReason: bloodCursed
                        ? `Кровава застава вже активна (${formatTimer(this.curses.hpSacrificeTimer)})`
                        : 'Занадто мало макс. здоров’я',
                    execute: () => {
                        const penalty = Math.max(10, Math.round(p.maxHealth * 0.4));
                        p.maxHealth = Math.max(20, p.maxHealth - penalty);
                        p.health = Math.min(p.health, p.maxHealth);
                        this.curses.hpSacrificeAmount = penalty;
                        this.curses.hpSacrificeTimer = ONE_GAME_DAY_SEC;
                        if (p.inventory.addItem('soul_scythe', 1) < 1) {
                            this.game.world?.addDroppedItem('soul_scythe', 1, p.x, p.y);
                        }
                        this.game.showNotification(`⚔️ Угоду укладено! -${penalty} макс. HP на 1 день. Отримано Косу Душ!`, 'warning');
                    }
                },
                {
                    id: 'blood_map',
                    title: '🗺️ Карта Примарного Скарбу',
                    rewardDesc: 'Показує на карті схованку з рідкісною рудою й золотом',
                    costLabel: '🩸 Віддати 40% макс. HP на 1 день',
                    disabled: bloodCursed || cantAffordHp,
                    disabledReason: bloodCursed
                        ? `Кровава застава вже активна (${formatTimer(this.curses.hpSacrificeTimer)})`
                        : 'Занадто мало макс. здоров’я',
                    execute: () => {
                        const penalty = Math.max(10, Math.round(p.maxHealth * 0.4));
                        p.maxHealth = Math.max(20, p.maxHealth - penalty);
                        p.health = Math.min(p.health, p.maxHealth);
                        this.curses.hpSacrificeAmount = penalty;
                        this.curses.hpSacrificeTimer = ONE_GAME_DAY_SEC;
                        if (p.inventory.addItem('ghost_treasure_map', 1) < 1) {
                            this.game.world?.addDroppedItem('ghost_treasure_map', 1, p.x, p.y);
                        }
                        this.game.showNotification(`🗺️ Угоду укладено! -${penalty} макс. HP на 1 день. Отримано Карту Скарбу!`, 'warning');
                    }
                },
                {
                    id: 'forget_sprint',
                    title: '🔮 Кристал Пустоти ×3',
                    rewardDesc: '3 кристали аномалії для потужних крафтів та ритуалів',
                    costLabel: '⛓️ Забути, як бігати (-45% швидкості на 3 хв)',
                    disabled: this.curses.noSprintTimer > 0,
                    disabledReason: `Вже діє (${formatTimer(this.curses.noSprintTimer)})`,
                    execute: () => {
                        this.curses.noSprintTimer = NO_SPRINT_SEC;
                        const crystalId = window.ITEM_DB?.void_crystal ? 'void_crystal' : 'rare_material';
                        const added = p.inventory.addItem(crystalId, 3);
                        if (added < 3) {
                            this.game.world?.addDroppedItem(crystalId, 3 - added, p.x, p.y);
                        }
                        this.game.showNotification('⛓️ Ви забули, як бігати на 3 хв! Отримано Кристал Пустоти ×3.', 'warning');
                    }
                },
                {
                    id: 'sanity_slots',
                    title: '🎒 Примарна кишеня (+5 слотів назавжди)',
                    rewardDesc: 'Перманентно збільшує місткість інвентарю на +5 слотів',
                    costLabel: '🧠 Поділитись психікою (-50% розуму)',
                    disabled: sanity < 50,
                    disabledReason: `Потрібно щонайменше 50 Психіки (зараз ${Math.round(sanity)})`,
                    execute: () => {
                        this.changeSanity(-50);
                        this.bonusSlots += 5;
                        this.expandInventoryBy(5);
                        this.game.showNotification('🎒 -50 Психіки! Інвентар розширено на +5 слотів назавжди.', 'success');
                    }
                },
                {
                    id: 'sanity_recipe',
                    title: '📜 Рідкісний рецепт: Еліксир Привида',
                    rewardDesc: 'Відкриває рецепт у крафті (+60 HP, +60 Психіки, +35% швидкості)',
                    costLabel: '🧠 Поділитись психікою (-50% розуму)',
                    disabled: this.unlockedElixirRecipe || sanity < 50,
                    disabledReason: this.unlockedElixirRecipe
                        ? 'Рецепт уже розблоковано'
                        : `Потрібно щонайменше 50 Психіки (зараз ${Math.round(sanity)})`,
                    execute: () => {
                        this.changeSanity(-50);
                        this.unlockedElixirRecipe = true;
                        if (this.game.craftingSystem && this.game.buildingSystem) {
                            this.game.craftingSystem.updateAvailability(this.game.buildingSystem.buildings);
                        }
                        if (window.updateCraftingUI) window.updateCraftingUI();
                        this.game.showNotification('📜 -50 Психіки! Рецепт «Еліксир Привида» відкрито в меню крафту!', 'success');
                    }
                }
            ];
        }

        // ── Модальне вікно Торговця-Привида ───────────────────────
        openMerchantModal() {
            let modal = document.getElementById('ghost-merchant-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'ghost-merchant-modal';
                modal.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.82);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;z-index:9999;';
                modal.innerHTML = `
                    <div style="background:linear-gradient(155deg,#0B1120,#1E1B4B);border:2px solid #2DD4BF;box-shadow:0 0 36px rgba(45,212,191,0.35);border-radius:16px;padding:22px;width:540px;max-width:94vw;max-height:88vh;overflow-y:auto;color:#E2E8F0;font-family:system-ui,sans-serif;position:relative;">
                        <button id="gm-close-btn" style="position:absolute;top:12px;right:14px;background:none;border:none;color:#94A3B8;font-size:24px;cursor:pointer;line-height:1;">&times;</button>
                        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                            <span style="font-size:28px;">💀</span>
                            <div>
                                <h2 style="margin:0;color:#5EEAD4;font-size:1.3rem;">Торговець-Привид</h2>
                                <div style="font-size:12px;color:#94A3B8;">«Золото мені не потрібне. Заплати частиною себе...»</div>
                            </div>
                        </div>
                        <div id="gm-status-bar" style="display:flex;gap:12px;flex-wrap:wrap;background:rgba(15,23,42,0.7);padding:8px 12px;border-radius:8px;margin:12px 0;font-size:12px;border:1px solid rgba(45,212,191,0.25);"></div>
                        <div id="gm-deals-list" style="display:flex;flex-direction:column;gap:10px;"></div>
                    </div>
                `;
                document.body.appendChild(modal);

                modal.querySelector('#gm-close-btn').onclick = () => this.closeMerchantModal();
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) this.closeMerchantModal();
                });
            }

            this.modalOpen = true;
            this.renderMerchantModalContent(modal);
            modal.style.display = 'flex';
        }

        closeMerchantModal() {
            const modal = document.getElementById('ghost-merchant-modal');
            if (modal) modal.style.display = 'none';
            this.modalOpen = false;
        }

        renderMerchantModalContent(modal) {
            const p = this.game.player;
            const statusBar = modal.querySelector('#gm-status-bar');
            const list = modal.querySelector('#gm-deals-list');
            if (!statusBar || !list || !p) return;

            const sanity = Math.round(this.getSanity());
            statusBar.innerHTML = `
                <span>❤️ Макс. HP: <b style="color:#FDA4AF;">${Math.round(p.maxHealth)}</b></span>
                <span>🧠 Психіка: <b style="color:#C084FC;">${sanity}/100</b></span>
                <span>🎒 Слотів: <b style="color:#5EEAD4;">${p.inventory?.maxSlots || 30}</b></span>
            `;

            list.innerHTML = '';
            const deals = this.getDeals();
            for (const deal of deals) {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.25);border-radius:10px;padding:11px 13px;';

                const info = document.createElement('div');
                info.style.flex = '1';
                info.innerHTML = `
                    <div style="font-weight:700;color:#F8FAFC;font-size:14px;">${deal.title}</div>
                    <div style="font-size:12px;color:#94A3B8;margin-top:2px;">${deal.rewardDesc}</div>
                    <div style="font-size:12px;color:#FDA4AF;margin-top:4px;font-weight:600;">Ціна: ${deal.costLabel}</div>
                `;

                const btn = document.createElement('button');
                btn.textContent = deal.disabled ? 'Недоступно' : 'Укласти угоду';
                btn.title = deal.disabled ? deal.disabledReason : '';
                btn.disabled = deal.disabled;
                btn.style.cssText = deal.disabled
                    ? 'padding:8px 12px;border-radius:8px;border:1px solid #475569;background:#1E293B;color:#64748B;cursor:not-allowed;font-size:12px;font-weight:600;white-space:nowrap;'
                    : 'padding:8px 13px;border-radius:8px;border:1px solid #2DD4BF;background:linear-gradient(135deg,#0D9488,#6D28D9);color:#fff;cursor:pointer;font-size:12px;font-weight:700;white-space:nowrap;';

                if (deal.disabled) {
                    const reasonEl = document.createElement('div');
                    reasonEl.style.cssText = 'font-size:11px;color:#F59E0B;margin-top:3px;';
                    reasonEl.textContent = deal.disabledReason;
                    info.appendChild(reasonEl);
                }

                btn.onclick = () => {
                    if (deal.disabled) return;
                    deal.execute();
                    playGhostChime();
                    this.game.spawnParticles(p.x, p.y, '#2DD4BF', 22);
                    if (window.updateInventoryUI) window.updateInventoryUI();
                    if (window.updateHUD) window.updateHUD();
                    this.renderMerchantModalContent(modal);
                };

                row.appendChild(info);
                row.appendChild(btn);
                list.appendChild(row);
            }
        }

        // ── Міні-HUD активних проклять на екрані ───────────────────
        updateCurseHUD() {
            const parts = [];
            if (this.curses.hpSacrificeTimer > 0) {
                parts.push(`🩸 -${this.curses.hpSacrificeAmount} Max HP: <b>${formatTimer(this.curses.hpSacrificeTimer)}</b>`);
            }
            if (this.curses.noSprintTimer > 0) {
                parts.push(`⛓️ Без бігу: <b>${formatTimer(this.curses.noSprintTimer)}</b>`);
            }
            if (this.curses.ghostSpeedTimer > 0) {
                parts.push(`👻 Примарна швидкість: <b>${formatTimer(this.curses.ghostSpeedTimer)}</b>`);
            }

            if (parts.length === 0) {
                if (this._hudEl) this._hudEl.style.display = 'none';
                return;
            }

            if (!this._hudEl) {
                const el = document.createElement('div');
                el.id = 'ghost-curses-hud';
                el.style.cssText = 'position:fixed;top:206px;left:14px;background:rgba(15,23,42,0.82);border:1px solid rgba(45,212,191,0.45);border-radius:8px;padding:6px 10px;color:#E2E8F0;font-size:12px;font-family:system-ui,sans-serif;z-index:35;pointer-events:none;display:flex;flex-direction:column;gap:3px;box-shadow:0 4px 14px rgba(0,0,0,0.4);';
                const gc = document.getElementById('game-container') || document.body;
                gc.appendChild(el);
                this._hudEl = el;
            }
            this._hudEl.style.display = 'flex';
            this._hudEl.innerHTML = parts.map(text => `<div>${text}</div>`).join('');
        }

        // ── Рендер Торговця-Привида та Скарбів у світі ────────────
        render(ctx, camera) {
            const now = performance.now() / 1000;

            // 1. Закопані Примарні скарби
            for (const tr of this.treasures) {
                if (tr.opened || !camera.isVisible(tr.x, tr.y, 60)) continue;
                const pos = camera.worldToScreen(tr.x, tr.y);
                const pulse = 0.6 + 0.4 * Math.sin(now * 4);
                ctx.save();
                ctx.translate(pos.x, pos.y);
                // Вертикальний примарний промінь
                const grad = ctx.createLinearGradient(0, -60, 0, 10);
                grad.addColorStop(0, 'rgba(45,212,191,0)');
                grad.addColorStop(1, `rgba(45,212,191,${0.45 * pulse})`);
                ctx.fillStyle = grad;
                ctx.fillRect(-6, -60, 12, 70);

                // Хрестик на землі
                ctx.strokeStyle = '#5EEAD4';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(-9, -9); ctx.lineTo(9, 9);
                ctx.moveTo(9, -9); ctx.lineTo(-9, 9);
                ctx.stroke();

                if (this.game.player && Math.hypot(tr.x - this.game.player.x, tr.y - this.game.player.y) <= 95) {
                    ctx.fillStyle = '#5EEAD4';
                    ctx.font = 'bold 12px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('💎 [E] Викопати скарб', 0, -22);
                }
                ctx.restore();
            }

            // 2. Сам Торговець-Привид
            const m = this.merchant;
            if (!m.active || !camera.isVisible(m.x, m.y, 90)) return;
            const pos = camera.worldToScreen(m.x, m.y);
            const bob = Math.sin(m.bobPhase) * 3;

            ctx.save();
            ctx.translate(pos.x, pos.y + bob);

            // Примарна аура
            const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
            aura.addColorStop(0, 'rgba(45, 212, 191, 0.45)');
            aura.addColorStop(0.6, 'rgba(139, 92, 246, 0.22)');
            aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 0, 44, 0, Math.PI * 2);
            ctx.fill();

            if (m.mode === 'boat') {
                // Човен-Привид
                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                ctx.strokeStyle = '#2DD4BF';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(-26, 6);
                ctx.quadraticCurveTo(0, 20, 26, 6);
                ctx.lineTo(18, -4);
                ctx.lineTo(-18, -4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            } else {
                // Портал тіней під час затемнення
                ctx.strokeStyle = '#A855F7';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(0, 12, 20, 8, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Силует у капюшоні
            ctx.globalAlpha = 0.88;
            ctx.fillStyle = '#1E1B4B';
            ctx.beginPath();
            ctx.moveTo(-11, 8);
            ctx.lineTo(-8, -14);
            ctx.quadraticCurveTo(0, -24, 8, -14);
            ctx.lineTo(11, 8);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#5EEAD4';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Світні очі
            ctx.fillStyle = '#5EEAD4';
            ctx.fillRect(-4, -12, 3, 3);
            ctx.fillRect(2, -12, 3, 3);

            // Ліхтарик на носі
            ctx.fillStyle = '#99F6E4';
            ctx.beginPath();
            ctx.arc(16, -2, 3.5, 0, Math.PI * 2);
            ctx.fill();

            // Підказка взаємодії
            ctx.globalAlpha = 1;
            const near = this.game.player && Math.hypot(m.x - this.game.player.x, m.y - this.game.player.y) <= 95;
            ctx.fillStyle = near ? '#5EEAD4' : '#CBD5E1';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(near ? '💀 [E] Угода з Привидом' : '💀 Торговець-Привид', 0, -28);

            ctx.restore();
        }

        // ── Маркери на мінікарті ───────────────────────────────────
        drawMap(ctx, canvas) {
            const world = this.game.world;
            if (!world) return;
            const scaleX = canvas.width / world.width;
            const scaleY = canvas.height / world.height;
            const ts = this.game.tileSize || 32;

            if (this.merchant.active) {
                const mx = (this.merchant.x / ts) * scaleX;
                const my = (this.merchant.y / ts) * scaleY;
                ctx.save();
                ctx.fillStyle = '#2DD4BF';
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(mx, my, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#5EEAD4';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText('💀', mx + 6, my + 3);
                ctx.restore();
            }

            for (const tr of this.treasures) {
                if (tr.opened) continue;
                const tx = (tr.x / ts) * scaleX;
                const ty = (tr.y / ts) * scaleY;
                ctx.save();
                ctx.strokeStyle = '#5EEAD4';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tx - 4, ty - 4); ctx.lineTo(tx + 4, ty + 4);
                ctx.moveTo(tx + 4, ty - 4); ctx.lineTo(tx - 4, ty + 4);
                ctx.stroke();
                ctx.restore();
            }
        }

        // ── Серіалізація ───────────────────────────────────────────
        serialize() {
            return {
                merchant: this.merchant,
                cooldown: this.cooldown,
                curses: this.curses,
                bonusSlots: this.bonusSlots,
                unlockedElixirRecipe: this.unlockedElixirRecipe,
                treasures: this.treasures
            };
        }

        deserialize(data) {
            if (!data) return;
            if (data.merchant) this.merchant = { ...this.merchant, ...data.merchant };
            if (Number.isFinite(data.cooldown)) this.cooldown = data.cooldown;
            if (data.curses) this.curses = { ...this.curses, ...data.curses };
            if (Number.isFinite(data.bonusSlots)) this.bonusSlots = data.bonusSlots;
            this.unlockedElixirRecipe = !!data.unlockedElixirRecipe;
            if (Array.isArray(data.treasures)) this.treasures = data.treasures;
        }
    }

    window.GhostMerchantSystem = GhostMerchantSystem;

    // ─── 4. ІНТЕГРАЦІЯ З GAME, PLAYER, INVENTORY, CRAFTING ──────
    if (window.Player) {
        const origPlayerUpdate = Player.prototype.update;
        Player.prototype.update = function (dt, input, world, buildingSystem) {
            const gm = window.game?.ghostMerchantSystem;
            const origSpeed = this.speed;
            if (gm && !this.inBoat) {
                let factor = 1;
                if (gm.curses.noSprintTimer > 0) factor *= 0.55;
                if (gm.curses.ghostSpeedTimer > 0) factor *= 1.35;
                this.speed = origSpeed * factor;
            }
            origPlayerUpdate.call(this, dt, input, world, buildingSystem);
            this.speed = origSpeed;
        };

        const origDeserialize = Player.deserialize;
        Player.deserialize = function (data) {
            const p = origDeserialize.call(this, data);
            if (data && Array.isArray(data.inventory) && data.inventory.length > 30 && window.Inventory) {
                p.inventory = window.Inventory.deserialize(data.inventory, data.inventory.length);
            }
            return p;
        };
    }

    if (window.Inventory) {
        const origInvUse = window.Inventory.prototype.useItem;
        window.Inventory.prototype.useItem = function (index, playerStats) {
            const slot = this.slots[index];
            const gm = window.game?.ghostMerchantSystem;
            if (slot && slot.id === 'ghost_treasure_map' && gm) {
                if (gm.activateTreasureMap()) {
                    this.removeItem('ghost_treasure_map', 1);
                    return true;
                }
                return false;
            }
            const used = origInvUse.call(this, index, playerStats);
            if (used && slot && slot.id === 'phantom_elixir' && gm) {
                gm.changeSanity(60);
                gm.curses.ghostSpeedTimer = GHOST_SPEED_SEC;
                window.game.showNotification('👻 Випито Еліксир Привида! +60 HP, +60 Психіки, +35% швидкості на 25с.', 'success');
            }
            return used;
        };
    }

    if (window.CraftingSystem) {
        const origAvail = window.CraftingSystem.prototype.updateAvailability;
        window.CraftingSystem.prototype.updateAvailability = function (buildings) {
            origAvail.call(this, buildings);
            const rec = window.RECIPE_DB?.phantom_elixir;
            if (!rec) return;
            const hasWorkbench = Array.isArray(buildings) && buildings.some(b => b.type === 'workbench');
            if (window.game?.ghostMerchantSystem?.unlockedElixirRecipe && hasWorkbench) {
                this.unlockedRecipes.add('phantom_elixir');
            } else {
                this.unlockedRecipes.delete('phantom_elixir');
            }
        };
    }

    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.ghostMerchantSystem = new GhostMerchantSystem(this);
        };

        const origCollectSaveData = Game.prototype.collectSaveData;
        Game.prototype.collectSaveData = function (data) {
            data = origCollectSaveData.call(this, data);
            if (this.ghostMerchantSystem) {
                data.ghostMerchantSystem = this.ghostMerchantSystem.serialize();
            }
            return data;
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            this.ghostMerchantSystem = new GhostMerchantSystem(this);
            const raw = window.SaveManager ? window.SaveManager.load() : null;
            if (raw && raw.ghostMerchantSystem) {
                this.ghostMerchantSystem.deserialize(raw.ghostMerchantSystem);
            }
            if (this.craftingSystem && this.buildingSystem) {
                this.craftingSystem.updateAvailability(this.buildingSystem.buildings);
            }
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            origUpdate.call(this, dt);
            if (this.ghostMerchantSystem) this.ghostMerchantSystem.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            origRender.call(this);
            if (this.ghostMerchantSystem && this.camera) {
                this.ghostMerchantSystem.render(this.ctx, this.camera);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.ghostMerchantSystem && this.ghostMerchantSystem.handleInteraction()) return;
            if (origInteract) return origInteract.call(this);
        };

        // Вампіризм Коси Душ (+6 HP при ударі ворога)
        const origAttack = Game.prototype.attack;
        if (origAttack) {
            Game.prototype.attack = function (...args) {
                const p = this.player;
                const prevLast = this.lastAttackAt;
                const res = origAttack.apply(this, args);
                if (p && p.equippedTool === 'soul_scythe' && this.lastAttackAt !== prevLast) {
                    const heal = 6;
                    p.health = Math.min(p.maxHealth, p.health + heal);
                    this.spawnParticles(p.x, p.y, '#2DD4BF', 8);
                    if (window.updateHUD) window.updateHUD();
                }
                return res;
            };
        }
    }

    if (window.MegaExpansionSystem) {
        const origAttackBoss = window.MegaExpansionSystem.prototype.attackBoss;
        if (origAttackBoss) {
            window.MegaExpansionSystem.prototype.attackBoss = function (boss, weaponId) {
                if (weaponId === 'soul_scythe' && boss) {
                    boss.health -= 56;
                    this.game.spawnParticles(boss.x, boss.y, '#2DD4BF', 10);
                    if (boss.health <= 0) {
                        boss.active = false;
                        this.onBossDefeated(boss);
                    }
                    return;
                }
                return origAttackBoss.call(this, boss, weaponId);
            };
        }
    }

    const origMapUI = window.updateMapUI;
    if (origMapUI) {
        window.updateMapUI = function () {
            origMapUI();
            const canvas = document.getElementById('map-canvas');
            const gm = window.game?.ghostMerchantSystem;
            if (canvas && gm) {
                gm.drawMap(canvas.getContext('2d'), canvas);
            }
        };
    }

    // ─── 5. ІКОНКИ НОВИХ ПРЕДМЕТІВ ───────────────────────────────
    if (window.drawItemIcon) {
        const origIcon = window.drawItemIcon;
        window.drawItemIcon = function (ctx, itemId, x, y, size) {
            const cx = x + size / 2;
            const cy = y + size / 2;
            const s = size;

            if (itemId === 'soul_scythe') {
                ctx.save();
                ctx.strokeStyle = '#CBD5E1';
                ctx.lineWidth = Math.max(2, s * 0.08);
                ctx.beginPath();
                ctx.moveTo(cx - s * 0.28, cy + s * 0.3);
                ctx.lineTo(cx + s * 0.18, cy - s * 0.25);
                ctx.stroke();

                ctx.strokeStyle = '#2DD4BF';
                ctx.fillStyle = '#5EEAD4';
                ctx.lineWidth = Math.max(2, s * 0.07);
                ctx.beginPath();
                ctx.moveTo(cx + s * 0.16, cy - s * 0.26);
                ctx.quadraticCurveTo(cx - s * 0.18, cy - s * 0.38, cx - s * 0.3, cy - s * 0.06);
                ctx.quadraticCurveTo(cx - s * 0.08, cy - s * 0.2, cx + s * 0.14, cy - s * 0.16);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.restore();
                return;
            }

            if (itemId === 'ghost_treasure_map') {
                ctx.save();
                ctx.fillStyle = '#1E293B';
                ctx.strokeStyle = '#2DD4BF';
                ctx.lineWidth = 2;
                ctx.fillRect(cx - s * 0.28, cy - s * 0.22, s * 0.56, s * 0.44);
                ctx.strokeRect(cx - s * 0.28, cy - s * 0.22, s * 0.56, s * 0.44);

                ctx.strokeStyle = '#94A3B8';
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(cx - s * 0.18, cy + s * 0.1);
                ctx.quadraticCurveTo(cx, cy - s * 0.08, cx + s * 0.12, cy - s * 0.02);
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.strokeStyle = '#F43F5E';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(cx + s * 0.06, cy - s * 0.1);
                ctx.lineTo(cx + s * 0.2, cy + s * 0.04);
                ctx.moveTo(cx + s * 0.2, cy - s * 0.1);
                ctx.lineTo(cx + s * 0.06, cy + s * 0.04);
                ctx.stroke();
                ctx.restore();
                return;
            }

            if (itemId === 'phantom_elixir') {
                ctx.save();
                ctx.fillStyle = '#7C3AED';
                ctx.strokeStyle = '#5EEAD4';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx, cy + s * 0.08, s * 0.22, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#CBD5E1';
                ctx.fillRect(cx - s * 0.07, cy - s * 0.24, s * 0.14, s * 0.14);
                ctx.restore();
                return;
            }

            origIcon.call(this, ctx, itemId, x, y, size);
        };
    }

    // Закриття модалки на Escape
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && window.game?.ghostMerchantSystem?.modalOpen) {
            window.game.ghostMerchantSystem.closeMerchantModal();
        }
    });

    console.log('[ghost-merchant.js] Торговець-Привид із нематеріальною валютою — завантажено ✅');
})();
