// ============================================================
// world-events.js
// ПОДІЇ СВІТУ, ПОГОДА ТА ТЕХНОЛОГІЇ:
//  1. Смерч / Торнадо — рухається по карті, підіймає та кидає предмети й ворогів
//  2. Сезони та Снігопад взимку — теплий одяг або вогнище від замерзання
//  3. Лісова пожежа — поширюється на дерева, гаситься водою або дощем
//  4. Сонячне затемнення — темрява вдень, зомбі вдень, тиша птахів
//  5. Паливний генератор — живить турелі, лампи та лабораторію
//  6. Телескоп — розширений огляд карти та виявлення кораблів
// ============================================================
(function () {
    'use strict';

    // ─── 1. ПРЕДМЕТИ, РЕЦЕПТИ ТА БУДІВЛІ ─────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'warm_coat': {
                id: 'warm_coat', name: 'Тепла куртка', icon: 'warm_coat',
                category: 'armor', maxStack: 1, warmth: true,
                description: 'Захищає від зимового морозу та снігопаду'
            },
            'fuel_generator_item': {
                id: 'fuel_generator_item', name: 'Паливний генератор', icon: 'fuel_generator',
                category: 'building', maxStack: 2, placeable: 'fuel_generator',
                description: 'Працює на паливі та живить турелі, прожектори й лабораторію в радіусі 260px'
            },
            'telescope_item': {
                id: 'telescope_item', name: 'Телескоп', icon: 'telescope',
                category: 'building', maxStack: 2, placeable: 'telescope',
                description: 'Встановіть на березі або вежі [E] — бачте далі та відстежуйте кораблі'
            },
            'lightning_rod_item': {
                id: 'lightning_rod_item', name: 'Громовідвід', icon: 'lightning_rod',
                category: 'building', maxStack: 3, placeable: 'lightning_rod',
                description: 'Притягує блискавки під час грози та заряджає генератори й батареї на 100%'
            },
            'coal': {
                id: 'coal', name: 'Деревне вугілля', icon: 'coal',
                category: 'resource', maxStack: 30,
                description: 'Вугілля, утворене після удару блискавки в дерево'
            },
            'glow_fish': {
                id: 'glow_fish', name: 'Світна риба', icon: 'glow_fish',
                category: 'food', maxStack: 10, effects: { hunger: 32, health: 15 },
                description: 'Рідкісна біолюмінесцентна риба. Відновлює сили, здоров\'я та психіку'
            }
        });
    }

    if (window.RECIPE_DB) {
        Object.assign(window.RECIPE_DB, {
            'warm_coat': {
                id: 'warm_coat', name: 'Тепла куртка',
                result: { id: 'warm_coat', count: 1 },
                materials: [{ id: 'fiber', count: 12 }, { id: 'rope', count: 3 }, { id: 'meat', count: 2 }],
                requires: 'workbench'
            },
            'fuel_generator_item': {
                id: 'fuel_generator_item', name: 'Паливний генератор',
                result: { id: 'fuel_generator_item', count: 1 },
                materials: [{ id: 'metal_scrap', count: 8 }, { id: 'electronics', count: 4 }, { id: 'fuel', count: 1 }],
                requires: 'workbench'
            },
            'telescope_item': {
                id: 'telescope_item', name: 'Телескоп',
                result: { id: 'telescope_item', count: 1 },
                materials: [{ id: 'metal_scrap', count: 4 }, { id: 'glass_shard', count: 3 }, { id: 'wood', count: 2 }],
                requires: 'workbench'
            },
            'lightning_rod_item': {
                id: 'lightning_rod_item', name: 'Громовідвід',
                result: { id: 'lightning_rod_item', count: 1 },
                materials: [{ id: 'metal_scrap', count: 6 }, { id: 'electronics', count: 2 }, { id: 'stone', count: 2 }],
                requires: 'workbench'
            }
        });
    }

    if (window.BUILDING_DB) {
        Object.assign(window.BUILDING_DB, {
            'fuel_generator': {
                id: 'fuel_generator', name: 'Паливний генератор', width: 44, height: 44,
                passable: false, maxHealth: 180, func: 'power',
                description: 'Живить турелі, лампи й лабораторію'
            },
            'telescope': {
                id: 'telescope', name: 'Телескоп', width: 32, height: 32,
                passable: false, maxHealth: 80, func: 'vision',
                description: 'Дозволяє дивитися далеко на море та острів'
            },
            'lightning_rod': {
                id: 'lightning_rod', name: 'Громовідвід', width: 32, height: 32,
                passable: false, maxHealth: 220, func: 'lightning',
                description: 'Притягує блискавки та заряджає генератор/акумулятори на 100%'
            }
        });
    }

    // ─── 2. СИСТЕМА ПОДІЙ СВІТУ ──────────────────────────────
    class WorldEventsSystem {
        constructor(game) {
            this.game = game;

            // Сезони (зміна кожні 4 дні)
            this.seasons = ['Весна', 'Літо', 'Осінь', 'Зима'];
            this.snowflakes = [];
            this.bodyTemp = 100; // 0..100 (нижче 30 -> замерзання)
            this.freezeDmgCd = 0;

            // Смерч / Торнадо
            this.tornado = null; // { x, y, vx, vy, timer, angle }
            this.tornadoCooldown = 210;

            // Лісові пожежі
            this.fires = []; // [{ x, y, treeRef, life, spreadCd }]
            this.fireCheckCd = 4;

            // Сонячне затемнення
            this.eclipseActive = false;
            this.eclipseTimer = 0;
            this.eclipseCooldown = 320;
            this.eclipseZombieCd = 0;

            // Телескоп
            this.telescopeActive = false;
            this.telescopeOffset = { x: 0, y: 0 };

            // Блискавки, Землетруси, Біолюмінесцентний приплив
            this.lightningTimer = 18;
            this.lightningFlash = 0;
            this.lightningBolt = null;
            this.earthquakeTimer = 260 + Math.random() * 140;
            this.tempCaves = []; // [{ x, y, timer, looted }]
            this.bioTideActive = false;
            this.bioTideCheckDay = -1;
            this.waterspoutEscapeCd = 0;
            this.autumnStormCd = 20;
            this.windLines = [];

            // Скрині після шторму
            this._wasStorm = false;
            this.stormChests = []; // [{ x, y, opened }]

            // Вулкан на головному острові
            this.volcano = null; // { x, y, harvestCd, eruptCd, eruptingTimer, burnCd }
            this._initVolcano();

            // Водоспад на головному острові
            this.waterfall = null; // { x, y, bottleCd }
            this._initWaterfall();
        }

        _initWaterfall() {
            const w = this.game.world;
            if (!w || !w.tiles) return;
            const ts = w.tileSize || 32;
            let best = null;
            for (const targetTile of [5, 4, 3]) {
                for (let ty = 42; ty <= 68 && !best; ty++) {
                    for (let tx = 38; tx <= 58 && !best; tx++) {
                        if (w.getTile(tx, ty) === targetTile) {
                            best = { x: tx * ts + ts / 2, y: ty * ts + ts / 2 };
                        }
                    }
                }
                if (best) break;
            }
            if (!best) best = { x: 48 * ts + 16, y: 54 * ts + 16 };
            this.waterfall = { x: best.x, y: best.y, bottleCd: 0 };
        }

        _initVolcano() {
            const w = this.game.world;
            if (!w || !w.tiles) return;
            const ts = w.tileSize || 32;
            let best = null;
            // Шукаємо найвищу точку (скеля 5, потім ліс 4) у північно-східній частині головного острова
            for (const targetTile of [5, 4]) {
                for (let ty = 38; ty <= 66 && !best; ty++) {
                    for (let tx = 64; tx <= 86 && !best; tx++) {
                        if (w.getTile(tx, ty) === targetTile) {
                            best = { x: tx * ts + ts / 2, y: ty * ts + ts / 2 };
                        }
                    }
                }
                if (best) break;
            }
            if (!best) best = { x: 72 * ts + 16, y: 50 * ts + 16 };
            this.volcano = {
                x: best.x,
                y: best.y,
                harvestCd: 0,
                eruptCd: 150,
                eruptingTimer: 0,
                burnCd: 0
            };
        }

        getCurrentSeason() {
            const day = this.game.timeSystem ? this.game.timeSystem.day : 1;
            const idx = Math.floor((day - 1) / 4) % 4;
            return this.seasons[idx];
        }

        isWinter() {
            return this.getCurrentSeason() === 'Зима';
        }

        update(dt) {
            const p = this.game.player;
            if (!p) return;

            this._updateSeasonAndWinter(dt, p);
            this._updateTornado(dt, p);
            this._updateLightning(dt, p);
            this._updateEarthquake(dt, p);
            this._updateBioluminescentTide(dt, p);
            this._updateForestFires(dt, p);
            this._updateSolarEclipse(dt, p);
            this._updateGenerators(dt);
            this._updateTelescope(dt, p);
            this._updateStormChests(dt, p);
            this._updateVolcanoLandmark(dt, p);
            this._updateWaterfall(dt, p);
        }

        // ── 9. Водоспад на острові ─────────────────────────────
        _updateWaterfall(dt, p) {
            if (!this.waterfall) {
                this._initWaterfall();
                if (!this.waterfall) return;
            }
            const wf = this.waterfall;
            if (wf.bottleCd > 0) wf.bottleCd = Math.max(0, wf.bottleCd - dt);
            if (Math.random() < dt * 7) {
                this.game.spawnParticles(
                    wf.x + (Math.random() - 0.5) * 24,
                    wf.y + 18,
                    Math.random() < 0.5 ? '#38BDF8' : '#E0F2FE',
                    1
                );
            }
        }

        // ── 7. Скриня з лутом після шторму ───────────────────────
        _updateStormChests(dt, p) {
            const isStorm = this.game.weatherSystem?.current === 'storm';
            if (this._wasStorm && !isStorm) {
                if (Math.random() < 0.60 && this.stormChests.length < 6) {
                    const w = this.game.world;
                    let sx = p.x + 140, sy = p.y + 80;
                    if (w) {
                        for (let attempt = 0; attempt < 50; attempt++) {
                            const ang = Math.random() * Math.PI * 2;
                            const dist = 160 + Math.random() * 340;
                            const cx = p.x + Math.cos(ang) * dist;
                            const cy = p.y + Math.sin(ang) * dist;
                            const tile = w.getTileAtWorld(cx, cy);
                            if (tile === 2 || tile === 3) {
                                sx = cx; sy = cy;
                                break;
                            }
                        }
                    }
                    this.stormChests.push({ x: sx, y: sy, opened: false });
                    this.game.showNotification('🌩️ Після шторму на берег викинуло сундук з лутом!', 'success');
                }
            }
            this._wasStorm = isStorm;
        }

        // ── 8. Вулкан на острові ───────────────────────────────
        _updateVolcanoLandmark(dt, p) {
            if (!this.volcano) {
                this._initVolcano();
                if (!this.volcano) return;
            }
            const v = this.volcano;
            if (v.harvestCd > 0) v.harvestCd = Math.max(0, v.harvestCd - dt);
            if (v.burnCd > 0) v.burnCd = Math.max(0, v.burnCd - dt);

            const dist = Math.hypot(p.x - v.x, p.y - v.y);
            if (dist < 170) {
                this.bodyTemp = Math.min(100, this.bodyTemp + 20 * dt);
            }
            if (dist < 34 && v.burnCd <= 0 && !this.game.megaSystem?.inPlayerBunker) {
                v.burnCd = 1.2;
                p.health = Math.max(0, p.health - 8);
                this.game.showNotification('🔥 Кратер вулкану! Лава обпікає!', 'danger');
                if (window.soundSystem) window.soundSystem.playHurt();
            }

            if (Math.random() < dt * 5) {
                this.game.spawnParticles(
                    v.x + (Math.random() - 0.5) * 26,
                    v.y - 12,
                    Math.random() < 0.5 ? '#F97316' : '#64748B',
                    1
                );
            }

            v.eruptCd -= dt;
            if (v.eruptCd <= 0) {
                v.eruptCd = 160 + Math.random() * 80;
                v.eruptingTimer = 6.0;
                this.game.showNotification('🌋 ВУЛКАН ПРОКИНУВСЯ! Навколо кратера розлітаються уламки сірки та обсидіану!', 'warning');
                if (this.game.world) {
                    for (let k = 0; k < 4; k++) {
                        const a = Math.random() * Math.PI * 2;
                        const r = 65 + Math.random() * 75;
                        const id = Math.random() < 0.5 ? 'sulfur' : 'obsidian_shard';
                        this.game.world.addDroppedItem(id, 1, v.x + Math.cos(a) * r, v.y + Math.sin(a) * r);
                    }
                }
            }
            if (v.eruptingTimer > 0) {
                v.eruptingTimer -= dt;
                if (Math.random() < dt * 16) {
                    this.game.spawnParticles(v.x + (Math.random() - 0.5) * 32, v.y - 18, '#EF4444', 2);
                }
            }
        }

        // ── 1. Повноцінні 4 Сезони (Весна, Літо, Осінь, Зима) ──────
        _updateSeasonAndWinter(dt, p) {
            const season = this.getCurrentSeason();
            const winter = season === 'Зима';
            const summer = season === 'Літо';
            const autumn = season === 'Осінь';
            const spring = season === 'Весна';
            const w = this.game.canvas?.width || window.innerWidth;
            const h = this.game.canvas?.height || window.innerHeight;

            // ВЕСНА: швидше відновлення рослинності
            if (spring && this.game.world?.resources) {
                for (const r of this.game.world.resources) {
                    if (r.depleted && r.depletedAt !== undefined) {
                        r.depletedAt -= dt * 1.2;
                    }
                }
            }

            // ЛІТО: сильна спека, вода витрачається швидше без тіні
            if (summer) {
                const bs = this.game.buildingSystem;
                const inShade = bs?.buildings?.some(b =>
                    ['wooden_house', 'shelter', 'thatched_roof'].includes(b.type) &&
                    Math.hypot(b.x - p.x, b.y - p.y) < 75
                ) || this.game.world?.resources?.some(r =>
                    (r.type === 'tree' || r.type === 'palm') && Math.hypot(r.x - p.x, r.y - p.y) < 55
                ) || this.game.megaSystem?.inPlayerBunker || p.inSubmarine || this.game.customShip?.playerInsideCabin;

                if (!inShade && !p.isSwimming) {
                    p.thirst = Math.max(0, p.thirst - dt * 0.22);
                    if (Math.random() < dt * 0.04 && p.thirst < 40) {
                        this.game.showNotification('☀️ Літня спека! Знайдіть тінь під деревом або дахом, щоб зберегти воду!', 'warning');
                    }
                }
            }

            // ОСІНЬ: часті дощі, шторми та сильний вітер
            if (autumn) {
                this.autumnStormCd -= dt;
                if (this.autumnStormCd <= 0) {
                    this.autumnStormCd = 35 + Math.random() * 25;
                    if (this.game.weatherSystem && Math.random() < 0.72) {
                        this.game.weatherSystem.current = Math.random() < 0.45 ? 'storm' : 'rain';
                    }
                }
                if (this.windLines.length < 25) {
                    this.windLines.push({ x: Math.random() * w, y: Math.random() * h, len: 28 + Math.random() * 40, speed: 240 + Math.random() * 120 });
                }
                for (const wl of this.windLines) {
                    wl.x += wl.speed * dt;
                    wl.y += wl.speed * 0.15 * dt;
                    if (wl.x > w + 50) { wl.x = -60; wl.y = Math.random() * h; }
                }
            } else {
                this.windLines.length = 0;
            }

            // ЗИМА: снігопад та мороз
            if (winter) {
                if (this.snowflakes.length < 90) {
                    this.snowflakes.push({
                        x: Math.random() * w,
                        y: -10,
                        r: 1.5 + Math.random() * 2.5,
                        vy: 35 + Math.random() * 45,
                        vx: -15 + Math.random() * 30
                    });
                }
                for (let i = this.snowflakes.length - 1; i >= 0; i--) {
                    const sf = this.snowflakes[i];
                    sf.x += sf.vx * dt;
                    sf.y += sf.vy * dt;
                    if (sf.y > h + 10) {
                        sf.y = -10;
                        sf.x = Math.random() * w;
                    }
                }

                // Перевірка тепла: теплий одяг, вогнище, вулкан-серце або дім/корабель/бункер
                const hasCoat = p.inventory?.hasItem('warm_coat', 1) || p.inventory?.hasItem('military_uniform', 1) || p.inventory?.hasItem('volcanic_heart', 1);
                const bs = this.game.buildingSystem;
                const nearHeat = bs?.buildings?.some(b =>
                    ['campfire', 'wooden_house', 'shelter', 'blast_furnace'].includes(b.type) &&
                    Math.hypot(b.x - p.x, b.y - p.y) < 150
                ) || this.game.megaSystem?.inPlayerBunker || this.game.customShip?.playerInsideCabin || p.inSubmarine;

                if (hasCoat || nearHeat || this.fires.some(f => Math.hypot(f.x - p.x, f.y - p.y) < 130)) {
                    this.bodyTemp = Math.min(100, this.bodyTemp + 8 * dt);
                } else {
                    this.bodyTemp = Math.max(0, this.bodyTemp - 2.8 * dt);
                    if (this.bodyTemp < 25) {
                        this.freezeDmgCd -= dt;
                        if (this.freezeDmgCd <= 0) {
                            this.freezeDmgCd = 2.5;
                            p.health = Math.max(0, p.health - 4);
                            this.game.showNotification('❄️ Зимовий мороз! Потрібна Тепла куртка, дім або вогнище!', 'danger');
                        }
                    }
                }
            } else {
                this.snowflakes.length = 0;
                this.bodyTemp = Math.min(100, this.bodyTemp + 12 * dt);
            }
        }

        // ── 2. Смерч / Торнадо та Водяний Смерч ──────────────────
        _updateTornado(dt, p) {
            if (this.waterspoutEscapeCd > 0) this.waterspoutEscapeCd -= dt;

            if (!this.tornado) {
                p.inWaterspout = false;
                this.tornadoCooldown -= dt;
                const isStorm = this.game.weatherSystem?.current === 'storm';
                if (this.tornadoCooldown <= 0 || (isStorm && Math.random() < dt * 0.02)) {
                    this.tornadoCooldown = 210 + Math.random() * 140;
                    const ang = Math.random() * Math.PI * 2;
                    const tx = p.x + Math.cos(ang) * 420;
                    const ty = p.y + Math.sin(ang) * 420;
                    const tile = this.game.world?.getTileAtWorld(tx, ty);
                    const isWater = tile === 0 || tile === 1;
                    this.tornado = {
                        x: tx, y: ty,
                        vx: (Math.random() - 0.5) * 90,
                        vy: (Math.random() - 0.5) * 90,
                        timer: 34,
                        angle: 0,
                        isWaterspout: isWater
                    };
                    this.game.showNotification(
                        isWater ? '🌊🌪️ УВАГА! На океані утворився ВОДЯНИЙ СМЕРЧ!' : '🌪️ УВАГА! Наближається ТОРНАДО! Тримайтеся подалі!',
                        'danger'
                    );
                }
                return;
            }

            const t = this.tornado;
            t.timer -= dt;
            t.angle += dt * 11;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.vx += (Math.random() - 0.5) * 35 * dt;
            t.vy += (Math.random() - 0.5) * 35 * dt;

            const curTile = this.game.world?.getTileAtWorld(t.x, t.y);
            t.isWaterspout = (curTile === 0 || curTile === 1);

            // Руйнує слабкі паркани та конструкції на шляху
            if (this.game.buildingSystem?.buildings) {
                const bs = this.game.buildingSystem;
                for (let i = bs.buildings.length - 1; i >= 0; i--) {
                    const b = bs.buildings[i];
                    if (['fence', 'stick_wall', 'spikes', 'spiked_moat'].includes(b.type) && Math.hypot(b.x - t.x, b.y - t.y) < 60) {
                        b.health = (b.health || 100) - 55 * dt;
                        if (b.health <= 0) {
                            bs.buildings.splice(i, 1);
                            this.game.spawnParticles(b.x, b.y, '#92400E', 12);
                            this.game.showNotification('🌪️ Смерч зруйнував слабку огорожу!', 'warning');
                        }
                    }
                }
            }

            // Піднімає та кидає предмети на землі
            if (this.game.world?.droppedItems) {
                for (const item of this.game.world.droppedItems) {
                    const d = Math.hypot(item.x - t.x, item.y - t.y);
                    if (d < 170 && d > 10) {
                        const a = Math.atan2(t.y - item.y, t.x - item.x) + 1.2;
                        item.x += Math.cos(a) * 150 * dt;
                        item.y += Math.sin(a) * 150 * dt;
                    } else if (d <= 16) {
                        const tossAng = Math.random() * Math.PI * 2;
                        item.x += Math.cos(tossAng) * 105;
                        item.y += Math.sin(tossAng) * 105;
                    }
                }
            }

            // Затягує човен
            if (this.game.boat && !p.inBoat) {
                const bd = Math.hypot(this.game.boat.x - t.x, this.game.boat.y - t.y);
                if (bd < 160 && bd > 18) {
                    const a = Math.atan2(t.y - this.game.boat.y, t.x - this.game.boat.x) + 0.85;
                    this.game.boat.x += Math.cos(a) * 75 * dt;
                    this.game.boat.y += Math.sin(a) * 75 * dt;
                }
            }

            // Піднімає та кидає ворогів
            const enemies = [
                ...(this.game.zombieManager?.zombies || []),
                ...(this.game.activeRaidPirates || [])
            ];
            for (const en of enemies) {
                const d = Math.hypot(en.x - t.x, en.y - t.y);
                if (d < 150) {
                    const a = Math.atan2(t.y - en.y, t.x - en.x) + 1.3;
                    en.x += Math.cos(a) * 160 * dt;
                    en.y += Math.sin(a) * 160 * dt;
                    en.health -= 12 * dt;
                }
            }

            // Затягування гравця (Водяний смерч тримає дуже міцно, невеликий шанс вирватися!)
            const pd = Math.hypot(p.x - t.x, p.y - t.y);
            const inClosedSafe = this.game.megaSystem?.isPlayerInSafeShelter();
            if (pd < 125 && !inClosedSafe && this.waterspoutEscapeCd <= 0) {
                const pullStrength = t.isWaterspout ? 135 : 90;
                const a = Math.atan2(t.y - p.y, t.x - p.x) + 0.75;
                if (p.inBoat && this.game.boat) {
                    this.game.boat.x += Math.cos(a) * pullStrength * dt;
                    this.game.boat.y += Math.sin(a) * pullStrength * dt;
                    p.x = this.game.boat.x;
                    p.y = this.game.boat.y;
                } else {
                    p.x += Math.cos(a) * pullStrength * dt;
                    p.y += Math.sin(a) * pullStrength * dt;
                }
                if (t.isWaterspout && pd < 75) {
                    p.inWaterspout = true;
                    // Невеликий шанс самостійного порятунку (~8.5% на секунду при спробі руху)
                    const mv = this.game.input ? this.game.input.getMovement() : { x: 0, y: 0 };
                    const struggling = mv.x !== 0 || mv.y !== 0;
                    if (struggling && Math.random() < dt * 0.085) {
                        this.waterspoutEscapeCd = 5.0;
                        p.inWaterspout = false;
                        const escAng = Math.atan2(p.y - t.y, p.x - t.x);
                        p.x += Math.cos(escAng) * 130;
                        p.y += Math.sin(escAng) * 130;
                        this.game.showNotification('💪 Вам вдалося вирватися з водяного смерчу! Пливіть до берега!', 'success');
                    } else if (Math.random() < dt * 0.45) {
                        p.health = Math.max(0, p.health - 3);
                        this.game.showNotification('🌊🌪️ Водяний смерч затягує вас! Важко вибратися — боріться за рух!', 'danger');
                    }
                } else {
                    p.inWaterspout = false;
                    if (pd < 38 && Math.random() < dt * 1.8) {
                        p.health = Math.max(0, p.health - 4);
                        this.game.showNotification('🌪️ Смерч закрутив вас!', 'danger');
                    }
                }
            } else {
                p.inWaterspout = false;
            }

            if (t.timer <= 0) {
                // Після проходження залишає уламки та рибу на березі
                this._spawnTornadoAftermath(t.x, t.y);
                this.tornado = null;
                p.inWaterspout = false;
                this.game.showNotification('🌤️ Смерч розсіявся, залишивши уламки та рибу на березі!', 'info');
            }
        }

        _spawnTornadoAftermath(tx, ty) {
            const w = this.game.world;
            if (!w) return;
            const lootPool = ['plank', 'metal_scrap', 'fish', 'rope', 'pearl'];
            for (let i = 0; i < 6; i++) {
                const lx = tx + (Math.random() - 0.5) * 240;
                const ly = ty + (Math.random() - 0.5) * 240;
                const tile = w.getTileAtWorld(lx, ly);
                if (tile === 2 || tile === 3 || tile === 1) {
                    const itemId = lootPool[Math.floor(Math.random() * lootPool.length)];
                    w.addDroppedItem(itemId, 1 + Math.floor(Math.random() * 2), lx, ly);
                }
            }
        }

        // ── 2.1. Блискавки та Громовідвід ─────────────────────────
        _updateLightning(dt, p) {
            if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.5);
            const isStorm = this.game.weatherSystem?.current === 'storm';
            if (!isStorm) return;

            this.lightningTimer -= dt;
            if (this.lightningTimer <= 0) {
                this.lightningTimer = 15 + Math.random() * 12;
                this.lightningFlash = 1.0;
                if (window.MegaAudio) window.MegaAudio.playExplosion();

                // Перевірка громовідводу на базі
                const rod = this.game.buildingSystem?.buildings?.find(b =>
                    b.type === 'lightning_rod' && Math.hypot(b.x - p.x, b.y - p.y) < 420
                );
                if (rod) {
                    this.lightningBolt = { x: rod.x, y: rod.y, timer: 0.35 };
                    this.game.spawnParticles(rod.x, rod.y, '#38BDF8', 25);
                    if (this.game.megaSystem) this.game.megaSystem.battery = 100;
                    if (this.game.buildingSystem?.buildings) {
                        for (const b of this.game.buildingSystem.buildings) {
                            if (b.type === 'fuel_generator') b.fuelLevel = 100;
                        }
                    }
                    p.energy = p.maxEnergy || 100;
                    this.game.showNotification('⚡ Блискавка влучила у Громовідвід! Генератори та акумулятори заряджено на 100%!', 'success');
                    return;
                }

                // Інакше б'є в дерево поруч -> підпалює та залишає вугілля
                const trees = this.game.world?.resources?.filter(r =>
                    (r.type === 'tree' || r.type === 'palm') && !r.depleted && Math.hypot(r.x - p.x, r.y - p.y) < 380
                );
                if (trees && trees.length > 0) {
                    const tr = trees[Math.floor(Math.random() * trees.length)];
                    this.lightningBolt = { x: tr.x, y: tr.y, timer: 0.35 };
                    this.igniteAt(tr.x, tr.y);
                    this.game.world.addDroppedItem('coal', 2, tr.x + 8, tr.y + 8);
                    this.game.showNotification('⚡ Блискавка вдарила в дерево! Утворилося вугілля!', 'warning');
                }
            }
            if (this.lightningBolt) {
                this.lightningBolt.timer -= dt;
                if (this.lightningBolt.timer <= 0) this.lightningBolt = null;
            }
        }

        // ── 2.2. Землетруси та Тимчасові печери ──────────────────
        _updateEarthquake(dt, p) {
            this.earthquakeTimer -= dt;
            if (this.earthquakeTimer <= 0) {
                this.earthquakeTimer = 260 + Math.random() * 140;
                if (this.game.megaSystem) this.game.megaSystem.screenShake = 1.2;
                if (window.MegaAudio) window.MegaAudio.playBossRoar();

                const w = this.game.world;
                if (w) {
                    for (let attempt = 0; attempt < 40; attempt++) {
                        const cx = p.x + (Math.random() - 0.5) * 420;
                        const cy = p.y + (Math.random() - 0.5) * 420;
                        const t = w.getTileAtWorld(cx, cy);
                        if (t === 3 || t === 4) {
                            this.tempCaves.push({ x: cx, y: cy, timer: 120, looted: false });
                            this.game.showNotification('🌋 ЗЕМЛЕТРУС! Відкрилася тимчасова печера з рідкісною рудою та скарбами! ([E])', 'warning');
                            break;
                        }
                    }
                }
            }

            for (let i = this.tempCaves.length - 1; i >= 0; i--) {
                this.tempCaves[i].timer -= dt;
                if (this.tempCaves[i].timer <= 0) {
                    this.tempCaves.splice(i, 1);
                }
            }
        }

        // ── 2.3. Біолюмінесцентний приплив ───────────────────────
        _updateBioluminescentTide(dt, p) {
            const isNight = this.game.timeSystem && this.game.timeSystem.isNight();
            const day = this.game.timeSystem ? this.game.timeSystem.day : 1;
            if (isNight && this.bioTideCheckDay !== day) {
                this.bioTideCheckDay = day;
                this.bioTideActive = Math.random() < 0.45;
                if (this.bioTideActive) {
                    this.game.showNotification('✨ Настав Біолюмінесцентний приплив! Вода світиться — на березі з\'явилася світна риба та перлини!', 'success');
                    const w = this.game.world;
                    if (w) {
                        for (let i = 0; i < 6; i++) {
                            const rx = p.x + (Math.random() - 0.5) * 460;
                            const ry = p.y + (Math.random() - 0.5) * 460;
                            const t = w.getTileAtWorld(rx, ry);
                            if (t === 1 || t === 2) {
                                w.addDroppedItem(Math.random() < 0.65 ? 'glow_fish' : 'pearl', 1, rx, ry);
                            }
                        }
                    }
                }
            } else if (!isNight) {
                this.bioTideActive = false;
            }
        }

        // ── 3. Лісова пожежа ───────────────────────────────────
        igniteAt(x, y) {
            if (this.fires.length >= 18) return;
            if (this.fires.some(f => Math.hypot(f.x - x, f.y - y) < 28)) return;
            this.fires.push({ x, y, life: 35, spreadCd: 6.0 });
            this.game.showNotification('🔥 У лісі спалахнула пожежа! Загасіть водою ([E])!', 'danger');
        }

        _updateForestFires(dt, p) {
            const weather = this.game.weatherSystem?.current;
            const isRaining = weather === 'rain' || weather === 'heavy_rain' || weather === 'storm';

            // Спонтанна пожежа під час грози
            this.fireCheckCd -= dt;
            if (this.fireCheckCd <= 0) {
                this.fireCheckCd = 8;
                if (weather === 'storm' && Math.random() < 0.25 && this.game.world?.resources) {
                    const trees = this.game.world.resources.filter(r => !r.depleted && ['tree', 'palm'].includes(r.type));
                    if (trees.length > 0) {
                        const t = trees[Math.floor(Math.random() * trees.length)];
                        if (Math.hypot(t.x - p.x, t.y - p.y) < 700) this.igniteAt(t.x, t.y);
                    }
                }
            }

            for (let i = this.fires.length - 1; i >= 0; i--) {
                const f = this.fires[i];
                f.life -= isRaining ? dt * 5.0 : dt;
                f.spreadCd -= dt;

                if (Math.random() < dt * 10) {
                    this.game.spawnParticles(f.x, f.y, '#F97316', 1);
                }

                // Шкода гравцю та ворогам поруч
                if (Math.hypot(p.x - f.x, p.y - f.y) < 32 && Math.random() < dt * 2) {
                    p.health = Math.max(0, p.health - 3);
                }

                // Поширення на сусідні дерева
                if (f.spreadCd <= 0 && !isRaining && this.fires.length < 18 && this.game.world?.resources) {
                    f.spreadCd = 7.5;
                    const nextTree = this.game.world.resources.find(r =>
                        !r.depleted && ['tree', 'palm', 'coconut_palm'].includes(r.type) &&
                        Math.hypot(r.x - f.x, r.y - f.y) < 95 &&
                        !this.fires.some(of => Math.hypot(of.x - r.x, of.y - r.y) < 25)
                    );
                    if (nextTree) {
                        this.fires.push({ x: nextTree.x, y: nextTree.y, life: 30, spreadCd: 8.0 });
                    }
                }

                if (f.life <= 0) {
                    this.fires.splice(i, 1);
                }
            }
        }

        extinguishNearestFire(p) {
            const idx = this.fires.findIndex(f => Math.hypot(f.x - p.x, f.y - p.y) < 65);
            if (idx < 0) return false;
            const inv = p.inventory;
            if (!inv || (!inv.hasItem('water', 1) && !inv.hasItem('water_container', 1))) {
                this.game.showNotification('Потрібна Вода або Ємність для води, щоб загасити пожежу!', 'warning');
                return true;
            }
            if (inv.hasItem('water', 1)) inv.removeItem('water', 1);
            this.fires.splice(idx, 1);
            this.game.spawnParticles(p.x, p.y, '#38BDF8', 18);
            this.game.showNotification('💧 Ви загасили лісову пожежу!', 'success');
            return true;
        }

        // ── 4. Сонячне затемнення ──────────────────────────────
        _updateSolarEclipse(dt, p) {
            const isNight = this.game.timeSystem ? this.game.timeSystem.isNight() : false;
            if (!this.eclipseActive) {
                this.eclipseCooldown -= dt;
                if (this.eclipseCooldown <= 0 && !isNight) {
                    this.eclipseCooldown = 360 + Math.random() * 180;
                    this.eclipseActive = true;
                    this.eclipseTimer = 55;
                    this.game.showNotification('🌑 СОНЯЧНЕ ЗАТЕМНЕННЯ! Птахи замовкли, а зомбі виходять удень!', 'danger');
                }
                return;
            }

            this.eclipseTimer -= dt;
            this.eclipseZombieCd -= dt;
            if (this.eclipseZombieCd <= 0 && this.game.zombieManager) {
                this.eclipseZombieCd = 9.0;
                const ang = Math.random() * Math.PI * 2;
                this.game.zombieManager.zombies.push({
                    id: 'ecl_z_' + Date.now(),
                    x: p.x + Math.cos(ang) * 280,
                    y: p.y + Math.sin(ang) * 280,
                    health: 40, maxHealth: 40, attackCooldown: 0
                });
            }

            if (this.eclipseTimer <= 0 || isNight) {
                this.eclipseActive = false;
                this.game.showNotification('☀️ Сонячне затемнення минуло.', 'info');
            }
        }

        // ── 5. Паливний генератор ──────────────────────────────
        _updateGenerators(dt) {
            const bs = this.game.buildingSystem;
            if (!bs) return;
            const gens = bs.buildings.filter(b => b.type === 'fuel_generator');
            for (const g of gens) {
                if (g.fuelLevel === undefined) g.fuelLevel = 50;
                if (g.fuelLevel > 0) {
                    g.active = true;
                    g.fuelLevel = Math.max(0, g.fuelLevel - dt * 0.45);
                    // Живимо сусідні прожектори, турелі, лампи
                    for (const ob of bs.buildings) {
                        if (['spotlight', 'auto_turret', 'electric_lamp', 'laboratory'].includes(ob.type)) {
                            if (Math.hypot(ob.x - g.x, ob.y - g.y) <= 260) {
                                ob.powered = true;
                                ob.active = true;
                            }
                        }
                    }
                } else {
                    g.active = false;
                }
            }
        }

        // ── 6. Телескоп ────────────────────────────────────────
        _updateTelescope(dt, p) {
            if (!this.telescopeActive) return;
            // Якщо гравець відійшов — вимикаємо
            const bs = this.game.buildingSystem;
            const nearTel = bs?.buildings?.find(b => b.type === 'telescope' && Math.hypot(b.x - p.x, b.y - p.y) < 75);
            if (!nearTel) {
                this.telescopeActive = false;
                return;
            }
            // Зсуваємо камеру в бік курсора для далекого огляду
            const inp = this.game.input;
            if (inp) {
                const dx = (inp.mouseX - window.innerWidth / 2) * 1.4;
                const dy = (inp.mouseY - window.innerHeight / 2) * 1.4;
                this.game.camera.x = p.x + dx;
                this.game.camera.y = p.y + dy;
            }
        }

        handleInteraction(p) {
            if (this.extinguishNearestFire(p)) return true;

            // Скриня після шторму [E]
            const chestIdx = this.stormChests.findIndex(c => !c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 60);
            if (chestIdx >= 0) {
                const chest = this.stormChests[chestIdx];
                chest.opened = true;
                const inv = p.inventory;
                const lootPool = [
                    { id: 'gold_coin', count: 2 + Math.floor(Math.random() * 4) },
                    { id: 'pearl', count: 1 + Math.floor(Math.random() * 3) },
                    { id: 'canned_food', count: 1 + Math.floor(Math.random() * 2) },
                    { id: 'ammo', count: 6 + Math.floor(Math.random() * 7) },
                    { id: 'metal_scrap', count: 2 + Math.floor(Math.random() * 3) },
                    { id: 'fuel', count: 1 }
                ];
                if (Math.random() < 0.35) lootPool.push({ id: 'rare_material', count: 1 });
                for (const item of lootPool) {
                    if (inv) {
                        const added = inv.addItem(item.id, item.count);
                        if (added < item.count && this.game.world) {
                            this.game.world.addDroppedItem(item.id, item.count - added, chest.x, chest.y);
                        }
                    }
                }
                this.game.spawnParticles(chest.x, chest.y, '#FACC15', 24);
                this.game.showNotification('🎁 Ви відкрили штормовий сундук! Отримано цінний лут!', 'success');
                return true;
            }

            // Вулкан [E] — видобуток сірки та обсидіану біля кратера
            if (this.volcano && Math.hypot(this.volcano.x - p.x, this.volcano.y - p.y) < 95) {
                if (this.volcano.harvestCd > 0) {
                    this.game.showNotification(`🌋 Порода ще гаряча! Зачекайте ${Math.ceil(this.volcano.harvestCd)}с.`, 'warning');
                    return true;
                }
                this.volcano.harvestCd = 45;
                p.inventory?.addItem('sulfur', 2 + Math.floor(Math.random() * 2));
                p.inventory?.addItem('obsidian_shard', 1 + Math.floor(Math.random() * 2));
                p.inventory?.addItem('stone', 2);
                if (window.soundSystem) window.soundSystem.playMine();
                this.game.spawnParticles(this.volcano.x, this.volcano.y, '#FB923C', 20);
                this.game.showNotification('🌋 Ви добули сірку, обсидіан і каміння біля кратера вулкану!', 'success');
                return true;
            }

            // Водоспад [E] — напитися та набрати чистої води
            if (this.waterfall && Math.hypot(this.waterfall.x - p.x, this.waterfall.y - p.y) < 80) {
                p.thirst = Math.min(p.maxThirst, p.thirst + 35);
                p.energy = Math.min(p.maxEnergy, p.energy + 10);
                if (this.waterfall.bottleCd <= 0) {
                    this.waterfall.bottleCd = 10;
                    p.inventory?.addItem('water', 1);
                    this.game.showNotification('💧 Ви напилися з водоспаду й набрали чистої води!', 'success');
                } else {
                    this.game.showNotification('💧 Ви освіжилися біля водоспаду! (+35 спраги)', 'info');
                }
                this.game.spawnParticles(this.waterfall.x, this.waterfall.y + 16, '#38BDF8', 16);
                return true;
            }

            // Тимчасова печера від землетрусу
            for (const cave of this.tempCaves) {
                if (!cave.looted && Math.hypot(cave.x - p.x, cave.y - p.y) < 55) {
                    cave.looted = true;
                    p.inventory.addItem('gold_coin', 3 + Math.floor(Math.random() * 4));
                    p.inventory.addItem('metal_scrap', 5);
                    p.inventory.addItem('sulfur', 3);
                    p.inventory.addItem('rare_material', 1);
                    if (window.soundSystem) window.soundSystem.playMine();
                    this.game.showNotification('⛏️ Ви дослідили печеру! Знайдено золото, руду та рідкісні скарби!', 'success');
                    return true;
                }
            }

            const bs = this.game.buildingSystem;
            if (!bs) return false;

            // Генератор [E] — дозаправка паливом
            const gen = bs.buildings.find(b => b.type === 'fuel_generator' && Math.hypot(b.x - p.x, b.y - p.y) < 60);
            if (gen) {
                if (p.inventory?.hasItem('fuel', 1)) {
                    p.inventory.removeItem('fuel', 1);
                    gen.fuelLevel = Math.min(100, (gen.fuelLevel || 0) + 50);
                    this.game.showNotification(`⚡ Генератор заправлено (${Math.round(gen.fuelLevel)}%)! Живить турелі та лампи.`, 'success');
                } else {
                    this.game.showNotification(`⚡ Заряд генератора: ${Math.round(gen.fuelLevel || 0)}%. Потрібно Паливо.`, 'info');
                }
                return true;
            }

            // Телескоп [E] — перегляд карти / кораблів
            const tel = bs.buildings.find(b => b.type === 'telescope' && Math.hypot(b.x - p.x, b.y - p.y) < 65);
            if (tel) {
                this.telescopeActive = !this.telescopeActive;
                if (this.telescopeActive) {
                    const shipInfo = this.game.phantomPirateSystem?.ship
                        ? '👻 Фантомний корабель на горизонті!'
                        : (this.game.pirateManager?.pirates?.length ? `🏴‍☠️ Помічено піратських кораблів: ${this.game.pirateManager.pirates.length}` : '🌊 Горизонт чистий');
                    this.game.showNotification(`🔭 Телескоп активовано! Рухайте мишею для огляду. ${shipInfo}`, 'info');
                } else {
                    this.game.showNotification('🔭 Телескоп вимкнено.', 'info');
                }
                return true;
            }

            return false;
        }

        render(ctx, camera) {
            const w = this.game.canvas?.width || window.innerWidth;
            const h = this.game.canvas?.height || window.innerHeight;
            const bs = this.game.buildingSystem;

            // 0) Вулкан
            if (this.volcano && camera.isVisible(this.volcano.x, this.volcano.y, 120)) {
                const pos = camera.worldToScreen(this.volcano.x, this.volcano.y);
                const t = window.GameTextures?.time || 0;
                const pulse = 1 + Math.sin(t * 3.8) * 0.12;
                ctx.save();
                const volcanoSprite = (this.volcano.eruptingTimer > 0 && window.GameTextures?.drawAnimation(ctx, 'volcano-eruption', pos.x - 88, pos.y - 125, 176, 170, t * 5)) || window.GameTextures?.drawSprite(ctx, 'volcano', pos.x - 88, pos.y - 105, 176, 150);
                if (!volcanoSprite) {
                // Основа гори вулкану
                ctx.fillStyle = '#292524';
                ctx.beginPath();
                ctx.moveTo(pos.x - 62, pos.y + 34);
                ctx.lineTo(pos.x - 24, pos.y - 28);
                ctx.lineTo(pos.x + 24, pos.y - 28);
                ctx.lineTo(pos.x + 62, pos.y + 34);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#57534E';
                ctx.lineWidth = 2;
                ctx.stroke();

                // Потоки лави по схилах
                ctx.strokeStyle = '#EA580C';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(pos.x - 6, pos.y - 20);
                ctx.quadraticCurveTo(pos.x - 16, pos.y + 4, pos.x - 22, pos.y + 26);
                ctx.moveTo(pos.x + 8, pos.y - 18);
                ctx.quadraticCurveTo(pos.x + 18, pos.y + 6, pos.x + 20, pos.y + 28);
                ctx.stroke();

                // Кратер з киплячою лавою
                ctx.fillStyle = '#451A03';
                ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 26, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#F97316';
                ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 26, 17 * pulse, 7 * pulse, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#FDE047';
                ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 26, 9 * pulse, 3.5 * pulse, 0, 0, Math.PI * 2); ctx.fill();

                }
                if (volcanoSprite) {
                    // Glowing embers and smoke are tied to the simulation clock.
                    for (let i = 0; i < 5; i++) {
                        const rise = (t * (this.volcano.eruptingTimer > 0 ? 0.75 : 0.3) + i / 5) % 1;
                        ctx.globalAlpha = (1 - rise) * 0.7;
                        ctx.fillStyle = i % 2 ? '#ffb34d' : '#aab4b8';
                        ctx.beginPath(); ctx.arc(pos.x + Math.sin(t * 2 + i * 3) * (5 + rise * 8), pos.y - 81 - rise * 32, 2 + rise * 3, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.globalAlpha = 1;
                }
                ctx.fillStyle = '#FED7AA';
                ctx.font = 'bold 12px sans-serif';
                ctx.textAlign = 'center';
                const nearVolc = this.game.player && Math.hypot(this.game.player.x - this.volcano.x, this.game.player.y - this.volcano.y) < 95;
                ctx.fillText(nearVolc ? '🌋 [E] Добути сірку й обсидіан' : '🌋 Вулкан', pos.x, pos.y - (volcanoSprite ? 110 : 44));
                ctx.restore();
            }

            // 0.5) Скрині після шторму
            for (const c of this.stormChests) {
                if (c.opened || !camera.isVisible(c.x, c.y, 50)) continue;
                const pos = camera.worldToScreen(c.x, c.y);
                ctx.save();
                ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                ctx.beginPath(); ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#92400E';
                ctx.fillRect(pos.x - 14, pos.y - 10, 28, 20);
                ctx.fillStyle = '#FACC15';
                ctx.fillRect(pos.x - 14, pos.y - 2, 28, 4);
                ctx.fillRect(pos.x - 3, pos.y - 5, 6, 8);
                const near = this.game.player && Math.hypot(this.game.player.x - c.x, this.game.player.y - c.y) < 60;
                if (near) {
                    ctx.fillStyle = '#FEF08A';
                    ctx.font = 'bold 11px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('🎁 [E] Штормовий сундук', pos.x, pos.y - 18);
                }
                ctx.restore();
            }

            // 0.7) Водоспад
            if (this.waterfall && camera.isVisible(this.waterfall.x, this.waterfall.y, 110)) {
                const pos = camera.worldToScreen(this.waterfall.x, this.waterfall.y);
                const t = window.GameTextures?.time || 0;
                const flow = (t * 35) % 38;
                ctx.save();
                const waterfallSprite = window.GameTextures?.drawSprite(ctx, 'waterfall', pos.x - 75, pos.y - 100, 150, 145);
                if (!waterfallSprite) {
                // Скеля зверху
                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.ellipse(pos.x, pos.y - 26, 32, 14, 0, 0, Math.PI * 2);
                ctx.fill();
                // Озерце знизу
                ctx.fillStyle = '#0284C7';
                ctx.beginPath();
                ctx.ellipse(pos.x, pos.y + 24, 38, 15, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#BAE6FD';
                ctx.lineWidth = 2;
                ctx.stroke();
                // Потік води
                ctx.fillStyle = '#38BDF8';
                ctx.fillRect(pos.x - 14, pos.y - 24, 28, 46);
                ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
                for (let s = -1; s <= 1; s++) {
                    const y1 = pos.y - 22 + ((flow + (s + 1) * 8) % 38);
                    ctx.fillRect(pos.x + s * 8 - 2, y1, 4, 10);
                }
                // Піна біля підніжжя
                ctx.fillStyle = '#F0F9FF';
                ctx.beginPath();
                ctx.ellipse(pos.x, pos.y + 20, 20 + Math.sin(t * 6.25) * 3, 6, 0, 0, Math.PI * 2);
                ctx.fill();
                } else {
                    // Falling highlights and ripples animate over the sprite.
                    ctx.strokeStyle = 'rgba(225, 250, 255, 0.75)';
                    ctx.lineWidth = 2;
                    for (let i = 0; i < 4; i++) {
                        const fall = (t * 30 + i * 12) % 48;
                        ctx.beginPath(); ctx.moveTo(pos.x - 9 + i * 6, pos.y - 59 + fall);
                        ctx.lineTo(pos.x - 10 + i * 6, pos.y - 52 + fall); ctx.stroke();
                    }
                    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
                    ctx.beginPath(); ctx.ellipse(pos.x, pos.y + 16, 15 + Math.sin(t * 3) * 3, 4, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.globalAlpha = 1;
                }
                const nearWf = this.game.player && Math.hypot(this.game.player.x - this.waterfall.x, this.game.player.y - this.waterfall.y) < 80;
                ctx.fillStyle = '#BAE6FD';
                ctx.font = 'bold 12px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(nearWf ? '💧 [E] Напитися / Набрати води' : '💧 Водоспад', pos.x, pos.y - (waterfallSprite ? 105 : 46));
                ctx.restore();
            }

            // 1) Будівлі: Генератор і Телескоп
            if (bs) {
                for (const b of bs.buildings) {
                    if (!camera.isVisible(b.x, b.y, 50)) continue;
                    const pos = camera.worldToScreen(b.x, b.y);
                    if (b.type === 'fuel_generator') {
                        ctx.save();
                        ctx.fillStyle = '#334155';
                        ctx.fillRect(pos.x - 18, pos.y - 16, 36, 32);
                        ctx.fillStyle = b.active ? '#22C55E' : '#EF4444';
                        ctx.beginPath(); ctx.arc(pos.x + 10, pos.y - 8, 4, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#FACC15'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
                        ctx.fillText('⚡', pos.x - 3, pos.y + 5);
                        ctx.restore();
                    } else if (b.type === 'telescope') {
                        ctx.save();
                        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(pos.x - 10, pos.y + 14); ctx.lineTo(pos.x, pos.y - 4);
                        ctx.lineTo(pos.x + 10, pos.y + 14); ctx.stroke();
                        ctx.fillStyle = '#94A3B8';
                        ctx.save(); ctx.translate(pos.x, pos.y - 6); ctx.rotate(-0.35);
                        ctx.fillRect(-14, -4, 28, 8);
                        ctx.fillStyle = '#38BDF8'; ctx.fillRect(11, -3, 4, 6);
                        ctx.restore(); ctx.restore();
                    }
                }
            }

            // 2) Лісові пожежі
            for (const f of this.fires) {
                if (!camera.isVisible(f.x, f.y, 50)) continue;
                const pos = camera.worldToScreen(f.x, f.y);
                const pulse = 1 + Math.sin(performance.now() / 120 + f.x) * 0.2;
                ctx.save();
                ctx.fillStyle = 'rgba(249,115,22,0.8)';
                ctx.beginPath(); ctx.arc(pos.x, pos.y - 6, 16 * pulse, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = 'rgba(250,204,21,0.9)';
                ctx.beginPath(); ctx.arc(pos.x, pos.y - 8, 8 * pulse, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            // 3) Смерч / Торнадо / Водяний смерч
            if (this.tornado && camera.isVisible(this.tornado.x, this.tornado.y, 160)) {
                const pos = camera.worldToScreen(this.tornado.x, this.tornado.y);
                ctx.save();
                ctx.translate(pos.x, pos.y);
                for (let ring = 0; ring < 5; ring++) {
                    const r = 16 + ring * 14;
                    const yOff = -ring * 16;
                    ctx.strokeStyle = this.tornado.isWaterspout
                        ? `rgba(56,189,248,${0.72 - ring * 0.08})`
                        : `rgba(148,163,184,${0.65 - ring * 0.08})`;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.ellipse(Math.sin(this.tornado.angle + ring) * 6, yOff, r, r * 0.4, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // 3.1) Тимчасові печери від землетрусу
            for (const cave of this.tempCaves) {
                if (!camera.isVisible(cave.x, cave.y, 60)) continue;
                const pos = camera.worldToScreen(cave.x, cave.y);
                ctx.save();
                ctx.fillStyle = '#1E293B';
                ctx.beginPath(); ctx.ellipse(pos.x, pos.y, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = cave.looted ? '#475569' : '#FBBF24'; ctx.lineWidth = 2.5; ctx.stroke();
                if (!cave.looted) {
                    ctx.fillStyle = '#FDE047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('⛏️ Печера [E]', pos.x, pos.y - 20);
                }
                ctx.restore();
            }

            // 3.2) Біолюмінесцентний приплив (нічне сяйво води)
            if (this.bioTideActive) {
                ctx.save();
                ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
                ctx.fillRect(0, 0, w, h);
                const t = performance.now() / 1000;
                for (let i = 0; i < 18; i++) {
                    const gx = (Math.sin(t * 0.6 + i * 2.1) * 0.5 + 0.5) * w;
                    const gy = (Math.cos(t * 0.5 + i * 1.7) * 0.5 + 0.5) * h;
                    ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
                    ctx.beginPath(); ctx.arc(gx, gy, 3 + Math.sin(t * 3 + i) * 1.5, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
            }

            // 3.3) Осінній вітер / Літня спека / Блискавка
            if (this.windLines.length > 0) {
                ctx.save();
                ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
                ctx.lineWidth = 1.5;
                for (const wl of this.windLines) {
                    ctx.beginPath(); ctx.moveTo(wl.x, wl.y); ctx.lineTo(wl.x + wl.len, wl.y + 4); ctx.stroke();
                }
                ctx.restore();
            }
            if (this.lightningBolt) {
                const pos = camera.worldToScreen(this.lightningBolt.x, this.lightningBolt.y);
                ctx.save();
                ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(pos.x + 25, 0); ctx.lineTo(pos.x - 10, pos.y * 0.5); ctx.lineTo(pos.x, pos.y); ctx.stroke();
                ctx.restore();
            }
            if (this.lightningFlash > 0) {
                ctx.save();
                ctx.fillStyle = `rgba(224, 242, 254, ${this.lightningFlash * 0.45})`;
                ctx.fillRect(0, 0, w, h);
                ctx.restore();
            }

            // 4) Зимовий снігопад + плашка сезону
            if (this.isWinter()) {
                ctx.save();
                ctx.fillStyle = 'rgba(224,242,254,0.14)';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#FFFFFF';
                for (const sf of this.snowflakes) {
                    ctx.beginPath(); ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
            }

            // 5) Сонячне затемнення (денна темрява)
            if (this.eclipseActive) {
                ctx.save();
                ctx.fillStyle = 'rgba(15, 10, 30, 0.72)';
                ctx.fillRect(0, 0, w, h);
                // Корона сонця зверху
                ctx.fillStyle = '#000';
                ctx.beginPath(); ctx.arc(w - 110, 110, 22, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#F97316'; ctx.lineWidth = 3; ctx.stroke();
                ctx.restore();
            }

            // 6) Рамка телескопа
            if (this.telescopeActive) {
                ctx.save();
                ctx.strokeStyle = '#0F172A';
                ctx.lineWidth = 50;
                ctx.beginPath();
                ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.45, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = 'rgba(15,23,42,0.8)';
                ctx.fillRect(w / 2 - 140, 62, 280, 26);
                ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🔭 РЕЖИМ ТЕЛЕСКОПА ([E] — вийти)', w / 2, 79);
                ctx.restore();
            }

            // 7) Індикатор Сезону / Температури
            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
            ctx.fillRect(14, 170, 180, 26);
            const season = this.getCurrentSeason();
            const icon = season === 'Зима' ? '❄️' : season === 'Весна' ? '🌸' : season === 'Літо' ? '☀️' : '🍂';
            ctx.fillStyle = this.bodyTemp < 35 ? '#38BDF8' : '#E2E8F0';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText(`${icon} ${season} | Тепло: ${Math.round(this.bodyTemp)}%`, 22, 187);
            ctx.restore();
        }
    }

    // ─── 3. ІНТЕГРАЦІЯ З GAME ────────────────────────────────
    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.worldEventsSystem = new WorldEventsSystem(this);
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            if (!this.worldEventsSystem) this.worldEventsSystem = new WorldEventsSystem(this);
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            origUpdate.call(this, dt);
            if (this.worldEventsSystem) this.worldEventsSystem.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            origRender.call(this);
            if (this.worldEventsSystem && this.camera) {
                this.worldEventsSystem.render(this.ctx, this.camera);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.worldEventsSystem && this.worldEventsSystem.handleInteraction(this.player)) return;
            if (origInteract) origInteract.call(this);
        };
    }

    if (window.drawItemIcon) {
        const origIcon = window.drawItemIcon;
        window.drawItemIcon = function (ctx, itemId, x, y, size) {
            const cx = x + size / 2, cy = y + size / 2, s = size;
            if (itemId === 'warm_coat') {
                ctx.save();
                ctx.fillStyle = '#B45309';
                ctx.fillRect(cx - s * 0.25, cy - s * 0.22, s * 0.5, s * 0.48);
                ctx.fillStyle = '#FEF3C7';
                ctx.fillRect(cx - s * 0.16, cy - s * 0.26, s * 0.32, s * 0.12);
                ctx.restore();
                return;
            }
            if (itemId === 'fuel_generator_item') {
                ctx.save();
                ctx.fillStyle = '#334155'; ctx.fillRect(cx - s * 0.26, cy - s * 0.2, s * 0.52, s * 0.4);
                ctx.fillStyle = '#FACC15'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText('⚡', cx, cy);
                ctx.restore();
                return;
            }
            if (itemId === 'telescope_item') {
                ctx.save();
                ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(cx - s * 0.25, cy + s * 0.15); ctx.lineTo(cx + s * 0.25, cy - s * 0.2); ctx.stroke();
                ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(cx + s * 0.24, cy - s * 0.19, s * 0.08, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
                return;
            }
            origIcon.call(this, ctx, itemId, x, y, size);
        };
    }

    console.log('[world-events.js] Смерч, Зима/Сніг, Пожежі, Затемнення, Генератор, Телескоп — завантажено ✅');
})();
