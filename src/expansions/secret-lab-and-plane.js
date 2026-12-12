// ============================================================
// secret-lab-and-plane.js
// 8. Таємна лабораторія (Вхід на острові, інтер'єр, синтез ліків/модулів, архів)
// 9. Ремонт літака (4 етапи ремонту, обліт острова або евакуація-перемога)
// ============================================================
(function () {
    'use strict';

    // ─── 1. НОВІ ПРЕДМЕТИ ЛАБОРАТОРІЇ ─────────────────────────
    if (window.ITEM_DB) {
        Object.assign(window.ITEM_DB, {
            'nano_medkit': {
                id: 'nano_medkit', name: 'Нано-аптечка', icon: 'nano_medkit',
                category: 'food', maxStack: 5,
                effects: { health: 80, energy: 20 },
                description: 'Розробка таємної лабораторії. Відновлює +80 HP та лікує хвороби'
            },
            'adrenaline_shot': {
                id: 'adrenaline_shot', name: 'Стимулятор «Адреналін»', icon: 'adrenaline_shot',
                category: 'food', maxStack: 5,
                effects: { energy: 100, hunger: 10 },
                description: 'Миттєво відновлює 100% енергії'
            },
            'plane_repair_kit': {
                id: 'plane_repair_kit', name: 'Авіа-ремкомплект', icon: 'plane_repair_kit',
                category: 'resource', maxStack: 4,
                description: 'Універсальний модуль із лабораторії. Замінює будь-який етап ремонту літака'
            }
        });
    }

    const LAB_LIMITS = { left: 130, right: 570, top: 130, bottom: 430 };
    const LAB_EXIT = { x: 180, y: 380 };
    const LAB_SYNTH = { x: 350, y: 200 };
    const LAB_DOOR = { x: 510, y: 270 };
    const LAB_ARCHIVE = { x: 420, y: 200 };
    const LAB_BACK = { x: 180, y: 270 };
    const labMap = new Image();
    labMap.src = 'assets/maps/secret-lab.png';
    const archiveMap = new Image();
    archiveMap.src = 'assets/maps/secret-lab-archive.png';

    class SecretLabAndPlaneSystem {
        constructor(game) {
            this.game = game;
            const ts = game.tileSize || 32;

            // 8) Таємна лабораторія
            this.labHatch = this._findDrySpot(44 * ts, 72 * ts);
            this.inLab = false;
            this.labRoom = 'synthesis';
            this.labReturn = null;
            this.archiveLooted = false;

            // 9) Ремонт літака
            this.repairedSiteId = null;
            this.planeRepair = {
                hull: false,
                electronics: false,
                engine: false,
                fuel: false,
                completed: false
            };
            this.flying = false;
            this.flightTimer = 0;
            this.flightAngle = 0;

            // Гарантований старий літак на острові, якщо ще немає crashSites
            this._ensureRepairablePlane();
        }

        _findDrySpot(targetX, targetY) {
            const w = this.game.world;
            if (!w || !w.tiles) return { x: targetX, y: targetY };
            const ts = w.tileSize || 32;
            const bx = Math.floor(targetX / ts);
            const by = Math.floor(targetY / ts);
            for (let r = 0; r <= 30; r++) {
                for (let dy = -r; dy <= r; dy++) {
                    for (let dx = -r; dx <= r; dx++) {
                        const tx = bx + dx, ty = by + dy;
                        const t = w.getTile(tx, ty);
                        if (t === 3 || t === 4 || t === 5) {
                            return { x: tx * ts + 16, y: ty * ts + 16 };
                        }
                    }
                }
            }
            return { x: targetX, y: targetY };
        }

        _ensureRepairablePlane() {
            const g = this.game;
            if (!g.world || !g.crashSites) return;
            if (g.crashSites.length > 0) return;
            const spot = this._findDrySpot(74 * (g.tileSize || 32), 68 * (g.tileSize || 32));
            g.crashSites.push({
                id: 'crash_main_repairable',
                x: spot.x,
                y: spot.y,
                looted: false,
                loot: [
                    { id: 'metal_scrap', count: 8 },
                    { id: 'electronics', count: 3 },
                    { id: 'canned_food', count: 2 }
                ],
                salvageHealth: 300,
                maxSalvageHealth: 300,
                salvageLoot: [
                    { id: 'metal_scrap', count: 20 },
                    { id: 'electronics', count: 6 },
                    { id: 'fuel', count: 2 }
                ]
            });
        }

        _getNearestPlane(p, range = 85) {
            return (this.game.crashSites || []).find(s =>
                !window.GameTextures?.isPlaneAirborne(s) &&
                Math.hypot(s.x - p.x, s.y - p.y) <= range
            ) || null;
        }

        update(dt) {
            const p = this.game.player;
            if (!p) return;

            if (!this.game.crashSites?.length) this._ensureRepairablePlane();

            // Обробка руху всередині Таємної лабораторії
            if (this.inLab) {
                const inp = this.game.input;
                const mv = inp ? inp.getMovement() : { x: 0, y: 0 };
                if (mv.x || mv.y) {
                    p.moving = true;
                    p.direction = Math.abs(mv.x) > Math.abs(mv.y) ? (mv.x < 0 ? 1 : 2) : (mv.y < 0 ? 3 : 0);
                    p.x = Math.max(LAB_LIMITS.left, Math.min(LAB_LIMITS.right, p.x + mv.x * p.speed * dt));
                    p.y = Math.max(LAB_LIMITS.top, Math.min(LAB_LIMITS.bottom, p.y + mv.y * p.speed * dt));
                    p.animTimer += dt * 10;
                    if (p.animTimer > 1) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }
                } else {
                    p.moving = false;
                }
                this.game.camera.follow(p.x, p.y, dt);
                window.GameTextures?.advance(dt);
                window.GameTextures?.observePlayer(p);
                if (inp?.wasPressed('e')) this.interactInLab();
                if (inp?.wasPressed('escape')) this.exitLab();
                inp?.update();
                window.updateHUD?.();
                return;
            }

            // Політ / обліт на відремонтованому літаку
            if (this.flying) {
                this.flightTimer -= dt;
                this.flightAngle += dt * 0.9;
                const cx = (this.game.worldWidth * this.game.tileSize) / 2;
                const cy = (this.game.worldHeight * this.game.tileSize) / 2;
                p.x = cx + Math.cos(this.flightAngle) * 520;
                p.y = cy + Math.sin(this.flightAngle) * 520;
                this.game.camera.x = p.x;
                this.game.camera.y = p.y;
                if (this.game.fogOfWar) {
                    this.game.fogOfWar.reveal(p.x, p.y, this.game.tileSize * 5);
                }
                if (this.flightTimer <= 0) {
                    this.flying = false;
                    const site = (this.game.crashSites || []).find(s => s.id === this.repairedSiteId) || this.game.crashSites?.[0];
                    if (site) { p.x = site.x + 40; p.y = site.y + 40; }
                    this.game.showNotification('✈️ Літак успішно приземлився! Карту острова досліджено з висоти!', 'success');
                }
            }
        }

        enterLab() {
            const p = this.game.player;
            if (!p || p.inBoat || this.inLab) return;
            this.labReturn = { x: p.x, y: p.y };
            this.inLab = true;
            this.labRoom = 'synthesis';
            p.x = LAB_EXIT.x + 30;
            p.y = LAB_EXIT.y - 30;
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification('🧪 Ви спустилися в Таємну Лабораторію! Дослідіть термінал та синтезатор.', 'info');
        }

        exitLab() {
            if (!this.inLab) return;
            const p = this.game.player;
            this.inLab = false;
            if (this.labReturn) {
                p.x = this.labReturn.x;
                p.y = this.labReturn.y;
            }
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification('🪜 Ви піднялися з Таємної Лабораторії.', 'info');
        }

        interactInLab() {
            const p = this.game.player;
            if (this.labRoom === 'archive') {
                if (Math.hypot(p.x - LAB_BACK.x, p.y - LAB_BACK.y) < 60) {
                    this.labRoom = 'synthesis'; p.x = LAB_DOOR.x - 65; p.y = LAB_DOOR.y;
                    this.game.camera.x = p.x; this.game.camera.y = p.y;
                    return true;
                }
                if (Math.hypot(p.x - LAB_ARCHIVE.x, p.y - LAB_ARCHIVE.y) < 65) {
                    if (!this.archiveLooted) {
                        this.archiveLooted = true;
                        for (const [id, count] of [['plane_repair_kit', 1], ['electronics', 4], ['nano_medkit', 1]]) {
                            const added = p.inventory?.addItem(id, count) || 0;
                            if (added < count) this.game.world.addDroppedItem(id, count - added, this.labReturn.x, this.labReturn.y);
                        }
                        p.addXP?.(60);
                        this.game.showNotification('💾 Архів досліджено! Здобуто ремкомплект, електроніку та аптечку.', 'success');
                    } else this.game.showNotification('💾 Архів: Проєкт «Аномалія».', 'info');
                    return true;
                }
                return false;
            }
            if (Math.hypot(p.x - LAB_EXIT.x, p.y - LAB_EXIT.y) < 60) {
                this.exitLab(); return true;
            }
            if (Math.hypot(p.x - LAB_SYNTH.x, p.y - LAB_SYNTH.y) < 65) {
                this.openLabModal(); return true;
            }
            if (Math.hypot(p.x - LAB_DOOR.x, p.y - LAB_DOOR.y) < 65) {
                this.labRoom = 'archive'; p.x = LAB_BACK.x + 65; p.y = LAB_BACK.y;
                this.game.camera.x = p.x; this.game.camera.y = p.y;
                this.game.showNotification('💾 Ви увійшли до архівного відділу.', 'info');
                return true;
            }
            return false;
        }

        handleInteraction(p) {
            if (this.inLab) return this.interactInLab();

            // 1) Люк Таємної лабораторії
            if (this.labHatch && Math.hypot(p.x - this.labHatch.x, p.y - this.labHatch.y) < 60) {
                this.enterLab();
                return true;
            }

            // 2) Відремонтований літак -> меню польоту / ремонту
            const plane = this._getNearestPlane(p, 85);
            if (plane && (this.planeRepair.completed || plane.repaired)) {
                this.openPlaneModal(plane);
                return true;
            }

            return false;
        }

        // ── Рендер ─────────────────────────────────────────────
        render(ctx, camera) {
            const p = this.game.player;
            const w = this.game.canvas?.width || window.innerWidth;
            const h = this.game.canvas?.height || window.innerHeight;

            if (this.inLab) {
                ctx.fillStyle = '#090D16';
                ctx.fillRect(0, 0, w, h);

                const tl = camera.worldToScreen(LAB_LIMITS.left - 30, LAB_LIMITS.top - 30);
                const br = camera.worldToScreen(LAB_LIMITS.right + 30, LAB_LIMITS.bottom + 30);
                const roomMap = this.labRoom === 'archive' ? archiveMap : labMap;
                if (roomMap.complete && roomMap.naturalWidth) {
                    ctx.drawImage(roomMap, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
                } else {
                    ctx.fillStyle = '#1E293B'; ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
                }
                ctx.strokeStyle = this.labRoom === 'archive' ? '#38BDF8' : '#10B981';
                ctx.lineWidth = 3; ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
                ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                const marker = (location, color, label) => {
                    const pos = camera.worldToScreen(location.x, location.y);
                    ctx.fillStyle = color; ctx.fillRect(pos.x - 16, pos.y - 10, 32, 20);
                    ctx.fillStyle = '#fff'; ctx.fillText(label, pos.x, pos.y - 16);
                };
                if (this.labRoom === 'synthesis') {
                    marker(LAB_SYNTH, '#065F46', '[E] Синтез-станція');
                    marker(LAB_DOOR, '#1E3A8A', '[E] До архіву');
                    marker(LAB_EXIT, '#78350F', '[E] На острів');
                } else {
                    marker(LAB_ARCHIVE, '#1E3A8A', this.archiveLooted ? 'Архів досліджено' : '[E] Таємний архів');
                    marker(LAB_BACK, '#065F46', '[E] До синтез-станції');
                }

                this.game.player.draw(ctx, camera);
                return;
            }

            // Політ літака над островом
            if (this.flying) {
                const pos = camera.worldToScreen(p.x, p.y);
                ctx.save();
                ctx.translate(pos.x, pos.y);
                ctx.rotate(this.flightAngle + Math.PI / 2);
                ctx.fillStyle = '#E2E8F0';
                ctx.fillRect(-10, -24, 20, 48);
                ctx.fillStyle = '#94A3B8';
                ctx.fillRect(-36, -6, 72, 12);
                ctx.fillRect(-16, 16, 32, 7);
                ctx.fillStyle = '#38BDF8';
                ctx.fillRect(-6, -16, 12, 10);
                ctx.restore();
                return;
            }

            // Люк Таємної лабораторії на острові
            if (this.labHatch && camera.isVisible(this.labHatch.x, this.labHatch.y, 60)) {
                const pos = camera.worldToScreen(this.labHatch.x, this.labHatch.y);
                ctx.save();
                if (window.GameTextures) window.GameTextures.drawBuilding(ctx, 'bunker_hatch', pos.x, pos.y, 64, 56);
                else { ctx.fillStyle = '#334155'; ctx.fillRect(pos.x - 20, pos.y - 16, 40, 32); }
                const near = p && Math.hypot(p.x - this.labHatch.x, p.y - this.labHatch.y) < 60;
                ctx.fillStyle = '#A7F3D0'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(near ? '🧪 [E] Таємна лабораторія' : '🧪 Бункер-лабораторія', pos.x, pos.y - 24);
                ctx.restore();
            }

            // Підказка [R] біля літака для ремонту
            if (p) {
                const plane = this._getNearestPlane(p, 85);
                if (plane) {
                    const pos = camera.worldToScreen(plane.x, plane.y);
                    ctx.save();
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                    ctx.fillRect(pos.x - 95, pos.y - 54, 190, 22);
                    ctx.fillStyle = (this.planeRepair.completed || plane.repaired) ? '#4ADE80' : '#38BDF8';
                    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText(
                        (this.planeRepair.completed || plane.repaired)
                            ? '✈️ [E] Літак готовий! Політ / Евакуація'
                            : '✈️ [R] Меню ремонту літака',
                        pos.x, pos.y - 39
                    );
                    ctx.restore();
                }
            }
        }

        // ── UI: Лабораторія та Ремонт літака ───────────────────
        openLabModal() {
            const modal = ensureModal('modal-secret-lab', '🧪 Таємна Лабораторія — Синтез');
            const body = modal.querySelector('.sl-body');
            const inv = this.game.player?.inventory;
            if (!inv) return;

            const formulas = [
                {
                    id: 'nano_medkit', name: 'Нано-аптечка (+80 HP, лікує хвороби)',
                    req: '2 Ягоди, 1 Електроніка, 1 Вода',
                    cost: [{ id: 'berry', c: 2 }, { id: 'electronics', c: 1 }, { id: 'water', c: 1 }]
                },
                {
                    id: 'adrenaline_shot', name: 'Стимулятор «Адреналін» (+100 Енергії)',
                    req: '2 Гриби, 1 Сірка',
                    cost: [{ id: 'mushroom', c: 2 }, { id: 'sulfur', c: 1 }]
                },
                {
                    id: 'plane_repair_kit', name: 'Авіа-ремкомплект (ремонт літака)',
                    req: '6 Металобрухту, 3 Електроніки, 2 Палива',
                    cost: [{ id: 'metal_scrap', c: 6 }, { id: 'electronics', c: 3 }, { id: 'fuel', c: 2 }]
                }
            ];

            body.innerHTML = '';
            formulas.forEach(f => {
                const can = f.cost.every(x => inv.hasItem(x.id, x.c));
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;background:#1E293B;padding:10px;border-radius:8px;margin-bottom:8px;';
                row.innerHTML = `<div><b style="color:#6EE7B7;">${f.name}</b><br><small style="color:#94A3B8;">${f.req}</small></div>`;
                const btn = document.createElement('button');
                btn.textContent = 'Синтезувати';
                btn.disabled = !can;
                btn.style.cssText = `padding:7px 12px;border:none;border-radius:6px;color:#fff;font-weight:bold;cursor:${can ? 'pointer' : 'default'};background:${can ? '#059669' : '#475569'};`;
                btn.onclick = () => {
                    f.cost.forEach(x => inv.removeItem(x.id, x.c));
                    inv.addItem(f.id, 1);
                    this.game.showNotification(`🧪 Синтезовано: ${f.name}!`, 'success');
                    this.openLabModal();
                };
                row.appendChild(btn);
                body.appendChild(row);
            });
            modal.style.display = 'flex';
        }

        openPlaneModal(plane) {
            const modal = ensureModal('modal-plane-repair', '✈️ Ремонт Літака');
            const body = modal.querySelector('.sl-body');
            const inv = this.game.player?.inventory;
            if (!inv) return;

            this.repairedSiteId = plane.id;
            const pr = this.planeRepair;
            if (plane.repaired) pr.completed = true;

            if (pr.completed) {
                body.innerHTML = `
                    <p style="color:#4ADE80;font-weight:bold;">✅ Усі системи літака повністю відновлено! Борт готовий до зльоту.</p>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <button id="btn-plane-fly" style="padding:10px;background:#0284C7;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">✈️ Обліт острова (розвідка карти на 12с)</button>
                        <button id="btn-plane-escape" style="padding:10px;background:#16A34A;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">🏆 Полетіти додому (Перемога!)</button>
                    </div>
                `;
                body.querySelector('#btn-plane-fly').onclick = () => {
                    modal.style.display = 'none';
                    this.flying = true;
                    this.flightTimer = 12;
                    this.game.showNotification('✈️ ЗЛІТАЄМО! Обліт острова розпочато!', 'success');
                };
                body.querySelector('#btn-plane-escape').onclick = () => {
                    modal.style.display = 'none';
                    const vic = document.getElementById('victory-overlay');
                    const stats = document.getElementById('victory-stats');
                    if (vic) { vic.classList.remove('hidden'); vic.style.display = 'flex'; }
                    if (stats) {
                        const days = this.game.timeSystem ? this.game.timeSystem.day : 1;
                        stats.innerHTML = `<strong>Днів виживання:</strong> ${days}<br><strong>Спосіб порятунку:</strong> Власноруч відремонтований літак! ✈️`;
                    }
                    const btnR = document.getElementById('btn-victory-restart');
                    if (btnR) btnR.onclick = () => location.reload();
                };
                modal.style.display = 'flex';
                return;
            }

            const stages = [
                { key: 'hull', name: '1. Обшивка корпусу', req: '10 Металобрухту (або 1 Авіа-ремкомплект)', cost: [{ id: 'metal_scrap', c: 10 }] },
                { key: 'electronics', name: '2. Авіоніка та скло', req: '5 Електроніки, 2 Скла (або Авіа-ремкомплект)', cost: [{ id: 'electronics', c: 5 }, { id: 'glass_shard', c: 2 }] },
                { key: 'engine', name: '3. Турбодвигун', req: '6 Металобрухту, 2 Електроніки (або Авіа-ремкомплект)', cost: [{ id: 'metal_scrap', c: 6 }, { id: 'electronics', c: 2 }] },
                { key: 'fuel', name: '4. Заправка бака', req: '4 Палива (або 1 Авіа-ремкомплект)', cost: [{ id: 'fuel', c: 4 }] }
            ];

            body.innerHTML = '';
            const hasKit = inv.hasItem('plane_repair_kit', 1);
            stages.forEach(st => {
                const done = pr[st.key];
                const canMat = st.cost.every(x => inv.hasItem(x.id, x.c));
                const can = !done && (canMat || hasKit);
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;background:#1E293B;padding:10px;border-radius:8px;margin-bottom:8px;';
                row.innerHTML = `<div><b>${st.name}</b><br><small style="color:#94A3B8;">${st.req}</small></div>`;
                const btn = document.createElement('button');
                btn.textContent = done ? 'Готово ✅' : (canMat ? 'Полагодити' : (hasKit ? 'Ремкомплект' : 'Не вистачає'));
                btn.disabled = !can;
                btn.style.cssText = `padding:7px 12px;border:none;border-radius:6px;color:#fff;font-weight:bold;cursor:${can ? 'pointer' : 'default'};background:${done ? '#16A34A' : (can ? '#0284C7' : '#475569')};`;
                btn.onclick = () => {
                    if (canMat) st.cost.forEach(x => inv.removeItem(x.id, x.c));
                    else if (hasKit) inv.removeItem('plane_repair_kit', 1);
                    pr[st.key] = true;
                    if (pr.hull && pr.electronics && pr.engine && pr.fuel) {
                        pr.completed = true;
                        plane.repaired = true;
                        this.game.showNotification('✈️ ЛІТАК ПОВНІСТЮ ВІДРЕМОНТОВАНО! Можна летіти!', 'success');
                    } else {
                        this.game.showNotification(`🔧 Етап "${st.name}" завершено!`, 'success');
                    }
                    this.openPlaneModal(plane);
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
                    <button class="sl-close" style="position:absolute;top:10px;right:12px;background:none;border:none;color:#94A3B8;font-size:22px;cursor:pointer;">&times;</button>
                    <h3 style="margin-top:0;color:#34D399;">${title}</h3>
                    <div class="sl-body"></div>
                </div>
            `;
            m.querySelector('.sl-close').onclick = () => { m.style.display = 'none'; };
            document.body.appendChild(m);
        }
        return m;
    }

    // ─── 3. ІНТЕГРАЦІЯ З GAME ────────────────────────────────
    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.secretLabPlane = new SecretLabAndPlaneSystem(this);
        };

        const origCollect = Game.prototype.collectSaveData;
        Game.prototype.collectSaveData = function (data) {
            data = origCollect.call(this, data);
            if (this.secretLabPlane) {
                const s = this.secretLabPlane;
                data.secretLabPlane = {
                    labHatch: s.labHatch,
                    archiveLooted: s.archiveLooted,
                    repairedSiteId: s.repairedSiteId,
                    planeRepair: s.planeRepair
                };
            }
            if (this.secretLabPlane?.inLab && this.secretLabPlane.labReturn) {
                data.player.x = this.secretLabPlane.labReturn.x;
                data.player.y = this.secretLabPlane.labReturn.y;
            }
            return data;
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            this.secretLabPlane = new SecretLabAndPlaneSystem(this);
            const raw = window.SaveManager?.load();
            if (raw?.secretLabPlane) {
                const s = raw.secretLabPlane;
                if (s.labHatch) this.secretLabPlane.labHatch = s.labHatch;
                this.secretLabPlane.archiveLooted = !!s.archiveLooted;
                this.secretLabPlane.repairedSiteId = s.repairedSiteId || null;
                if (s.planeRepair) this.secretLabPlane.planeRepair = { ...this.secretLabPlane.planeRepair, ...s.planeRepair };
            }
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            if (this.secretLabPlane?.inLab) return this.secretLabPlane.update(dt);
            origUpdate.call(this, dt);
            if (this.secretLabPlane) this.secretLabPlane.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            if (this.secretLabPlane?.inLab) return this.secretLabPlane.render(this.ctx, this.camera);
            origRender.call(this);
            if (this.secretLabPlane && this.camera) {
                this.secretLabPlane.render(this.ctx, this.camera);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.secretLabPlane && this.secretLabPlane.handleInteraction(this.player)) return true;
            return origInteract.call(this);
        };
    }

    // Клавіша [R] біля літака відкриває меню ремонту літака (інакше працює радіосканер)
    window.addEventListener('keydown', (e) => {
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if ((e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') && window.game?.secretLabPlane && window.game?.player) {
            const plane = window.game.secretLabPlane._getNearestPlane(window.game.player, 85);
            if (plane) {
                e.stopImmediatePropagation();
                window.game.secretLabPlane.openPlaneModal(plane);
            }
        }
    }, true);

    if (window.drawItemIcon) {
        const origIcon = window.drawItemIcon;
        window.drawItemIcon = function (ctx, itemId, x, y, size) {
            const cx = x + size / 2, cy = y + size / 2, s = size;
            if (itemId === 'nano_medkit' || itemId === 'adrenaline_shot' || itemId === 'plane_repair_kit') {
                ctx.save();
                ctx.fillStyle = itemId === 'nano_medkit' ? '#10B981' : (itemId === 'adrenaline_shot' ? '#F59E0B' : '#0284C7');
                ctx.fillRect(cx - s * 0.24, cy - s * 0.2, s * 0.48, s * 0.4);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(cx - s * 0.05, cy - s * 0.13, s * 0.1, s * 0.26);
                ctx.fillRect(cx - s * 0.13, cy - s * 0.05, s * 0.26, s * 0.1);
                ctx.restore();
                return;
            }
            origIcon.call(this, ctx, itemId, x, y, size);
        };
    }

    console.log('[secret-lab-and-plane.js] Таємна лабораторія та Ремонт літака — завантажено ✅');
})();
