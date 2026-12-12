// ============================================================
// ships-and-anomalies.js
// ВЕЛИКЕ ОНОВЛЕННЯ:
//  1. Власний корабель з кастомізацією та внутрішньою каютою (меблі, сховища, генератор, верстак, гармата)
//  2. Мінісубмарина (швидка під водою, не витрачає кисень, захист від акул, торпеди проти піратів)
//  3. 5 Аномалій: Електромагнітна, Часова, Гравітаційна воронка, Кривавий туман, Телепортаційні руїни
//  4. Ловля аномалій (рідкісність, тривалість, унікальні бафи в інвентарі)
//  5. Детектор аномалій (виявляє невидимі аномалії та закопані артефакти, пищить при наближенні)
// ============================================================
(function () {
    'use strict';

    // ─── 1. НОВІ ПРЕДМЕТИ ТА РЕЦЕПТИ ─────────────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'custom_ship_item': {
                id: 'custom_ship_item', name: 'Власний корабель (Верф)', icon: 'custom_ship',
                category: 'tool', maxStack: 1,
                description: 'Спускає на воду ваш власний корабель із каютою та покращеннями'
            },
            'mini_sub_item': {
                id: 'mini_sub_item', name: 'Мінісубмарина', icon: 'mini_sub',
                category: 'tool', maxStack: 1,
                description: 'Швидка підводна субмарина: нескінченний кисень, захист від акул та торпеди'
            },
            'torpedo_ammo': {
                id: 'torpedo_ammo', name: 'Морська торпеда', icon: 'torpedo',
                category: 'ammo', maxStack: 20,
                description: 'Торпеда для мінісубмарини проти піратських кораблів'
            },
            'anomaly_detector': {
                id: 'anomaly_detector', name: 'Детектор аномалій', icon: 'detector',
                category: 'tool', maxStack: 1,
                description: 'Виявляє невидимі аномалії та закопані артефакти, пищить усе частіше при наближенні'
            },
            'anomaly_catcher': {
                id: 'anomaly_catcher', name: 'Ловець аномалій', icon: 'catcher',
                category: 'tool', maxStack: 1,
                description: 'Спеціальне обладнання для вилову аномалій ([G] поруч з аномалією)'
            },
            'anomaly_core': {
                id: 'anomaly_core', name: 'Аномальне ядро', icon: 'anomaly_core',
                category: 'resource', maxStack: 15,
                description: 'Згусток нестабільної енергії, знайдений у Кривавому тумані або аномаліях'
            },
            'artifact_electro': {
                id: 'artifact_electro', name: 'Електро-сфера [Рідкісна]', icon: 'art_electro',
                category: 'food', maxStack: 5, rarity: 'Рідкісна', duration: 60,
                effects: { energy: 40 },
                description: 'Спіймана аномалія (60с): +40% швидкість атаки, імунітет до струму, заряджає батареї'
            },
            'artifact_chrono': {
                id: 'artifact_chrono', name: 'Хроно-капсула [Епічна]', icon: 'art_chrono',
                category: 'food', maxStack: 5, rarity: 'Епічна', duration: 45,
                effects: { energy: 100 },
                description: 'Спіймана аномалія (45с): +50% швидкість руху та миттєва регенерація сил'
            },
            'artifact_gravity': {
                id: 'artifact_gravity', name: 'Граві-ядро [Рідкісна]', icon: 'art_gravity',
                category: 'food', maxStack: 5, rarity: 'Рідкісна', duration: 50,
                effects: { health: 20 },
                description: 'Спіймана аномалія (50с): відштовхує ворогів навколо та притягує предмети на землі'
            },
            'artifact_blood': {
                id: 'artifact_blood', name: 'Кривавий кристал [Міфічна]', icon: 'art_blood',
                category: 'food', maxStack: 5, rarity: 'Міфічна', duration: 60,
                effects: { health: 35 },
                description: 'Спіймана аномалія (60с): +35% шкоди зброєю та вампіризм при ударах'
            }
        });
    }

    if (window.RECIPE_DB) {
        Object.assign(window.RECIPE_DB, {
            'custom_ship_item': {
                id: 'custom_ship_item', name: 'Власний корабель',
                result: { id: 'custom_ship_item', count: 1 },
                materials: [{ id: 'plank', count: 20 }, { id: 'metal_scrap', count: 12 }, { id: 'rope', count: 8 }, { id: 'fiber', count: 10 }],
                requires: 'workbench'
            },
            'mini_sub_item': {
                id: 'mini_sub_item', name: 'Мінісубмарина',
                result: { id: 'mini_sub_item', count: 1 },
                materials: [{ id: 'metal_scrap', count: 16 }, { id: 'electronics', count: 6 }, { id: 'glass_shard', count: 4 }, { id: 'fuel', count: 3 }],
                requires: 'workbench'
            },
            'torpedo_ammo': {
                id: 'torpedo_ammo', name: 'Морська торпеда (5 шт)',
                result: { id: 'torpedo_ammo', count: 5 },
                materials: [{ id: 'metal_scrap', count: 4 }, { id: 'gunpowder', count: 4 }],
                requires: 'workbench'
            },
            'anomaly_detector': {
                id: 'anomaly_detector', name: 'Детектор аномалій',
                result: { id: 'anomaly_detector', count: 1 },
                materials: [{ id: 'electronics', count: 4 }, { id: 'metal_scrap', count: 4 }, { id: 'glass_shard', count: 2 }],
                requires: 'workbench'
            },
            'anomaly_catcher': {
                id: 'anomaly_catcher', name: 'Ловець аномалій',
                result: { id: 'anomaly_catcher', count: 1 },
                materials: [{ id: 'metal_scrap', count: 6 }, { id: 'electronics', count: 5 }, { id: 'mystic_crystal', count: 1 }],
                requires: 'workbench'
            }
        });
    }

    // ─── 2. СИСТЕМА ВЛАСНОГО КОРАБЛЯ ─────────────────────────────
    class CustomShipSystem {
        constructor(game) {
            this.game = game;
            this.ship = null; // { x, y, angle, style, sailColor, modules: { bed, chest, generator, workbench, cannon }, storage: [] }
            this.playerInsideCabin = false;
            this.cannonBalls = [];
            this.cannonCd = 0;
            this._prevPos = null;
            this.moving = false;
        }

        spawnShipNearPlayer() {
            const p = this.game.player;
            const w = this.game.world;
            if (!p || !w) return false;
            const ts = w.tileSize || 32;
            const ptx = Math.floor(p.x / ts);
            const pty = Math.floor(p.y / ts);
            let waterPos = null;
            for (let r = 1; r <= 20 && !waterPos; r++) {
                for (let dy = -r; dy <= r && !waterPos; dy++) {
                    for (let dx = -r; dx <= r && !waterPos; dx++) {
                        const tx = ptx + dx, ty = pty + dy;
                        if (tx < 1 || ty < 1 || tx >= w.width - 1 || ty >= w.height - 1) continue;
                        const t = w.getTile(tx, ty);
                        const x = tx * ts + ts / 2, y = ty * ts + ts / 2;
                        if ((t === 1 || t === 0) && Math.hypot(x - p.x, y - p.y) <= 75 && w.isBoatNavigable(x, y, 24, 24, this.game.buildingSystem)) waterPos = { x, y };
                    }
                }
            }
            if (!waterPos) {
                this.game.showNotification('Поблизу немає достатньо води для корабля.', 'warning');
                return false;
            }
            this.ship = {
                x: waterPos.x, y: waterPos.y, angle: 0,
                style: 'caravel', sailColor: '#F8FAFC',
                modules: { bed: false, chest: false, generator: false, workbench: false, cannon: false },
                storage: []
            };
            this.game.showNotification('🚢 Ваш власний корабель спущено на воду! [E] — керувати, [U] — майстерня корабля', 'success');
            return true;
        }

        enterCabin() {
            if (!this.ship) return;
            const p = this.game.player;
            this.playerInsideCabin = true;
            p.inCustomShip = false;
            this._prevPos = { x: this.ship.x, y: this.ship.y };
            p.x = 260; p.y = 220;
            this.game.showNotification('🚪 Ви зайшли в каюту корабля (безпечне укриття). [E] біля дверей — вийти на палубу', 'info');
        }

        exitCabin() {
            const p = this.game.player;
            this.playerInsideCabin = false;
            if (this.ship) {
                p.x = this.ship.x;
                p.y = this.ship.y;
                p.inCustomShip = true;
            }
            this.game.showNotification('⛵ Ви вийшли на палубу корабля.', 'info');
        }

        update(dt, p) {
            this.cannonCd = Math.max(0, this.cannonCd - dt);
            // Оновлення гарматних ядер
            for (let i = this.cannonBalls.length - 1; i >= 0; i--) {
                const cb = this.cannonBalls[i];
                cb.x += cb.vx * dt;
                cb.y += cb.vy * dt;
                cb.life -= dt;
                if (this.game.pirateManager?.pirates) {
                    for (const pir of this.game.pirateManager.pirates) {
                        if (Math.hypot(pir.x - cb.x, pir.y - cb.y) < 32) {
                            this.game.pirateManager.damage(pir, 85, this.game);
                            this.game.spawnParticles(cb.x, cb.y, '#F97316', 18);
                            cb.life = 0;
                            break;
                        }
                    }
                }
                if (cb.life <= 0) this.cannonBalls.splice(i, 1);
            }

            if (!this.ship) return;

            if (this.playerInsideCabin) {
                p.x = Math.max(120, Math.min(400, p.x));
                p.y = Math.max(120, Math.min(310, p.y));
                if (this.ship.modules.generator) {
                    p.energy = Math.min(p.maxEnergy, p.energy + dt * 1.5);
                }
                return;
            }

            this.moving = false;
            if (p.inCustomShip) {
                const mv = this.game.input ? this.game.input.getMovement() : { x: 0, y: 0 };
                const spd = this.ship.style === 'frigate' ? 195 : 165;
                if (mv.x !== 0 || mv.y !== 0) {
                    const nx = this.ship.x + mv.x * spd * dt;
                    const ny = this.ship.y + mv.y * spd * dt;
                    const t = this.game.world?.getTileAtWorld(nx, ny);
                    if ((t === 0 || t === 1) && this.game.world.isBoatNavigable(nx, ny, 24, 24, this.game.buildingSystem)) {
                        this.ship.x = nx;
                        this.ship.y = ny;
                        this.ship.angle = Math.atan2(mv.y, mv.x);
                        this.moving = true;
                    }
                }
                p.x = this.ship.x;
                p.y = this.ship.y;
            }
        }

        fireCannon(aimX, aimY) {
            if (!this.ship || !this.ship.modules.cannon || this.cannonCd > 0) return false;
            this.cannonCd = 1.1;
            const ang = (aimX !== undefined && aimY !== undefined)
                ? Math.atan2(aimY - this.ship.y, aimX - this.ship.x)
                : this.ship.angle;
            this.cannonBalls.push({
                x: this.ship.x, y: this.ship.y,
                vx: Math.cos(ang) * 420, vy: Math.sin(ang) * 420, life: 2.0
            });
            if (window.MegaAudio) window.MegaAudio.playExplosion();
            return true;
        }

        render(ctx, camera) {
            if (this.playerInsideCabin && this.ship) {
                const cw = ctx.canvas.width, ch = ctx.canvas.height;
                ctx.save();
                ctx.fillStyle = '#0B1120'; ctx.fillRect(0, 0, cw, ch);
                // Корпус каюти
                ctx.fillStyle = '#5C3317'; ctx.fillRect(100, 100, 320, 230);
                ctx.strokeStyle = '#D97706'; ctx.lineWidth = 4; ctx.strokeRect(100, 100, 320, 230);
                // Дошки підлоги
                ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
                for (let y = 120; y < 320; y += 18) { ctx.beginPath(); ctx.moveTo(104, y); ctx.lineTo(416, y); ctx.stroke(); }
                // Двері виходу
                ctx.fillStyle = '#38BDF8'; ctx.fillRect(240, 100, 40, 14);
                ctx.fillStyle = '#FFF'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('Вихід [E]', 260, 92);
                // Встановлені модулі
                if (this.ship.modules.bed) {
                    ctx.fillStyle = '#991B1B'; ctx.fillRect(120, 130, 52, 28);
                    ctx.fillStyle = '#FEF3C7'; ctx.fillRect(124, 134, 14, 20);
                    ctx.fillStyle = '#FFF'; ctx.fillText('Ліжко [E]', 146, 174);
                }
                if (this.ship.modules.chest) {
                    ctx.fillStyle = '#B45309'; ctx.fillRect(350, 130, 40, 30);
                    ctx.fillStyle = '#FACC15'; ctx.fillText('Трюм [E]', 370, 174);
                }
                if (this.ship.modules.workbench) {
                    ctx.fillStyle = '#78350F'; ctx.fillRect(125, 265, 48, 32);
                    ctx.fillStyle = '#E2E8F0'; ctx.fillText('Верстак [E]', 149, 258);
                }
                if (this.ship.modules.generator) {
                    ctx.fillStyle = '#334155'; ctx.fillRect(348, 265, 44, 34);
                    ctx.fillStyle = '#38BDF8'; ctx.fillText('⚡ Генератор', 370, 258);
                }
                // Гравець у каюті
                const p = this.game.player;
                if (p) {
                    ctx.fillStyle = '#FBBF24'; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 14px sans-serif';
                ctx.fillText('🚢 КАЮТА ВЛАСНОГО КОРАБЛЯ (БЕЗПЕЧНЕ УКРИТТЯ)', 260, 74);
                ctx.restore();
                return true;
            }

            // Ядра
            for (const cb of this.cannonBalls) {
                if (!camera.isVisible(cb.x, cb.y)) continue;
                const sp = camera.worldToScreen(cb.x, cb.y);
                ctx.save();
                ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            if (this.ship && camera.isVisible(this.ship.x, this.ship.y, 90)) {
                const sp = camera.worldToScreen(this.ship.x, this.ship.y);
                ctx.save();
                window.GameTextures?.drawWake(ctx, sp.x, sp.y, this.ship.angle, this.moving);
                ctx.translate(sp.x, sp.y + Math.sin((window.GameTextures?.time || 0) * 2) * 1.2);
                if (!(this.ship.style === 'caravel' && this.ship.sailColor === '#F8FAFC' && window.GameTextures?.drawShip(ctx, 'ship-directions', 0, -12, 128, 110, this.ship.angle))) {
                ctx.save();
                if (Math.cos(this.ship.angle) < 0) ctx.scale(-1, 1);
                const hullColors = { caravel: '#78350F', frigate: '#475569', galleon: '#7F1D1D', yacht: '#E2E8F0' };
                ctx.fillStyle = hullColors[this.ship.style] || '#78350F';
                ctx.beginPath();
                ctx.moveTo(42, 0); ctx.quadraticCurveTo(18, 22, -36, 16);
                ctx.lineTo(-40, -16); ctx.quadraticCurveTo(18, -22, 42, 0);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2.5; ctx.stroke();
                // Палуба
                ctx.fillStyle = '#B45309'; ctx.fillRect(-26, -11, 44, 22);
                // Каюта
                ctx.fillStyle = '#451A03'; ctx.fillRect(-32, -9, 16, 18);
                // Вітрило
                ctx.fillStyle = this.ship.sailColor || '#F8FAFC';
                ctx.beginPath(); ctx.ellipse(4, 0, 7, 20, 0, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
                }
                // Гармата
                if (this.ship.modules.cannon) {
                    ctx.save(); ctx.rotate(this.ship.angle); ctx.fillStyle = '#1E293B'; ctx.fillRect(20, -3, 18, 6); ctx.restore();
                }
                ctx.restore();
            }
            return false;
        }
    }

    // ─── 3. СИСТЕМА МІНІСУБМАРИНИ ────────────────────────────────
    class MiniSubmarineSystem {
        constructor(game) {
            this.game = game;
            this.sub = null; // { x, y, angle }
            this.torpedoes = [];
            this.torpedoCd = 0;
        }

        spawnSubNearPlayer() {
            const p = this.game.player;
            const w = this.game.world;
            if (!p || !w) return false;
            const ts = w.tileSize || 32;
            const ptx = Math.floor(p.x / ts), pty = Math.floor(p.y / ts);
            let pos = null;
            for (let r = 1; r <= 18 && !pos; r++) {
                for (let dy = -r; dy <= r && !pos; dy++) {
                    for (let dx = -r; dx <= r && !pos; dx++) {
                        const tx = ptx + dx, ty = pty + dy;
                        const t = w.getTile(tx, ty);
                        if (t === 0 || t === 1) pos = { x: tx * ts + ts / 2, y: ty * ts + ts / 2 };
                    }
                }
            }
            if (!pos) pos = { x: p.x + 48, y: p.y + 48 };
            this.sub = { x: pos.x, y: pos.y, angle: 0 };
            this.game.showNotification('🛥️ Мінісубмарина спущена на воду! [E] — сісти, [ЛКМ/Пробіл] — торпеди', 'success');
            return true;
        }

        update(dt, p) {
            this.torpedoCd = Math.max(0, this.torpedoCd - dt);
            for (let i = this.torpedoes.length - 1; i >= 0; i--) {
                const tp = this.torpedoes[i];
                tp.x += tp.vx * dt;
                tp.y += tp.vy * dt;
                tp.life -= dt;
                // Бульбашки за торпедою
                if (Math.random() < 0.4) this.game.spawnParticles(tp.x, tp.y, '#BAE6FD', 2);
                // Влучання в піратів чи босів
                if (this.game.pirateManager?.pirates) {
                    for (const pir of this.game.pirateManager.pirates) {
                        if (Math.hypot(pir.x - tp.x, pir.y - tp.y) < 34) {
                            this.game.pirateManager.damage(pir, 120, this.game);
                            this.game.spawnParticles(tp.x, tp.y, '#F97316', 25);
                            if (window.MegaAudio) window.MegaAudio.playExplosion();
                            tp.life = 0;
                            break;
                        }
                    }
                }
                if (tp.life > 0 && this.game.megaSystem?.bosses) {
                    for (const b of this.game.megaSystem.bosses) {
                        if (b.active && Math.hypot(b.x - tp.x, b.y - tp.y) < 38) {
                            this.game.megaSystem.attackBoss(b, 'machinegun');
                            this.game.spawnParticles(tp.x, tp.y, '#F97316', 20);
                            tp.life = 0;
                            break;
                        }
                    }
                }
                if (tp.life <= 0) this.torpedoes.splice(i, 1);
            }

            if (p.inSubmarine && this.sub) {
                // Повний захист кисню під водою
                if (this.game.megaSystem) this.game.megaSystem.oxygen = 100;
                const mv = this.game.input ? this.game.input.getMovement() : { x: 0, y: 0 };
                const spd = 235;
                if (mv.x !== 0 || mv.y !== 0) {
                    const nx = this.sub.x + mv.x * spd * dt;
                    const ny = this.sub.y + mv.y * spd * dt;
                    const t = this.game.world?.getTileAtWorld(nx, ny);
                    if (t === 0 || t === 1) {
                        this.sub.x = nx;
                        this.sub.y = ny;
                        this.sub.angle = Math.atan2(mv.y, mv.x);
                    }
                }
                p.x = this.sub.x;
                p.y = this.sub.y;
            }
        }

        fireTorpedo(aimX, aimY) {
            const p = this.game.player;
            if (!this.sub || !p.inSubmarine || this.torpedoCd > 0) return false;
            if (!p.inventory?.hasItem('torpedo_ammo', 1)) {
                this.game.showNotification('Немає морських торпед! Скрафтіть їх у верстаку.', 'warning');
                return true;
            }
            p.inventory.removeItem('torpedo_ammo', 1);
            this.torpedoCd = 0.85;
            const ang = (aimX !== undefined && aimY !== undefined)
                ? Math.atan2(aimY - this.sub.y, aimX - this.sub.x)
                : this.sub.angle;
            this.torpedoes.push({
                x: this.sub.x, y: this.sub.y,
                vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340, life: 2.5
            });
            if (window.MegaAudio) window.MegaAudio.playTone(220, 0.2, 'sawtooth', 0.25);
            return true;
        }

        render(ctx, camera) {
            for (const tp of this.torpedoes) {
                if (!camera.isVisible(tp.x, tp.y)) continue;
                const sp = camera.worldToScreen(tp.x, tp.y);
                ctx.save();
                ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
            if (this.sub && camera.isVisible(this.sub.x, this.sub.y, 60)) {
                const sp = camera.worldToScreen(this.sub.x, this.sub.y);
                ctx.save();
                ctx.translate(sp.x, sp.y);
                ctx.rotate(this.sub.angle);
                ctx.fillStyle = '#FACC15';
                ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#854D0E'; ctx.lineWidth = 2; ctx.stroke();
                // Ілюмінатор
                ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(8, 0, 6, 0, Math.PI * 2); ctx.fill();
                // Перископ
                ctx.fillStyle = '#475569'; ctx.fillRect(-4, -14, 6, 6);
                ctx.restore();
            }
        }
    }

    // ─── 4. СИСТЕМА 5 АНОМАЛІЙ, ЛОВЛІ ТА ДЕТЕКТОРА ───────────────
    class AnomalyZoneSystem {
        constructor(game) {
            this.game = game;
            this.anomalies = []; // { id, type, x, y, radius, hidden, dischargedTimer, vx, vy }
            this.portals = [];   // { id, x, y, activated, name }
            this.buriedArtifacts = []; // { id, x, y, dug, loot }
            this.activeBuffs = {}; // { electro: 0, chrono: 0, gravity: 0, blood: 0 }
            this.detectorBeepCd = 0;
            this.detectorSignal = 0; // 0..1
            this.radarDisabled = false;
            this._initialized = false;
        }

        initZones() {
            if (this._initialized || !this.game.world) return;
            this._initialized = true;
            const w = this.game.world;
            const ts = w.tileSize || 32;

            const findLand = () => {
                for (let a = 0; a < 200; a++) {
                    const tx = 10 + Math.floor(Math.random() * (w.width - 20));
                    const ty = 10 + Math.floor(Math.random() * (w.height - 20));
                    const t = w.getTile(tx, ty);
                    if (t === 2 || t === 3) return { x: tx * ts + 16, y: ty * ts + 16 };
                }
                return { x: (this.game.player?.x || 1500) + (Math.random() - 0.5) * 600, y: (this.game.player?.y || 1500) + (Math.random() - 0.5) * 600 };
            };

            const types = ['electro', 'time', 'gravity', 'blood_fog'];
            for (let i = 0; i < 8; i++) {
                const pos = findLand();
                const type = types[i % types.length];
                this.anomalies.push({
                    id: 'anom_' + i,
                    type,
                    x: pos.x,
                    y: pos.y,
                    radius: type === 'blood_fog' ? 95 : 58,
                    hidden: Math.random() < 0.4, // Частина невидима без Детектора аномалій!
                    dischargedTimer: 0,
                    shockCd: 0,
                    vx: type === 'blood_fog' ? (Math.random() - 0.5) * 26 : 0,
                    vy: type === 'blood_fog' ? (Math.random() - 0.5) * 26 : 0
                });
            }

            // 3 Телепортаційні руїни на різних островах
            const portalNames = ['Північні Руїни', 'Східний Моноліт', 'Західний Вівтар'];
            for (let i = 0; i < 3; i++) {
                const pos = findLand();
                this.portals.push({
                    id: 'portal_' + i,
                    name: portalNames[i],
                    x: pos.x,
                    y: pos.y,
                    activated: i === 0 // перший активований для орієнтира
                });
            }

            // 8 закопаних артефактів (виявляються детектором)
            for (let i = 0; i < 8; i++) {
                const pos = findLand();
                this.buriedArtifacts.push({
                    id: 'buried_' + i,
                    x: pos.x,
                    y: pos.y,
                    dug: false
                });
            }
        }

        update(dt, p) {
            if (!this._initialized) this.initZones();
            this.radarDisabled = false;

            // Оновлення активних бафів від спійманих аномалій
            for (const key of Object.keys(this.activeBuffs)) {
                if (this.activeBuffs[key] > 0) {
                    this.activeBuffs[key] = Math.max(0, this.activeBuffs[key] - dt);
                }
            }

            // Граві-баф: притягує предмети та відштовхує ворогів
            if (this.activeBuffs.gravity > 0) {
                if (this.game.world?.droppedItems) {
                    for (const it of this.game.world.droppedItems) {
                        const d = Math.hypot(p.x - it.x, p.y - it.y);
                        if (d < 160 && d > 12) {
                            it.x += ((p.x - it.x) / d) * 180 * dt;
                            it.y += ((p.y - it.y) / d) * 180 * dt;
                        }
                    }
                }
                if (this.game.zombieManager?.zombies) {
                    for (const z of this.game.zombieManager.zombies) {
                        const d = Math.hypot(z.x - p.x, z.y - p.y);
                        if (d < 90 && d > 1) {
                            z.x += ((z.x - p.x) / d) * 120 * dt;
                            z.y += ((z.y - p.y) / d) * 120 * dt;
                        }
                    }
                }
            }

            // Електро-баф: заряджає енергію/батареї
            if (this.activeBuffs.electro > 0) {
                p.energy = Math.min(p.maxEnergy, p.energy + 8 * dt);
                if (this.game.megaSystem) this.game.megaSystem.battery = Math.min(100, (this.game.megaSystem.battery || 100) + 5 * dt);
            }

            // Оновлення кожної аномалії
            let nearestAnomalyDist = Infinity;
            for (const a of this.anomalies) {
                if (a.dischargedTimer > 0) {
                    a.dischargedTimer = Math.max(0, a.dischargedTimer - dt);
                    continue;
                }
                a.shockCd = Math.max(0, (a.shockCd || 0) - dt);

                // Кривавий туман рухається по острову
                if (a.type === 'blood_fog') {
                    a.x += a.vx * dt;
                    a.y += a.vy * dt;
                    if (Math.random() < dt * 0.3) {
                        a.vx = (Math.random() - 0.5) * 28;
                        a.vy = (Math.random() - 0.5) * 28;
                    }
                }

                const dist = Math.hypot(p.x - a.x, p.y - a.y);
                if (dist < nearestAnomalyDist) nearestAnomalyDist = dist;

                if (dist < a.radius) {
                    if (a.type === 'electro') {
                        this.radarDisabled = true;
                        if (this.game.megaSystem) this.game.megaSystem.battery = Math.min(100, (this.game.megaSystem.battery || 50) + 12 * dt);
                        if (a.shockCd <= 0 && this.activeBuffs.electro <= 0) {
                            a.shockCd = 1.6;
                            p.health = Math.max(0, p.health - 12);
                            if (window.MegaAudio) window.MegaAudio.playTone(900, 0.12, 'sawtooth', 0.25);
                            this.game.spawnParticles(p.x, p.y, '#38BDF8', 12);
                            this.game.showNotification('⚡ Електромагнітна аномалія вдарила струмом! Радар тимчасово вимкнено.', 'danger');
                        }
                    } else if (a.type === 'time') {
                        // Прискорення росту рослин та ворогів у зоні
                        if (this.game.world?.resources) {
                            for (const r of this.game.world.resources) {
                                if (r.depleted && Math.hypot(r.x - a.x, r.y - a.y) < 160) {
                                    r.depleted = false; r.health = r.maxHealth || 30;
                                }
                            }
                        }
                        if (this.game.zombieManager?.zombies) {
                            for (const z of this.game.zombieManager.zombies) {
                                if (Math.hypot(z.x - a.x, z.y - a.y) < 140) {
                                    z.x += ((p.x - z.x) / Math.max(1, Math.hypot(p.x - z.x, p.y - z.y))) * 30 * dt;
                                    z.y += ((p.y - z.y) / Math.max(1, Math.hypot(p.x - z.x, p.y - z.y))) * 30 * dt;
                                }
                            }
                        }
                    } else if (a.type === 'gravity') {
                        if (dist > 16) {
                            const pull = 120 * dt;
                            p.x += ((a.x - p.x) / dist) * pull;
                            p.y += ((a.y - p.y) / dist) * pull;
                        } else if (a.shockCd <= 0) {
                            // Різко викидає гравця!
                            a.shockCd = 2.0;
                            const outAng = Math.random() * Math.PI * 2;
                            p.x += Math.cos(outAng) * 110;
                            p.y += Math.sin(outAng) * 110;
                            p.health = Math.max(0, p.health - 15);
                            if (window.MegaAudio) window.MegaAudio.playExplosion();
                            this.game.showNotification('🌀 Гравітаційна воронка викинула вас! Киньте камінь або палицю ([T]), щоб розрядити!', 'danger');
                        }
                    } else if (a.type === 'blood_fog') {
                        if (this.game.megaSystem) {
                            this.game.megaSystem.sanity = Math.max(0, this.game.megaSystem.sanity - 4.5 * dt);
                        }
                        if (a.shockCd <= 0) {
                            a.shockCd = 10;
                            this.game.world?.addDroppedItem(Math.random() < 0.5 ? 'mystic_crystal' : 'anomaly_core', 1, a.x + (Math.random() - 0.5) * 40, a.y + (Math.random() - 0.5) * 40);
                        }
                    }
                }
            }

            // Детектор аномалій: виявляє невидимі аномалії та закопані артефакти + пищить
            const hasDetector = p.inventory?.hasItem('anomaly_detector', 1) || p.equippedTool === 'anomaly_detector';
            if (hasDetector) {
                for (const ba of this.buriedArtifacts) {
                    if (!ba.dug) {
                        const d = Math.hypot(p.x - ba.x, p.y - ba.y);
                        if (d < nearestAnomalyDist) nearestAnomalyDist = d;
                    }
                }
                if (nearestAnomalyDist < 360) {
                    this.detectorSignal = Math.max(0.05, 1 - nearestAnomalyDist / 360);
                    this.detectorBeepCd -= dt;
                    if (this.detectorBeepCd <= 0) {
                        this.detectorBeepCd = Math.max(0.14, 1.3 * (nearestAnomalyDist / 360));
                        if (window.MegaAudio) window.MegaAudio.playTone(1350 + this.detectorSignal * 450, 0.05, 'sine', 0.14);
                    }
                } else {
                    this.detectorSignal = 0;
                }
            } else {
                this.detectorSignal = 0;
            }
        }

        dischargeNearestGravity(p) {
            const grav = this.anomalies.find(a => a.type === 'gravity' && a.dischargedTimer <= 0 && Math.hypot(a.x - p.x, a.y - p.y) < 160);
            if (!grav) return false;
            if (p.inventory?.hasItem('stone', 1)) p.inventory.removeItem('stone', 1);
            else if (p.inventory?.hasItem('branch', 1)) p.inventory.removeItem('branch', 1);
            else {
                this.game.showNotification('Потрібен Камінь або Палиця, щоб розрядити воронку!', 'warning');
                return true;
            }
            grav.dischargedTimer = 25;
            this.game.spawnParticles(grav.x, grav.y, '#A855F7', 25);
            if (window.MegaAudio) window.MegaAudio.playExplosion();
            this.game.showNotification('🌀 Гравітаційну воронку розряджено на 25 секунд!', 'success');
            return true;
        }

        catchNearestAnomaly(p) {
            if (!p.inventory?.hasItem('anomaly_catcher', 1) && p.equippedTool !== 'anomaly_catcher') {
                this.game.showNotification('Потрібен Ловець аномалій (скрафтіть у верстаку)!', 'warning');
                return false;
            }
            const idx = this.anomalies.findIndex(a => a.dischargedTimer <= 0 && Math.hypot(a.x - p.x, a.y - p.y) < 115);
            if (idx < 0) {
                this.game.showNotification('Поруч немає активної аномалії для вилову.', 'info');
                return false;
            }
            const a = this.anomalies[idx];
            const rewardMap = {
                electro: 'artifact_electro',
                time: 'artifact_chrono',
                gravity: 'artifact_gravity',
                blood_fog: 'artifact_blood'
            };
            const itemId = rewardMap[a.type] || 'anomaly_core';
            const added = p.inventory.addItem(itemId, 1);
            if (added > 0) {
                this.anomalies.splice(idx, 1);
                this.game.spawnParticles(a.x, a.y, '#38BDF8', 30);
                if (window.MegaAudio) window.MegaAudio.playTone(740, 0.35, 'sine', 0.3);
                const itemDef = window.ITEM_DB[itemId];
                this.game.showNotification(`🎯 Аномалію спіймано: ${itemDef?.name || itemId}! Використайте в інвентарі для бафу!`, 'success');
                p.addXP(45);
                return true;
            } else {
                this.game.showNotification('Інвентар повний!', 'error');
                return false;
            }
        }

        handleInteraction(p) {
            // 1. Закопані артефакти (якщо є Детектор аномалій)
            const hasDetector = p.inventory?.hasItem('anomaly_detector', 1) || p.equippedTool === 'anomaly_detector';
            if (hasDetector) {
                const ba = this.buriedArtifacts.find(b => !b.dug && Math.hypot(b.x - p.x, b.y - p.y) < 55);
                if (ba) {
                    ba.dug = true;
                    const pool = ['anomaly_core', 'mystic_crystal', 'gold_coin', 'rare_material'];
                    const reward = pool[Math.floor(Math.random() * pool.length)];
                    p.inventory.addItem(reward, 2);
                    if (window.soundSystem) window.soundSystem.playMine();
                    this.game.showNotification(`📡 Викопано закопаний артефакт (${window.ITEM_DB[reward]?.name || reward})!`, 'success');
                    return true;
                }
            }

            // 2. Телепортаційні руїни
            const portal = this.portals.find(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 60);
            if (portal) {
                if (!portal.activated) {
                    if (p.inventory?.hasItem('mystic_crystal', 1)) p.inventory.removeItem('mystic_crystal', 1);
                    else if (p.inventory?.hasItem('anomaly_core', 1)) p.inventory.removeItem('anomaly_core', 1);
                    else {
                        this.game.showNotification('🗿 Для активації порталу потрібен Містичний кристал або Аномальне ядро!', 'warning');
                        return true;
                    }
                    portal.activated = true;
                    this.game.showNotification(`✨ Портал "${portal.name}" активовано! Натисніть [E] ще раз для телепортації!`, 'success');
                    return true;
                }
                const nextIdx = (this.portals.indexOf(portal) + 1) % this.portals.length;
                const dest = this.portals[nextIdx];
                dest.activated = true;
                p.x = dest.x; p.y = dest.y + 38;
                this.game.spawnParticles(p.x, p.y, '#A855F7', 30);
                if (window.MegaAudio) window.MegaAudio.playTone(620, 0.4, 'sine', 0.3);
                this.game.showNotification(`🌀 Телепортація до "${dest.name}"!`, 'success');
                return true;
            }
            return false;
        }

        render(ctx, camera, p) {
            const t = performance.now() / 1000;
            const hasDetector = p?.inventory?.hasItem('anomaly_detector', 1) || p?.equippedTool === 'anomaly_detector';

            // Телепортаційні руїни
            for (const pt of this.portals) {
                if (!camera.isVisible(pt.x, pt.y, 70)) continue;
                const sp = camera.worldToScreen(pt.x, pt.y);
                ctx.save();
                ctx.strokeStyle = pt.activated ? '#38BDF8' : '#64748B';
                ctx.lineWidth = 5;
                ctx.beginPath(); ctx.arc(sp.x, sp.y, 24, Math.PI, 0); ctx.stroke();
                ctx.fillStyle = '#475569';
                ctx.fillRect(sp.x - 28, sp.y, 8, 22);
                ctx.fillRect(sp.x + 20, sp.y, 8, 22);
                if (pt.activated) {
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
                    ctx.beginPath(); ctx.ellipse(sp.x, sp.y + 4, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = '#E2E8F0'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(`🗿 ${pt.name} [E]`, sp.x, sp.y - 30);
                ctx.restore();
            }

            // Закопані артефакти (тільки з Детектором)
            if (hasDetector) {
                for (const ba of this.buriedArtifacts) {
                    if (ba.dug || !camera.isVisible(ba.x, ba.y, 40)) continue;
                    const sp = camera.worldToScreen(ba.x, ba.y);
                    ctx.save();
                    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, 12 + Math.sin(t * 6) * 3, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#FEF08A'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('📡 Артефакт [E]', sp.x, sp.y - 18);
                    ctx.restore();
                }
            }

            // 4 Динамічні аномалії
            for (const a of this.anomalies) {
                if (a.dischargedTimer > 0) continue;
                if (a.hidden && !hasDetector) continue;
                if (!camera.isVisible(a.x, a.y, a.radius + 30)) continue;
                const sp = camera.worldToScreen(a.x, a.y);
                ctx.save();
                if (a.type === 'electro') {
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, a.radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, 18 + Math.sin(t * 14) * 5, 0, Math.PI * 2); ctx.stroke();
                } else if (a.type === 'time') {
                    ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, a.radius * (0.6 + Math.sin(t * 3) * 0.15), 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)'; ctx.fill();
                } else if (a.type === 'gravity') {
                    ctx.fillStyle = 'rgba(88, 28, 135, 0.35)';
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, a.radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#C084FC'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, 24, t * 5, t * 5 + Math.PI * 1.4); ctx.stroke();
                } else if (a.type === 'blood_fog') {
                    ctx.fillStyle = 'rgba(219, 39, 119, 0.25)';
                    ctx.beginPath(); ctx.arc(sp.x, sp.y, a.radius, 0, Math.PI * 2); ctx.fill();
                }
                if (a.hidden && hasDetector) {
                    ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('👁️ Виявлено детектором [G — зловити]', sp.x, sp.y - a.radius - 6);
                }
                ctx.restore();
            }

            // HUD індикатор детектора та бафів
            if (this.detectorSignal > 0) {
                ctx.save();
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(14, 202, 180, 22);
                ctx.fillStyle = this.detectorSignal > 0.7 ? '#EF4444' : '#38BDF8';
                ctx.fillRect(16, 204, Math.round(176 * this.detectorSignal), 18);
                ctx.fillStyle = '#FFF'; ctx.font = 'bold 11px sans-serif';
                ctx.fillText(`📡 Детектор: ${Math.round(this.detectorSignal * 100)}%`, 22, 217);
                ctx.restore();
            }
            const activeList = Object.entries(this.activeBuffs).filter(([, v]) => v > 0);
            if (activeList.length > 0) {
                ctx.save();
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(14, 228, 220, 22);
                ctx.fillStyle = '#FACC15'; ctx.font = 'bold 11px sans-serif';
                const labels = activeList.map(([k, v]) => `${k}:${Math.ceil(v)}с`).join(' ');
                ctx.fillText(`✨ Бафи: ${labels}`, 20, 243);
                ctx.restore();
            }
        }
    }

    // ─── 5. UI МОДАЛЬНЕ ВІКНО КОРАБЛЯ ─────────────────────────────
    function ensureShipModal() {
        if (document.getElementById('panel-custom-ship')) return;
        const modal = document.createElement('div');
        modal.id = 'panel-custom-ship';
        modal.className = 'modal hidden';
        modal.innerHTML = `
            <div class="modal-content" style="max-width:540px; width:92%; background:linear-gradient(135deg,#0f172a,#1e293b); border:2px solid #38bdf8;">
                <button class="close-btn" id="btn-close-ship">&times;</button>
                <h2 style="color:#38bdf8; margin-top:0;">🚢 Майстерня власного корабля</h2>
                <div style="margin-bottom:12px;">
                    <strong>Зовнішній вигляд корпусу:</strong>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                        <button class="menu-btn ship-style-btn" data-style="caravel" style="padding:6px 10px; font-size:12px; width:auto;">Каравела</button>
                        <button class="menu-btn ship-style-btn" data-style="frigate" style="padding:6px 10px; font-size:12px; width:auto;">Фрегат (+Швидкість)</button>
                        <button class="menu-btn ship-style-btn" data-style="galleon" style="padding:6px 10px; font-size:12px; width:auto;">Галеон</button>
                        <button class="menu-btn ship-style-btn" data-style="yacht" style="padding:6px 10px; font-size:12px; width:auto;">Яхта</button>
                    </div>
                </div>
                <div style="margin-bottom:12px;">
                    <strong>Колір вітрила:</strong>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                        <button class="menu-btn ship-sail-btn" data-sail="#F8FAFC" style="padding:6px 10px; font-size:12px; width:auto;">Білий</button>
                        <button class="menu-btn ship-sail-btn" data-sail="#EF4444" style="padding:6px 10px; font-size:12px; width:auto;">Червоний</button>
                        <button class="menu-btn ship-sail-btn" data-sail="#38BDF8" style="padding:6px 10px; font-size:12px; width:auto;">Блакитний</button>
                        <button class="menu-btn ship-sail-btn" data-sail="#FACC15" style="padding:6px 10px; font-size:12px; width:auto;">Золотий</button>
                    </div>
                </div>
                <div id="ship-modules-list" style="display:flex; flex-direction:column; gap:8px;"></div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('btn-close-ship').onclick = () => modal.classList.add('hidden');
        modal.querySelectorAll('.ship-style-btn').forEach(btn => {
            btn.onclick = () => {
                if (window.game?.customShip?.ship) {
                    window.game.customShip.ship.style = btn.dataset.style;
                    window.game.showNotification('🎨 Стиль корабля змінено!', 'success');
                }
            };
        });
        modal.querySelectorAll('.ship-sail-btn').forEach(btn => {
            btn.onclick = () => {
                if (window.game?.customShip?.ship) {
                    window.game.customShip.ship.sailColor = btn.dataset.sail;
                    window.game.showNotification('⛵ Колір вітрила змінено!', 'success');
                }
            };
        });
    }

    function openShipUI() {
        ensureShipModal();
        const modal = document.getElementById('panel-custom-ship');
        const list = document.getElementById('ship-modules-list');
        const cs = window.game?.customShip;
        if (!cs || !cs.ship) {
            window.game?.showNotification('Спочатку скрафтіть та спустіть на воду Власний корабель!', 'warning');
            return;
        }
        const defs = [
            { id: 'bed', name: '🛏️ Ліжко капітана', cost: [{ id: 'wood', count: 4 }, { id: 'fiber', count: 6 }] },
            { id: 'chest', name: '📦 Скриня трюму (20 слотів)', cost: [{ id: 'plank', count: 6 }, { id: 'metal_scrap', count: 2 }] },
            { id: 'workbench', name: '🔨 Корабельний верстак', cost: [{ id: 'wood', count: 6 }, { id: 'stone', count: 4 }] },
            { id: 'generator', name: '⚡ Корабельний генератор', cost: [{ id: 'metal_scrap', count: 6 }, { id: 'electronics', count: 4 }] },
            { id: 'cannon', name: '💣 Носова гармата', cost: [{ id: 'metal_scrap', count: 8 }, { id: 'gunpowder', count: 4 }] }
        ];
        list.innerHTML = '';
        for (const d of defs) {
            const installed = cs.ship.modules[d.id];
            const row = document.createElement('div');
            row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.35); padding:8px 12px; border-radius:8px;';
            const costStr = d.cost.map(c => `${window.ITEM_DB[c.id]?.name || c.id} x${c.count}`).join(', ');
            row.innerHTML = `<div><b>${d.name}</b><br><small style="color:#94a3b8">${installed ? 'Встановлено ✅' : costStr}</small></div>`;
            const btn = document.createElement('button');
            btn.className = 'menu-btn';
            btn.style.cssText = 'padding:6px 12px; font-size:12px; width:auto;';
            btn.textContent = installed ? 'Готово' : 'Встановити';
            btn.disabled = installed;
            btn.onclick = () => {
                const inv = window.game.player.inventory;
                if (!d.cost.every(c => inv.hasItem(c.id, c.count))) {
                    window.game.showNotification('Недостатньо матеріалів!', 'error');
                    return;
                }
                d.cost.forEach(c => inv.removeItem(c.id, c.count));
                cs.ship.modules[d.id] = true;
                window.game.showNotification(`✅ Встановлено у корабель: ${d.name}`, 'success');
                openShipUI();
            };
            row.appendChild(btn);
            list.appendChild(row);
        }
        modal.classList.remove('hidden');
    }

    // ─── 6. ІНТЕГРАЦІЯ З GAME ТА INVENTORY ────────────────────────
    if (window.Inventory) {
        const origUse = Inventory.prototype.useItem;
        Inventory.prototype.useItem = function (index, playerStats) {
            const slot = this.slots[index];
            if (slot) {
                if (slot.id === 'custom_ship_item' && window.game?.customShip) {
                    if (window.game.customShip.spawnShipNearPlayer()) {
                        this.removeItem('custom_ship_item', 1);
                    }
                    return true;
                }
                if (slot.id === 'mini_sub_item' && window.game?.miniSub) {
                    if (window.game.miniSub.spawnSubNearPlayer()) {
                        this.removeItem('mini_sub_item', 1);
                    }
                    return true;
                }
                if (slot.id === 'anomaly_catcher' && window.game?.anomalyZones) {
                    window.game.anomalyZones.catchNearestAnomaly(window.game.player);
                    return true;
                }
                const buffMap = {
                    artifact_electro: { key: 'electro', dur: 60, msg: '⚡ Активовано Електро-сферу (60с)!' },
                    artifact_chrono: { key: 'chrono', dur: 45, msg: '⏳ Активовано Хроно-капсулу (45с)!' },
                    artifact_gravity: { key: 'gravity', dur: 50, msg: '🌀 Активовано Граві-ядро (50с)!' },
                    artifact_blood: { key: 'blood', dur: 60, msg: '🩸 Активовано Кривавий кристал (60с)!' }
                };
                if (buffMap[slot.id] && window.game?.anomalyZones) {
                    const b = buffMap[slot.id];
                    window.game.anomalyZones.activeBuffs[b.key] = b.dur;
                    window.game.showNotification(b.msg, 'success');
                }
            }
            return origUse.call(this, index, playerStats);
        };
    }

    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.customShip = new CustomShipSystem(this);
            this.miniSub = new MiniSubmarineSystem(this);
            this.anomalyZones = new AnomalyZoneSystem(this);
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            origUpdate.call(this, dt);
            const p = this.player;
            if (!p) return;
            if (this.customShip) this.customShip.update(dt, p);
            if (this.miniSub) this.miniSub.update(dt, p);
            if (this.anomalyZones) this.anomalyZones.update(dt, p);

            // Бафи швидкості та шкоди від спійманих аномалій / сповільнення у водяному смерчі
            if (p.inWaterspout) {
                p.speed = 65;
            } else if (this.anomalyZones?.activeBuffs?.chrono > 0) {
                p.speed = 240;
            }
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            if (this.customShip?.playerInsideCabin) {
                this.customShip.render(this.ctx, this.camera);
                return;
            }
            origRender.call(this);
            if (this.camera) {
                if (this.customShip) this.customShip.render(this.ctx, this.camera);
                if (this.miniSub) this.miniSub.render(this.ctx, this.camera);
                if (this.anomalyZones) this.anomalyZones.render(this.ctx, this.camera, this.player);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            const p = this.player;
            if (!p) return origInteract.call(this);

            // Каюта корабля
            if (this.customShip?.playerInsideCabin) {
                if (Math.hypot(p.x - 260, p.y - 114) < 55) { this.customShip.exitCabin(); return; }
                if (this.customShip.ship.modules.bed && Math.hypot(p.x - 146, p.y - 144) < 55) {
                    this.megaSystem?.sleepInBed(); return;
                }
                if (this.customShip.ship.modules.chest && Math.hypot(p.x - 370, p.y - 145) < 55) {
                    if (window.openChestUI) window.openChestUI({ inventory: this.customShip.ship.storage, type: 'chest', x: 370, y: 145 });
                    return;
                }
                if (this.customShip.ship.modules.workbench && Math.hypot(p.x - 149, p.y - 280) < 55) {
                    this.togglePanel?.('panel-crafting'); return;
                }
                return;
            }

            // Мінісубмарина
            if (p.inSubmarine) {
                const ts = this.world.tileSize;
                let shore = null;
                for (let radius = 1; radius <= 3 && !shore; radius++) {
                    for (let dy = -radius; dy <= radius && !shore; dy++) for (let dx = -radius; dx <= radius; dx++) {
                        const x = p.x + dx * ts, y = p.y + dy * ts;
                        if (Math.hypot(x - p.x, y - p.y) > 96 || this.world.getTileAtWorld(x, y) < 2) continue;
                        if (this.world.isWalkable(x, y, p.width, p.height, this.buildingSystem)) { shore = { x, y }; break; }
                    }
                }
                if (!shore) { this.showNotification('Підійдіть ближче до берега, щоб вийти з мінісубмарини.', 'warning'); return; }
                p.inSubmarine = false; p.x = shore.x; p.y = shore.y;
                this.showNotification('🤿 Ви вийшли з мінісубмарини на берег.', 'info');
                return;
            }
            if (this.miniSub?.sub && Math.hypot(p.x - this.miniSub.sub.x, p.y - this.miniSub.sub.y) < 60) {
                p.inSubmarine = true;
                this.showNotification('🛥️ Ви сіли в мінісубмарину! Кисень не витрачається, акули не страшні!', 'success');
                return;
            }

            // Власний корабель
            if (p.inCustomShip) {
                const ts = this.world.tileSize;
                let shore = null;
                for (let radius = 1; radius <= 3 && !shore; radius++) {
                    for (let dy = -radius; dy <= radius && !shore; dy++) for (let dx = -radius; dx <= radius; dx++) {
                        const x = p.x + dx * ts, y = p.y + dy * ts;
                        if (Math.hypot(x - p.x, y - p.y) > 96 || this.world.getTileAtWorld(x, y) < 2) continue;
                        if (this.world.isWalkable(x, y, p.width, p.height, this.buildingSystem, x, y)) { shore = { x, y }; break; }
                    }
                }
                if (!shore) { this.showNotification('Підійдіть ближче до берега, щоб висадитися.', 'warning'); return; }
                p.x = shore.x; p.y = shore.y; p.inCustomShip = false;
                this.showNotification('⛵ Ви зійшли з корабля на берег.', 'info');
                return;
            }
            if (this.customShip?.ship && Math.hypot(p.x - this.customShip.ship.x, p.y - this.customShip.ship.y) < 75) {
                p.inBoat = false;
                p.inCustomShip = true;
                this.showNotification('🚢 Ви за штурвалом власного корабля! [K] — у каюту, [U] — майстерня', 'success');
                return;
            }

            if (this.anomalyZones?.handleInteraction(p)) return;
            return origInteract.call(this);
        };

        const origAttack = Game.prototype.attack;
        Game.prototype.attack = function (aimX, aimY, allowMiss) {
            const p = this.player;
            if (p?.inSubmarine && this.miniSub?.fireTorpedo(aimX, aimY)) return;
            if (p?.inCustomShip && this.customShip?.ship?.modules?.cannon && this.customShip.fireCannon(aimX, aimY)) return;
            return origAttack.call(this, aimX, aimY, allowMiss);
        };

        const origSave = Game.prototype.saveGame;
        Game.prototype.saveGame = function () {
            const saved = origSave.call(this);
            if (!saved || !window.SaveManager) return saved;
            const raw = window.SaveManager.load() || {};
            raw.shipsAndAnomalies = {
                ship: this.customShip?.ship || null,
                onShip: !!(this.player?.inCustomShip || this.customShip?.playerInsideCabin),
                sub: this.miniSub?.sub || null,
                anomalies: this.anomalyZones?.anomalies || [],
                portals: this.anomalyZones?.portals || [],
                buriedArtifacts: this.anomalyZones?.buriedArtifacts || []
            };
            if (raw.shipsAndAnomalies.onShip && raw.shipsAndAnomalies.ship && raw.player) {
                raw.player.x = raw.shipsAndAnomalies.ship.x;
                raw.player.y = raw.shipsAndAnomalies.ship.y;
            }
            return window.SaveManager.rawSave(raw);
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            if (!this.customShip) this.customShip = new CustomShipSystem(this);
            if (!this.miniSub) this.miniSub = new MiniSubmarineSystem(this);
            if (!this.anomalyZones) this.anomalyZones = new AnomalyZoneSystem(this);
            const raw = window.SaveManager?.load();
            if (raw?.shipsAndAnomalies) {
                const sa = raw.shipsAndAnomalies;
                this.customShip.ship = sa.ship || null;
                if (sa.onShip && this.customShip.ship && this.player) {
                    this.player.inCustomShip = true;
                    this.player.x = this.customShip.ship.x; this.player.y = this.customShip.ship.y;
                    this.camera.x = this.player.x; this.camera.y = this.player.y;
                }
                this.miniSub.sub = sa.sub || null;
                if (sa.anomalies?.length) { this.anomalyZones.anomalies = sa.anomalies; this.anomalyZones._initialized = true; }
                if (sa.portals?.length) this.anomalyZones.portals = sa.portals;
                if (sa.buriedArtifacts?.length) this.anomalyZones.buriedArtifacts = sa.buriedArtifacts;
            }
        };
    }

    // Гарячі клавіші: [U] майстерня корабля, [K] каюта, [G] ловля аномалії, [T] кинути камінь у воронку
    window.addEventListener('keydown', (e) => {
        if (!window.game || !window.game.running || window.game.paused) return;
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const code = e.code;
        if (code === 'KeyU') openShipUI();
        else if (code === 'KeyK' && window.game.player?.inCustomShip) window.game.customShip?.enterCabin();
        else if (code === 'KeyG') window.game.anomalyZones?.catchNearestAnomaly(window.game.player);
        else if (code === 'KeyT') window.game.anomalyZones?.dischargeNearestGravity(window.game.player);
    });

    console.log('[ships-and-anomalies.js] Власний корабель, Мінісубмарина, 5 Аномалій, Детектор та Ловець — завантажено ✅');
})();
