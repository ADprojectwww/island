// ============================================================
// space-and-accessories.js
// 10. Крафт космічної тарілки (НЛО)
// 11. Космос (Астероїди, зорі, планети, видобуток космічних кристалів, повернення на Землю)
// 12. Аксесуари (Крафт, панель екіпірування до 2 слотів, бонуси та візуал на персонажі)
// ============================================================
(function () {
    'use strict';

    // ─── 1. ПРЕДМЕТИ ТА РЕЦЕПТИ ──────────────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'ufo_ship_item': {
                id: 'ufo_ship_item', name: 'Космічна тарілка (НЛО)', icon: 'ufo_ship_item',
                category: 'building', maxStack: 1, placeable: 'ufo_pad',
                description: 'Встановіть на землі й натисніть [E], щоб злетіти в Космос!'
            },
            'space_crystal': {
                id: 'space_crystal', name: 'Космічний кристал', icon: 'space_crystal',
                category: 'resource', maxStack: 20,
                description: 'Рідкісний енергетичний кристал із космічних астероїдів'
            },
            'acc_sunglasses': {
                id: 'acc_sunglasses', name: 'Сонячні окуляри', icon: 'acc_sunglasses',
                category: 'accessory', maxStack: 1,
                description: 'Аксесуар: +12% швидкість руху та стильний вигляд'
            },
            'acc_titanium_amulet': {
                id: 'acc_titanium_amulet', name: 'Амулет титану', icon: 'acc_titanium_amulet',
                category: 'accessory', maxStack: 1,
                description: 'Аксесуар: +40 до макс. HP та поступова регенерація здоров\'я'
            },
            'acc_wing_cape': {
                id: 'acc_wing_cape', name: 'Крилатий плащ', icon: 'acc_wing_cape',
                category: 'accessory', maxStack: 1,
                description: 'Аксесуар: +25% швидкість та поступове відновлення енергії'
            },
            'acc_space_visor': {
                id: 'acc_space_visor', name: 'Космічний візор', icon: 'acc_space_visor',
                category: 'accessory', maxStack: 1,
                description: 'Аксесуар: нескінченний кисень у Космосі та під водою + підсвічування'
            },
            'acc_star_halo': {
                id: 'acc_star_halo', name: 'Зоряний ореол', icon: 'acc_star_halo',
                category: 'accessory', maxStack: 1,
                description: 'Аксесуар: сяє вночі та відновлює психіку'
            }
        });
    }

    if (window.RECIPE_DB) {
        Object.assign(window.RECIPE_DB, {
            'ufo_ship_item': {
                id: 'ufo_ship_item', name: 'Космічна тарілка (НЛО)',
                result: { id: 'ufo_ship_item', count: 1 },
                materials: [
                    { id: 'metal_scrap', count: 16 },
                    { id: 'electronics', count: 10 },
                    { id: 'glass_shard', count: 6 },
                    { id: 'fuel', count: 4 }
                ],
                requires: 'workbench'
            },
            'acc_sunglasses': {
                id: 'acc_sunglasses', name: 'Сонячні окуляри',
                result: { id: 'acc_sunglasses', count: 1 },
                materials: [{ id: 'glass_shard', count: 2 }, { id: 'metal_scrap', count: 2 }],
                requires: 'workbench'
            },
            'acc_titanium_amulet': {
                id: 'acc_titanium_amulet', name: 'Амулет титану',
                result: { id: 'acc_titanium_amulet', count: 1 },
                materials: [{ id: 'metal_scrap', count: 6 }, { id: 'gold_coin', count: 4 }, { id: 'pearl', count: 2 }],
                requires: 'workbench'
            },
            'acc_wing_cape': {
                id: 'acc_wing_cape', name: 'Крилатий плащ',
                result: { id: 'acc_wing_cape', count: 1 },
                materials: [{ id: 'fiber', count: 14 }, { id: 'rope', count: 4 }, { id: 'rare_material', count: 1 }],
                requires: 'workbench'
            },
            'acc_space_visor': {
                id: 'acc_space_visor', name: 'Космічний візор',
                result: { id: 'acc_space_visor', count: 1 },
                materials: [{ id: 'glass_shard', count: 4 }, { id: 'electronics', count: 4 }, { id: 'space_crystal', count: 1 }],
                requires: 'workbench'
            },
            'acc_star_halo': {
                id: 'acc_star_halo', name: 'Зоряний ореол',
                result: { id: 'acc_star_halo', count: 1 },
                materials: [{ id: 'space_crystal', count: 2 }, { id: 'gold_coin', count: 5 }],
                requires: 'workbench'
            }
        });
    }

    if (window.BUILDING_DB) {
        window.BUILDING_DB['ufo_pad'] = {
            id: 'ufo_pad', name: 'Космічна тарілка', width: 56, height: 56,
            passable: false, maxHealth: 400, func: 'space',
            description: 'Натисніть [E], щоб полетіти в Космос!'
        };
    }

    const spaceAtlas = new Image();
    spaceAtlas.src = 'assets/sprites/space-atlas.png';
    function drawSpaceSprite(ctx, cell, x, y, w, h) {
        if (!spaceAtlas.complete || !spaceAtlas.naturalWidth) return false;
        const sw = spaceAtlas.naturalWidth / 2, sh = spaceAtlas.naturalHeight / 2;
        ctx.drawImage(spaceAtlas, (cell % 2) * sw, Math.floor(cell / 2) * sh, sw, sh, x - w / 2, y - h / 2, w, h);
        return true;
    }

    const accessoryAtlas = new Image();
    accessoryAtlas.src = 'assets/sprites/accessories-atlas.png';
    const accessoryCells = { acc_sunglasses: 0, acc_titanium_amulet: 1, acc_wing_cape: 2, acc_space_visor: 3, acc_star_halo: 4 };
    function drawAccessoryIcon(ctx, id, x, y, size) {
        const cell = accessoryCells[id];
        if (cell === undefined || !accessoryAtlas.complete || !accessoryAtlas.naturalWidth) return false;
        const sw = accessoryAtlas.naturalWidth / 3, sh = accessoryAtlas.naturalHeight / 2;
        ctx.drawImage(accessoryAtlas, (cell % 3) * sw, Math.floor(cell / 3) * sh, sw, sh, x, y, size, size);
        return true;
    }

    const SPACE_LIMITS = { left: 100, right: 1500, top: 100, bottom: 1100 };
    const SPACE_PORTAL = { x: 800, y: 600 };

    // ─── 2. СИСТЕМА КОСМОСУ ТА АКСЕСУАРІВ ────────────────────
    class SpaceAndAccessoriesSystem {
        constructor(game) {
            this.game = game;

            // 11) Космос
            this.inSpace = false;
            this.spaceReturn = null;
            this.spaceOxygen = 100;
            this.elapsed = 0;
            this.laserCooldown = 0;
            this.lasers = []; // [{ x, y, vx, vy, life }]
            this.stars = Array.from({ length: 140 }, () => ({
                x: Math.random() * 1600,
                y: Math.random() * 1200,
                r: 0.8 + Math.random() * 2.2,
                twinkle: Math.random() * Math.PI * 2
            }));
            this.asteroids = [];
            this._spawnAsteroids();

            // 12) Аксесуари (до 2 слотів одночасно)
            this.equippedAccessories = []; // ['acc_sunglasses', ...]
            this._appliedMaxHpBonus = 0;
        }

        _spawnAsteroids() {
            this.asteroids = [];
            for (let i = 0; i < 18; i++) {
                const ang = Math.random() * Math.PI * 2;
                const dist = 160 + Math.random() * 440;
                this.asteroids.push({
                    x: Math.max(SPACE_LIMITS.left + 40, Math.min(SPACE_LIMITS.right - 40, SPACE_PORTAL.x + Math.cos(ang) * dist)),
                    y: Math.max(SPACE_LIMITS.top + 40, Math.min(SPACE_LIMITS.bottom - 40, SPACE_PORTAL.y + Math.sin(ang) * dist)),
                    r: 18 + Math.random() * 18,
                    hp: 60,
                    maxHp: 60,
                    rot: Math.random() * Math.PI * 2
                });
            }
        }

        hasAccessory(id) {
            return this.equippedAccessories.includes(id);
        }

        update(dt) {
            const p = this.game.player;
            if (!p) return;

            // Бонуси аксесуарів
            this.elapsed += dt;
            this.equippedAccessories = this.equippedAccessories.filter(id => p.inventory?.hasItem(id, 1));
            this._applyAccessoryBonuses(dt, p);

            if (!this.inSpace) return;

            // Рух на космічній тарілці у Космосі
            const inp = this.game.input;
            inp?.updateMouseWorld(this.game.camera);
            this.laserCooldown = Math.max(0, this.laserCooldown - dt);
            const mv = inp ? inp.getMovement() : { x: 0, y: 0 };
            const ufoSpeed = 240;
            if (mv.x || mv.y) {
                p.moving = true;
                p.x = Math.max(SPACE_LIMITS.left, Math.min(SPACE_LIMITS.right, p.x + mv.x * ufoSpeed * dt));
                p.y = Math.max(SPACE_LIMITS.top, Math.min(SPACE_LIMITS.bottom, p.y + mv.y * ufoSpeed * dt));
            } else {
                p.moving = false;
            }

            // Кисень у космосі (Космічний візор дає нескінченний кисень)
            if (this.hasAccessory('acc_space_visor')) {
                this.spaceOxygen = 100;
            } else {
                this.spaceOxygen = Math.max(0, this.spaceOxygen - dt * 1.4);
                if (this.spaceOxygen <= 0 && Math.random() < dt * 1.5) {
                    p.health = Math.max(0, p.health - 5);
                    this.game.showNotification('⚠️ Закінчується кисень у Космосі! Поверніться на Землю або вдягніть Космічний візор!', 'danger');
                    if (p.health <= 0) { this.exitSpace(); return; }
                }
            }

            // Лазер тарілки по астероїдах ([F] або клік)
            if ((inp?.wasPressed('f') || inp?.wasPressed(' ') || inp?.clicked || inp?.shotClicked) && this.laserCooldown <= 0) {
                this.laserCooldown = 0.26;
                inp.shotClicked = false;
                const ang = inp?.mouseX !== undefined
                    ? Math.atan2(inp.mouseWorldY - p.y, inp.mouseWorldX - p.x)
                    : 0;
                this.lasers.push({
                    x: p.x + Math.cos(ang) * 24,
                    y: p.y + Math.sin(ang) * 24,
                    vx: Math.cos(ang) * 520,
                    vy: Math.sin(ang) * 520,
                    life: 1.0
                });
            }

            for (let i = this.lasers.length - 1; i >= 0; i--) {
                const l = this.lasers[i];
                l.x += l.vx * dt;
                l.y += l.vy * dt;
                l.life -= dt;
                let hit = false;
                for (let j = this.asteroids.length - 1; j >= 0; j--) {
                    const ast = this.asteroids[j];
                    if (Math.hypot(ast.x - l.x, ast.y - l.y) < ast.r + 6) {
                        ast.hp -= 25;
                        hit = true;
                        if (ast.hp <= 0) {
                            this.asteroids.splice(j, 1);
                            this._giveLoot('space_crystal', 1 + (Math.random() < 0.4 ? 1 : 0));
                            this._giveLoot('metal_scrap', 2);
                            if (Math.random() < 0.35) this._giveLoot('gold_coin', 2);
                            p.addXP?.(35);
                            this.game.showNotification('💎 Астероїд зруйновано! Отримано Космічний кристал!', 'success');
                        }
                        break;
                    }
                }
                if (hit || l.life <= 0) this.lasers.splice(i, 1);
            }

            if (this.asteroids.length === 0) this._spawnAsteroids();

            if (inp?.wasPressed('e')) {
                if (Math.hypot(p.x - SPACE_PORTAL.x, p.y - SPACE_PORTAL.y) < 95) {
                    this.exitSpace();
                } else {
                    const nearAst = this.asteroids.find(a => Math.hypot(a.x - p.x, a.y - p.y) < a.r + 45);
                    if (nearAst) {
                        nearAst.hp -= 35;
                        if (nearAst.hp <= 0) {
                            this.asteroids.splice(this.asteroids.indexOf(nearAst), 1);
                            this._giveLoot('space_crystal', 1);
                            this._giveLoot('metal_scrap', 2);
                            this.game.showNotification('💎 Зібрано Космічний кристал!', 'success');
                        }
                    }
                }
            }
            if (inp?.wasPressed('escape')) this.exitSpace();

            this.game.camera.follow(p.x, p.y, dt);
            inp?.update();
            window.updateHUD?.();
        }

        _giveLoot(id, count) {
            const added = this.game.player.inventory?.addItem(id, count) || 0;
            if (added < count && this.spaceReturn) {
                this.game.world.addDroppedItem(id, count - added, this.spaceReturn.x, this.spaceReturn.y);
                this.game.showNotification('Інвентар повний: здобич залишено біля місця запуску.', 'warning');
            }
        }

        _applyAccessoryBonuses(dt, p) {
            // 1) Бонус до maxHealth від Амулета титану
            const wantHpBonus = this.hasAccessory('acc_titanium_amulet') ? 40 : 0;
            if (wantHpBonus !== this._appliedMaxHpBonus) {
                p.maxHealth += (wantHpBonus - this._appliedMaxHpBonus);
                p.health = Math.min(p.maxHealth, p.health + Math.max(0, wantHpBonus - this._appliedMaxHpBonus));
                this._appliedMaxHpBonus = wantHpBonus;
            }
            if (this.hasAccessory('acc_titanium_amulet')) {
                p.health = Math.min(p.maxHealth, p.health + 0.45 * dt);
            }

            // 2) Крилатий плащ — регенерація енергії
            if (this.hasAccessory('acc_wing_cape')) {
                p.energy = Math.min(p.maxEnergy, p.energy + 1.1 * dt);
            }

            // 3) Зоряний ореол — регенерація психіки
            if (this.hasAccessory('acc_star_halo') && this.game.megaSystem) {
                this.game.megaSystem.sanity = Math.min(this.game.megaSystem.maxSanity, this.game.megaSystem.sanity + 0.8 * dt);
            }

            // 4) Бонус швидкості (окуляри + плащ)
            let speedMult = 1;
            if (this.hasAccessory('acc_sunglasses')) speedMult += 0.12;
            if (this.hasAccessory('acc_wing_cape')) speedMult += 0.25;
            if (!p.inBoat && !p.inBuggy && !this.inSpace) {
                const baseSpeed = p.inventory?.hasItem('speed_amulet', 1) ? 170 : 120;
                p.speed = Math.round(baseSpeed * speedMult);
            }
        }

        enterSpace() {
            const p = this.game.player;
            if (!p || this.inSpace) return;
            this.spaceReturn = { x: p.x, y: p.y };
            this.inSpace = true;
            this.lasers = [];
            this.spaceOxygen = 100;
            p.x = SPACE_PORTAL.x;
            p.y = SPACE_PORTAL.y + 70;
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification('🛸 ВИ ПОЛЕТІЛИ В КОСМОС! Стріляйте лазером [F/ЛКМ] по астероїдах, щоб добути Космічні кристали!', 'success');
        }

        exitSpace() {
            if (!this.inSpace) return;
            const p = this.game.player;
            this.inSpace = false;
            if (this.spaceReturn) {
                p.x = this.spaceReturn.x;
                p.y = this.spaceReturn.y;
            }
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification('🌍 Ви успішно приземлилися назад на острів!', 'info');
        }

        handleInteraction(p) {
            if (this.inSpace) return true;
            const ufo = this.game.buildingSystem?.buildings?.find(b => b.type === 'ufo_pad' && Math.hypot(b.x - p.x, b.y - p.y) < 75);
            if (ufo) {
                this.enterSpace();
                return true;
            }
            return false;
        }

        render(ctx, camera) {
            const p = this.game.player;
            const w = this.game.canvas?.width || window.innerWidth;
            const h = this.game.canvas?.height || window.innerHeight;

            if (this.inSpace) {
                // Космічний фон
                const grad = ctx.createLinearGradient(0, 0, 0, h);
                grad.addColorStop(0, '#020617');
                grad.addColorStop(0.5, '#0F172A');
                grad.addColorStop(1, '#1E1B4B');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, w, h);

                // Зорі
                const t = this.elapsed * 2;
                for (const st of this.stars) {
                    const pos = camera.worldToScreen(st.x, st.y);
                    if (pos.x < -10 || pos.x > w + 10 || pos.y < -10 || pos.y > h + 10) continue;
                    ctx.fillStyle = `rgba(248, 250, 252, ${0.45 + Math.sin(t + st.twinkle) * 0.4})`;
                    ctx.beginPath(); ctx.arc(pos.x, pos.y, st.r, 0, Math.PI * 2); ctx.fill();
                }

                // Далека планета (Земля / Місяць)
                const earthPos = camera.worldToScreen(SPACE_PORTAL.x, SPACE_PORTAL.y);
                ctx.save();
                if (!drawSpaceSprite(ctx, 2, earthPos.x, earthPos.y, 120, 120)) {
                ctx.fillStyle = '#0284C7';
                ctx.beginPath(); ctx.arc(earthPos.x, earthPos.y, 44, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#22C55E';
                ctx.beginPath(); ctx.arc(earthPos.x - 10, earthPos.y - 8, 16, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(earthPos.x + 14, earthPos.y + 10, 12, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(earthPos.x, earthPos.y, 50, 0, Math.PI * 2); ctx.stroke();
                }
                ctx.fillStyle = '#E0F2FE'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🌍 [E] Повернутися на острів', earthPos.x, earthPos.y - 58);
                ctx.restore();

                // Астероїди
                for (const ast of this.asteroids) {
                    if (!camera.isVisible(ast.x, ast.y, 60)) continue;
                    const pos = camera.worldToScreen(ast.x, ast.y);
                    ctx.save();
                    ctx.translate(pos.x, pos.y);
                    ctx.rotate(ast.rot + this.elapsed * 0.12);
                    if (!drawSpaceSprite(ctx, 1, 0, 0, ast.r * 2.8, ast.r * 2.8)) {
                    ctx.translate(-pos.x, -pos.y);
                    ctx.fillStyle = '#475569';
                    ctx.beginPath(); ctx.arc(pos.x, pos.y, ast.r, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#A855F7'; ctx.lineWidth = 2; ctx.stroke();
                    ctx.fillStyle = '#38BDF8';
                    ctx.beginPath(); ctx.arc(pos.x - 4, pos.y - 4, ast.r * 0.28, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.restore();
                }

                // Лазерні постріли
                for (const l of this.lasers) {
                    const pos = camera.worldToScreen(l.x, l.y);
                    ctx.fillStyle = '#22D3EE';
                    ctx.beginPath(); ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2); ctx.fill();
                }

                // Космічна тарілка гравця
                const ufoPos = camera.worldToScreen(p.x, p.y);
                ctx.save();
                const bob = Math.sin(this.elapsed * 3) * 3;
                if (!drawSpaceSprite(ctx, 0, ufoPos.x, ufoPos.y + bob, 90, 90)) {
                ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
                ctx.beginPath(); ctx.ellipse(ufoPos.x, ufoPos.y + 6, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#94A3B8';
                ctx.beginPath(); ctx.ellipse(ufoPos.x, ufoPos.y + 2, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#38BDF8';
                ctx.beginPath(); ctx.arc(ufoPos.x, ufoPos.y - 4, 11, Math.PI, 0); ctx.fill();
                }
                ctx.restore();

                // HUD кисню в космосі
                ctx.save();
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(w / 2 - 130, 56, 260, 26);
                ctx.fillStyle = this.spaceOxygen < 30 ? '#EF4444' : '#38BDF8';
                ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(`🛸 КОСМОС | Кисень: ${Math.round(this.spaceOxygen)}% | [F/ЛКМ] Лазер`, w / 2, 73);
                ctx.restore();
                return;
            }

            // Візуал аксесуарів на персонажі
            if (p && !p.inBoat && !p.inBuggy) {
                const pos = camera.worldToScreen(p.x, p.y);
                if (this.hasAccessory('acc_wing_cape')) {
                    ctx.save();
                    ctx.fillStyle = '#0284C7';
                    ctx.beginPath();
                    ctx.moveTo(pos.x - 10, pos.y - 4);
                    ctx.lineTo(pos.x - 18, pos.y + 14);
                    ctx.lineTo(pos.x + 18, pos.y + 14);
                    ctx.lineTo(pos.x + 10, pos.y - 4);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }
                if (this.hasAccessory('acc_sunglasses')) {
                    ctx.save();
                    ctx.fillStyle = '#0F172A';
                    ctx.fillRect(pos.x - 7, pos.y - 14, 6, 3);
                    ctx.fillRect(pos.x + 1, pos.y - 14, 6, 3);
                    ctx.restore();
                }
                if (this.hasAccessory('acc_space_visor')) {
                    ctx.save();
                    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2;
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
                    ctx.beginPath(); ctx.arc(pos.x, pos.y - 12, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.restore();
                }
                if (this.hasAccessory('acc_star_halo')) {
                    ctx.save();
                    ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 27, 10, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                }
            }
        }

        // ── UI Панель Аксесуарів ───────────────────────────────
        openAccessoriesModal() {
            const modal = ensureModal('modal-accessories', '💍 Аксесуари (до 2 слотів)');
            const body = modal.querySelector('.sa-body');
            const inv = this.game.player?.inventory;
            if (!inv) return;

            const allAcc = ['acc_sunglasses', 'acc_titanium_amulet', 'acc_wing_cape', 'acc_space_visor', 'acc_star_halo'];
            body.innerHTML = `<p style="color:#CBD5E1;font-size:13px;margin-top:0;">Одягнено: <b>${this.equippedAccessories.length}/2</b>. Скрафтіть аксесуари на верстаку!</p>`;

            allAcc.forEach(id => {
                const def = window.ITEM_DB[id];
                const owned = inv.hasItem(id, 1);
                const equipped = this.hasAccessory(id);
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;background:#1E293B;padding:10px;border-radius:8px;margin-bottom:8px;';
                row.innerHTML = `<div><b style="color:${equipped ? '#4ADE80' : '#F8FAFC'};">${def.name}</b><br><small style="color:#94A3B8;">${def.description}</small></div>`;
                const btn = document.createElement('button');
                btn.textContent = equipped ? 'Зняти' : (owned ? 'Одягти' : 'Немає');
                btn.disabled = !owned && !equipped;
                btn.style.cssText = `padding:7px 12px;border:none;border-radius:6px;color:#fff;font-weight:bold;cursor:${(owned || equipped) ? 'pointer' : 'default'};background:${equipped ? '#DC2626' : (owned ? '#0284C7' : '#475569')};`;
                btn.onclick = () => {
                    if (equipped) {
                        this.equippedAccessories = this.equippedAccessories.filter(x => x !== id);
                    } else {
                        if (this.equippedAccessories.length >= 2) {
                            this.game.showNotification('Можна одягти максимум 2 аксесуари!', 'warning');
                            return;
                        }
                        this.equippedAccessories.push(id);
                    }
                    this.openAccessoriesModal();
                };
                row.appendChild(btn);
                body.appendChild(row);
            });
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
                <div style="background:#0F172A;border:2px solid #334155;border-radius:14px;padding:20px;width:440px;max-width:92vw;color:#F8FAFC;font-family:system-ui,sans-serif;position:relative;">
                    <button class="sa-close" style="position:absolute;top:10px;right:12px;background:none;border:none;color:#94A3B8;font-size:22px;cursor:pointer;">&times;</button>
                    <h3 style="margin-top:0;color:#38BDF8;">${title}</h3>
                    <div class="sa-body"></div>
                </div>
            `;
            m.querySelector('.sa-close').onclick = () => { m.style.display = 'none'; };
            document.body.appendChild(m);
        }
        return m;
    }

    // ─── 3. ІНТЕГРАЦІЯ З GAME ────────────────────────────────
    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.spaceAcc = new SpaceAndAccessoriesSystem(this);
        };

        const origCollect = Game.prototype.collectSaveData;
        Game.prototype.collectSaveData = function (data) {
            data = origCollect.call(this, data);
            if (this.spaceAcc) {
                data.spaceAcc = {
                    equippedAccessories: this.spaceAcc.equippedAccessories,
                    appliedMaxHpBonus: this.spaceAcc._appliedMaxHpBonus
                };
            }
            if (this.spaceAcc?.inSpace && this.spaceAcc.spaceReturn) {
                data.player.x = this.spaceAcc.spaceReturn.x;
                data.player.y = this.spaceAcc.spaceReturn.y;
            }
            return data;
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            this.spaceAcc = new SpaceAndAccessoriesSystem(this);
            const raw = window.SaveManager?.load();
            if (raw?.spaceAcc?.equippedAccessories) {
                this.spaceAcc.equippedAccessories = raw.spaceAcc.equippedAccessories.filter(id => window.ITEM_DB[id]?.category === 'accessory' && this.player.inventory.hasItem(id, 1)).slice(0, 2);
                this.spaceAcc._appliedMaxHpBonus = raw.spaceAcc.appliedMaxHpBonus ?? (raw.spaceAcc.equippedAccessories.includes('acc_titanium_amulet') ? 40 : 0);
            }
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            if (this.spaceAcc?.inSpace) {
                window.GameTextures?.advance(dt);
                return this.spaceAcc.update(dt);
            }
            origUpdate.call(this, dt);
            if (this.spaceAcc) this.spaceAcc.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            if (this.spaceAcc?.inSpace) return this.spaceAcc.render(this.ctx, this.camera);
            origRender.call(this);
            if (this.spaceAcc && this.camera) {
                this.spaceAcc.render(this.ctx, this.camera);
            }
        };

        const origDrawBuilding = Game.prototype.drawBuilding;
        Game.prototype.drawBuilding = function (building, pos, def) {
            if (building.type !== 'ufo_pad') return origDrawBuilding.call(this, building, pos, def);
            const t = this.spaceAcc?.elapsed || 0;
            this.ctx.save();
            if (!drawSpaceSprite(this.ctx, 0, pos.x, pos.y + Math.sin(t * 2) * 2, 88, 88)) {
                this.ctx.fillStyle = '#94a3b8';
                this.ctx.beginPath(); this.ctx.ellipse(pos.x, pos.y, 28, 11, 0, 0, Math.PI * 2); this.ctx.fill();
                this.ctx.fillStyle = '#38bdf8';
                this.ctx.beginPath(); this.ctx.arc(pos.x, pos.y - 6, 12, Math.PI, 0); this.ctx.fill();
            }
            if (Math.hypot(this.player.x - building.x, this.player.y - building.y) < 75) {
                this.ctx.fillStyle = '#e0f2fe'; this.ctx.font = 'bold 11px sans-serif'; this.ctx.textAlign = 'center';
                this.ctx.fillText('[E] Летіти в космос', pos.x, pos.y - 36);
            }
            this.ctx.restore();
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.spaceAcc && this.spaceAcc.handleInteraction(this.player)) return true;
            return origInteract.call(this);
        };
    }

    window.addEventListener('DOMContentLoaded', () => {
        const sideBtns = document.querySelector('.side-buttons');
        if (sideBtns && !document.getElementById('btn-toggle-accessories')) {
            const b = document.createElement('button');
            b.className = 'side-btn';
            b.id = 'btn-toggle-accessories';
            b.title = 'Аксесуари';
            b.textContent = '💍';
            b.onclick = () => window.game?.spaceAcc?.openAccessoriesModal();
            sideBtns.appendChild(b);
        }
    });

    if (window.drawItemIcon) {
        const origIcon = window.drawItemIcon;
        window.drawItemIcon = function (ctx, itemId, x, y, size) {
            const cx = x + size / 2, cy = y + size / 2, s = size;
            if (drawAccessoryIcon(ctx, itemId, x, y, size)) return;
            if (itemId === 'ufo_ship_item' && drawSpaceSprite(ctx, 0, cx, cy, size, size)) return;
            if (itemId === 'space_crystal' && drawSpaceSprite(ctx, 3, cx, cy, size, size)) return;
            if (itemId === 'ufo_ship_item') {
                ctx.save();
                ctx.fillStyle = '#94A3B8'; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.05, s * 0.34, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(cx, cy - s * 0.02, s * 0.16, Math.PI, 0); ctx.fill();
                ctx.restore();
                return;
            }
            if (itemId === 'space_crystal') {
                ctx.save();
                ctx.fillStyle = '#22D3EE';
                ctx.beginPath();
                ctx.moveTo(cx, cy - s * 0.3); ctx.lineTo(cx + s * 0.2, cy); ctx.lineTo(cx, cy + s * 0.3); ctx.lineTo(cx - s * 0.2, cy);
                ctx.closePath(); ctx.fill();
                ctx.restore();
                return;
            }
            if (itemId && itemId.startsWith('acc_')) {
                ctx.save();
                ctx.fillStyle = itemId === 'acc_wing_cape' ? '#0284C7' : (itemId === 'acc_star_halo' ? '#FDE047' : '#A855F7');
                ctx.beginPath(); ctx.arc(cx, cy, s * 0.24, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
                ctx.restore();
                return;
            }
            origIcon.call(this, ctx, itemId, x, y, size);
        };
    }

    console.log('[space-and-accessories.js] Космічна тарілка, Космос та Аксесуари — завантажено ✅');
})();
