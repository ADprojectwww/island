// ============================================================
// caves-quests-rescue.js
// 13. Завдання від піратів (коли гравець став піратом)
// 14. Більше печер (4 унікальні печери на острові з жилами руди, кажанами та скринями)
// 15. Порятунок людей або піратів (зустрічі на острові, вибір допомоги та нагороди)
// ============================================================
(function () {
    'use strict';

    const CAVE_TYPES = [
        { id: 'iron_cave', name: 'Залізна штольня', color: '#94A3B8', tx: 52, ty: 38, ore: 'metal_scrap', bonus: 'stone' },
        { id: 'crystal_cave', name: 'Кришталева печера', color: '#38BDF8', tx: 76, ty: 48, ore: 'rare_material', bonus: 'pearl' },
        { id: 'smuggler_cave', name: 'Печера контрабандистів', color: '#FACC15', tx: 36, ty: 60, ore: 'gold_coin', bonus: 'ammo' },
        { id: 'sulfur_cave', name: 'Сірчаний грот', color: '#F97316', tx: 66, ty: 78, ore: 'sulfur', bonus: 'gunpowder' }
    ];

    const PIRATE_QUESTS = [
        {
            id: 'pq_rum_food',
            title: 'Провізія для команди',
            desc: 'Збери 5 Ягід та 2 Риби (або Консерви) для піратського камбуза.',
            check: (inv) => inv.hasItem('berry', 5) && (inv.hasItem('fish', 2) || inv.hasItem('canned_food', 1)),
            consume: (inv) => {
                inv.removeItem('berry', 5);
                if (inv.hasItem('fish', 2)) inv.removeItem('fish', 2);
                else inv.removeItem('canned_food', 1);
            },
            reward: [{ id: 'gold_coin', count: 6 }, { id: 'ammo', count: 10 }]
        },
        {
            id: 'pq_powder',
            title: 'Порох для гармат',
            desc: 'Принеси 3 Пороху та 5 Металобрухту, щоб зарядити корабельні гармати.',
            check: (inv) => inv.hasItem('gunpowder', 3) && inv.hasItem('metal_scrap', 5),
            consume: (inv) => {
                inv.removeItem('gunpowder', 3);
                inv.removeItem('metal_scrap', 5);
            },
            reward: [{ id: 'gold_coin', count: 8 }, { id: 'grenade', count: 2 }]
        },
        {
            id: 'pq_pearls',
            title: 'Скарб морського дна',
            desc: 'Знайди та принеси 3 Перлини капітану піратського братства.',
            check: (inv) => inv.hasItem('pearl', 3),
            consume: (inv) => inv.removeItem('pearl', 3),
            reward: [{ id: 'gold_coin', count: 12 }, { id: 'rare_material', count: 2 }]
        }
    ];

    const CAVE_LIMITS = { left: 120, right: 620, top: 120, bottom: 440 };
    const CAVE_EXIT = { x: 170, y: 390 };
    const caveFloor = new Image();
    caveFloor.src = 'assets/maps/cave-interior.png';
    const caveOreAtlas = new Image();
    caveOreAtlas.src = 'assets/sprites/cave-ore-atlas.png';
    const cavePropsAtlas = new Image();
    cavePropsAtlas.src = 'assets/sprites/cave-props-atlas.png';
    const oreCells = { iron_cave: 0, crystal_cave: 1, smuggler_cave: 2, sulfur_cave: 3 };
    function drawCell(ctx, image, cell, x, y, width, height) {
        if (!image.complete || !image.naturalWidth) return false;
        const sw = image.naturalWidth / 2, sh = image.naturalHeight / 2;
        ctx.drawImage(image, (cell % 2) * sw, Math.floor(cell / 2) * sh, sw, sh, x - width / 2, y - height / 2, width, height);
        return true;
    }

    class CavesQuestsRescueSystem {
        constructor(game) {
            this.game = game;

            // 13) Піратські завдання
            this.activePirateQuestIdx = 0;
            this.completedPirateQuests = 0;
            this.pirateGiver = this._findDrySpot(68 * (game.tileSize || 32), 86 * (game.tileSize || 32));

            // 14) 4 Печери на острові
            this.caves = CAVE_TYPES.map(ct => {
                const pos = this._findDrySpot(ct.tx * (game.tileSize || 32), ct.ty * (game.tileSize || 32));
                return {
                    id: ct.id,
                    name: ct.name,
                    color: ct.color,
                    ore: ct.ore,
                    bonus: ct.bonus,
                    x: pos.x,
                    y: pos.y,
                    veins: [
                        { x: 320, y: 200, mined: false },
                        { x: 460, y: 230, mined: false },
                        { x: 540, y: 340, mined: false }
                    ],
                    chestOpened: false
                };
            });
            this.activeCave = null;
            this.caveReturn = null;
            this.caveBats = [];

            // 15) Порятунок людей або піратів
            this.rescues = []; // [{ id, kind: 'person'|'pirate', name, x, y, rescued }]
            this.rescueSpawnCd = 45;
            this.rescuedPeopleCount = 0;
            this.rescuedPiratesCount = 0;
            this._spawnInitialRescues();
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

        _spawnInitialRescues() {
            const w = this.game.world;
            if (!w || !w.tiles) return;
            const ts = w.tileSize || 32;
            const seeds = [
                { kind: 'person', name: 'Постраждалий Максим', tx: 46, ty: 52 },
                { kind: 'pirate', name: 'Поранений пірат Джек', tx: 76, ty: 66 },
                { kind: 'person', name: 'Виживальниця Анна', tx: 58, ty: 74 },
                { kind: 'pirate', name: 'Матрос Боббі', tx: 40, ty: 44 }
            ];
            this.rescues = seeds.map((s, idx) => {
                const pos = this._findDrySpot(s.tx * ts, s.ty * ts);
                return { id: 'resc_' + idx, kind: s.kind, name: s.name, x: pos.x, y: pos.y, rescued: false };
            });
        }

        update(dt) {
            const p = this.game.player;
            if (!p) return;

            if (this.activeCave) {
                const inp = this.game.input;
                const mv = inp ? inp.getMovement() : { x: 0, y: 0 };
                if (mv.x || mv.y) {
                    p.moving = true;
                    p.direction = Math.abs(mv.x) > Math.abs(mv.y) ? (mv.x < 0 ? 1 : 2) : (mv.y < 0 ? 3 : 0);
                    p.x = Math.max(CAVE_LIMITS.left, Math.min(CAVE_LIMITS.right, p.x + mv.x * p.speed * dt));
                    p.y = Math.max(CAVE_LIMITS.top, Math.min(CAVE_LIMITS.bottom, p.y + mv.y * p.speed * dt));
                    p.animTimer += dt * 10;
                    if (p.animTimer > 1) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }
                } else {
                    p.moving = false;
                }

                // Кажани в печері
                for (const b of this.caveBats) {
                    b.x += b.vx * dt;
                    b.y += b.vy * dt;
                    if (b.x < CAVE_LIMITS.left || b.x > CAVE_LIMITS.right) b.vx *= -1;
                    if (b.y < CAVE_LIMITS.top || b.y > CAVE_LIMITS.bottom) b.vy *= -1;
                }

                this.game.camera.follow(p.x, p.y, dt);
                window.GameTextures?.advance(dt);
                window.GameTextures?.observePlayer(p);
                if (inp?.wasPressed('e')) this.interactInCave();
                if (inp?.wasPressed('escape')) this.exitCave();
                inp?.update();
                window.updateHUD?.();
                return;
            }

            // Періодично з'являються нові люди/пірати, яких треба врятувати
            this.rescueSpawnCd -= dt;
            if (this.rescueSpawnCd <= 0) {
                this.rescueSpawnCd = 140;
                const activeCount = this.rescues.filter(r => !r.rescued).length;
                if (activeCount < 4 && this.game.world) {
                    const ts = this.game.tileSize || 32;
                    const kind = Math.random() < 0.5 ? 'person' : 'pirate';
                    const pos = this._findDrySpot((35 + Math.random() * 50) * ts, (35 + Math.random() * 50) * ts);
                    this.rescues.push({
                        id: 'resc_' + Date.now(),
                        kind,
                        name: kind === 'person' ? 'Загублений пасажир' : 'Поранений пірат',
                        x: pos.x, y: pos.y, rescued: false
                    });
                }
            }
        }

        enterCave(cave) {
            const p = this.game.player;
            if (!p || p.inBoat || this.activeCave) return;
            this.caveReturn = { x: p.x, y: p.y };
            this.activeCave = cave;
            p.x = CAVE_EXIT.x + 30;
            p.y = CAVE_EXIT.y - 30;
            this.caveBats = [
                { x: 300, y: 240, vx: 65, vy: 40 },
                { x: 480, y: 280, vx: -55, vy: 50 }
            ];
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification(`🕳️ Ви увійшли в "${cave.name}"! Добувайте руду та шукайте скарби ([E]).`, 'info');
        }

        exitCave() {
            if (!this.activeCave) return;
            const p = this.game.player;
            this.activeCave = null;
            if (this.caveReturn) {
                p.x = this.caveReturn.x;
                p.y = this.caveReturn.y;
            }
            this.game.camera.x = p.x;
            this.game.camera.y = p.y;
            this.game.showNotification('🪜 Ви вийшли з печери на поверхню.', 'info');
        }

        giveCaveLoot(id, count) {
            const added = this.game.player.inventory?.addItem(id, count) || 0;
            if (added < count && this.caveReturn) {
                this.game.world.addDroppedItem(id, count - added, this.caveReturn.x, this.caveReturn.y);
                this.game.showNotification('Інвентар повний: решту здобичі залишено біля входу до печери.', 'warning');
            }
        }

        interactInCave() {
            const p = this.game.player;
            const c = this.activeCave;
            if (!c) return false;

            if (Math.hypot(p.x - CAVE_EXIT.x, p.y - CAVE_EXIT.y) < 60) {
                this.exitCave();
                return true;
            }
            const vein = c.veins.find(v => !v.mined && Math.hypot(p.x - v.x, p.y - v.y) < 55);
            if (vein) {
                vein.mined = true;
                this.giveCaveLoot(c.ore, 2 + Math.floor(Math.random() * 2));
                this.giveCaveLoot('stone', 2);
                p.addXP?.(20);
                if (window.soundSystem) window.soundSystem.playMine();
                this.game.showNotification(`⛏️ Ви добули ресурси з жили (${window.ITEM_DB?.[c.ore]?.name || c.ore})!`, 'success');
                return true;
            }
            if (!c.chestOpened && Math.hypot(p.x - 560, p.y - 180) < 60) {
                c.chestOpened = true;
                this.giveCaveLoot(c.bonus, 3);
                this.giveCaveLoot('gold_coin', 3);
                p.addXP?.(35);
                this.game.showNotification(`🎁 Знайдено підземну схованку в печері!`, 'success');
                return true;
            }
            return false;
        }

        handleInteraction(p) {
            if (this.activeCave) return this.interactInCave();

            // 1) Вхід у будь-яку з 4 печер
            const cave = this.caves.find(c => Math.hypot(p.x - c.x, p.y - c.y) < 60);
            if (cave) {
                this.enterCave(cave);
                return true;
            }

            // 2) Зв'язковий пірат (дає завдання, якщо гравець став піратом)
            if (this.pirateGiver && Math.hypot(p.x - this.pirateGiver.x, p.y - this.pirateGiver.y) < 65) {
                this.openPirateQuestModal();
                return true;
            }

            // 3) Порятунок людини або пірата
            const target = this.rescues.find(r => !r.rescued && Math.hypot(p.x - r.x, p.y - r.y) < 60);
            if (target) {
                this.openRescueModal(target);
                return true;
            }

            return false;
        }

        // ── UI Модалки: Завдання піратів і Порятунок ──────────
        openPirateQuestModal() {
            const modal = ensureModal('modal-pirate-quests', '🏴‍☠️ Завдання Піратського Братства');
            const body = modal.querySelector('.cqr-body');
            const isPirate = !!this.game.kingdomPiracy?.isPirate;
            const inv = this.game.player?.inventory;

            if (!isPirate) {
                body.innerHTML = `<p style="color:#FCA5A5;">«Ей, сухопутний щуре! Спочатку стань піратом (через меню 👑 Королівство та Піратство або скрафти Піратський трикутник), тоді поговоримо про справи!»</p>`;
                modal.style.display = 'flex';
                return;
            }

            const q = PIRATE_QUESTS[this.activePirateQuestIdx % PIRATE_QUESTS.length];
            const ready = inv ? q.check(inv) : false;

            body.innerHTML = `
                <div style="background:#1E293B;padding:12px;border-radius:8px;margin-bottom:12px;">
                    <div style="color:#FACC15;font-weight:bold;font-size:15px;">📜 ${q.title}</div>
                    <p style="color:#E2E8F0;margin:8px 0;">${q.desc}</p>
                    <small style="color:#94A3B8;">Виконано піратських завдань: <b>${this.completedPirateQuests}</b></small>
                </div>
                <button id="btn-turn-in-pq" ${ready ? '' : 'disabled'} style="width:100%;padding:10px;border:none;border-radius:8px;font-weight:bold;color:#fff;cursor:${ready ? 'pointer' : 'default'};background:${ready ? '#16A34A' : '#475569'};">
                    ${ready ? '✅ Здати завдання та отримати нагороду' : '⏳ Потрібні ресурси ще не зібрані'}
                </button>
            `;
            const btn = body.querySelector('#btn-turn-in-pq');
            if (btn && ready) {
                btn.onclick = () => {
                    q.consume(inv);
                    for (const rw of q.reward) inv.addItem(rw.id, rw.count);
                    this.game.player?.addXP?.(65);
                    this.completedPirateQuests++;
                    this.activePirateQuestIdx++;
                    this.game.showNotification(`🏴‍☠️ Завдання "${q.title}" виконано! Отримано нагороду!`, 'success');
                    this.openPirateQuestModal();
                };
            }
            modal.style.display = 'flex';
        }

        openRescueModal(target) {
            const modal = ensureModal('modal-rescue', target.kind === 'person' ? '🆘 Порятунок людини' : '🏴‍☠️ Порятунок пірата');
            const body = modal.querySelector('.cqr-body');
            const inv = this.game.player?.inventory;
            const hasFoodOrWater = inv && (inv.hasItem('water', 1) || inv.hasItem('berry', 1) || inv.hasItem('canned_food', 1));

            body.innerHTML = `
                <p style="color:#E2E8F0;"><b>${target.name}</b> просить про допомогу! Ви можете дати їжі/води (1 шт.) і врятувати, або пройти повз.</p>
                <div style="display:flex;flex-direction:column;gap:8px;">
                    <button id="btn-rescue-help" style="padding:10px;background:#16A34A;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">
                        ❤️ Врятувати ${hasFoodOrWater ? '(віддати 1 їжу/воду)' : '(допомогти так)'}
                    </button>
                </div>
            `;
            body.querySelector('#btn-rescue-help').onclick = () => {
                if (inv) {
                    if (inv.hasItem('water', 1)) inv.removeItem('water', 1);
                    else if (inv.hasItem('berry', 1)) inv.removeItem('berry', 1);
                    else if (inv.hasItem('canned_food', 1)) inv.removeItem('canned_food', 1);
                }
                target.rescued = true;
                this.game.player?.addXP?.(50);

                if (target.kind === 'person') {
                    this.rescuedPeopleCount++;
                    inv?.addItem('electronics', 2);
                    inv?.addItem('gold_coin', 3);
                    if (this.game.survivalPlus?.reputation) {
                        this.game.survivalPlus.reputation.locals = Math.min(100, this.game.survivalPlus.reputation.locals + 15);
                    }
                    this.game.showNotification(`🙌 Ви врятували ${target.name}! (+3 золота, +2 електроніки, репутація місцевих зросла!)`, 'success');
                } else {
                    this.rescuedPiratesCount++;
                    inv?.addItem('gold_coin', 4);
                    inv?.addItem('ammo', 6);
                    if (this.game.survivalPlus?.reputation) {
                        this.game.survivalPlus.reputation.pirates = Math.min(100, this.game.survivalPlus.reputation.pirates + 20);
                    }
                    if (this.game.kingdomPiracy?.isPirate && this.game.kingdomPiracy.pirateCrew.length < 3) {
                        this.game.kingdomPiracy.pirateCrew.push({ x: target.x, y: target.y, hp: 90, maxHp: 90, attackCd: 0 });
                        this.game.showNotification(`🏴‍☠️ Врятований пірат приєднався до вашої команди!`, 'success');
                    } else {
                        this.game.showNotification(`🏴‍☠️ Ви врятували пірата! (+4 золота, +6 набоїв, +20 репутації піратів)`, 'success');
                    }
                }
                modal.style.display = 'none';
            };
            modal.style.display = 'flex';
        }

        // ── Рендер ─────────────────────────────────────────────
        render(ctx, camera) {
            const p = this.game.player;
            const w = this.game.canvas?.width || window.innerWidth;
            const h = this.game.canvas?.height || window.innerHeight;

            if (this.activeCave) {
                const c = this.activeCave;
                ctx.fillStyle = '#09090B';
                ctx.fillRect(0, 0, w, h);

                const tl = camera.worldToScreen(CAVE_LIMITS.left - 30, CAVE_LIMITS.top - 30);
                const br = camera.worldToScreen(CAVE_LIMITS.right + 30, CAVE_LIMITS.bottom + 30);
                const mapWidth = br.x - tl.x, mapHeight = br.y - tl.y;
                if (caveFloor.complete && caveFloor.naturalWidth) {
                    ctx.drawImage(caveFloor, tl.x, tl.y, mapWidth, mapHeight);
                    // A faint wash gives each cave its own mineral atmosphere.
                    ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = c.color;
                    ctx.fillRect(tl.x, tl.y, mapWidth, mapHeight); ctx.restore();
                } else {
                    ctx.fillStyle = '#1C1917'; ctx.fillRect(tl.x, tl.y, mapWidth, mapHeight);
                    ctx.strokeStyle = c.color; ctx.lineWidth = 3; ctx.strokeRect(tl.x, tl.y, mapWidth, mapHeight);
                }

                // Deposits, treasure and ladder share coordinates with interaction targets.
                for (const v of c.veins) {
                    if (v.mined) continue;
                    const pos = camera.worldToScreen(v.x, v.y);
                    if (!drawCell(ctx, caveOreAtlas, oreCells[c.id] ?? 0, pos.x, pos.y, 60, 60)) {
                        ctx.fillStyle = '#44403C'; ctx.beginPath(); ctx.arc(pos.x, pos.y, 18, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(pos.x - 4, pos.y - 3, 6, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.fillStyle = '#E7E5E4'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('⛏️ [E] Жила', pos.x, pos.y - 32);
                }
                if (!c.chestOpened) {
                    const pos = camera.worldToScreen(560, 180);
                    if (!drawCell(ctx, cavePropsAtlas, 0, pos.x, pos.y, 52, 52)) {
                        ctx.fillStyle = '#92400E'; ctx.fillRect(pos.x - 14, pos.y - 10, 28, 20);
                    }
                    ctx.fillStyle = '#FEF08A'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('🎁 [E] Схованка', pos.x, pos.y - 29);
                }
                const t = window.GameTextures?.time || 0;
                for (const b of this.caveBats) {
                    const pos = camera.worldToScreen(b.x, b.y);
                    const frame = Math.floor(t * 8 + b.x * 0.01) % 2;
                    ctx.save(); ctx.translate(pos.x, pos.y); if (b.vx < 0) ctx.scale(-1, 1);
                    if (!drawCell(ctx, cavePropsAtlas, 2 + frame, 0, 0, 42, 38)) {
                        ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 4, Math.sin(t * 12) * 0.4, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.restore();
                }
                const ePos = camera.worldToScreen(CAVE_EXIT.x, CAVE_EXIT.y);
                if (!drawCell(ctx, cavePropsAtlas, 1, ePos.x, ePos.y, 55, 55)) {
                    ctx.fillStyle = '#78350F'; ctx.fillRect(ePos.x - 16, ePos.y - 16, 32, 32);
                }
                ctx.fillStyle = '#FDE047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🪜 [E] Вийти з печери', ePos.x, ePos.y - 31);

                this.game.player.draw(ctx, camera);
                return;
            }

            // 1) Входи до 4 печер на острові
            for (const c of this.caves) {
                if (!camera.isVisible(c.x, c.y, 70)) continue;
                const pos = camera.worldToScreen(c.x, c.y);
                ctx.save();
                if (!window.GameTextures?.drawSprite(ctx, 'cave-entrance', pos.x - 38, pos.y - 52, 76, 68)) {
                ctx.fillStyle = '#292524';
                ctx.beginPath(); ctx.arc(pos.x, pos.y, 24, Math.PI, 0); ctx.fill();
                ctx.fillStyle = '#09090B';
                ctx.beginPath(); ctx.arc(pos.x, pos.y + 2, 16, Math.PI, 0); ctx.fill();
                ctx.fillStyle = c.color;
                ctx.beginPath(); ctx.arc(pos.x - 18, pos.y - 4, 4, 0, Math.PI * 2); ctx.fill();
                }
                const near = p && Math.hypot(p.x - c.x, p.y - c.y) < 60;
                ctx.fillStyle = '#F5F5F4'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(near ? `🕳️ [E] ${c.name}` : `🕳️ ${c.name}`, pos.x, pos.y - 28);
                ctx.restore();
            }

            // 2) Зв'язковий пірат (квести для піратів)
            if (this.pirateGiver && camera.isVisible(this.pirateGiver.x, this.pirateGiver.y, 60)) {
                const pos = camera.worldToScreen(this.pirateGiver.x, this.pirateGiver.y);
                ctx.save();
                if (!window.GameTextures?.drawPirate(ctx, this.pirateGiver, pos.x, pos.y + 12, 44, 56)) {
                ctx.fillStyle = '#7F1D1D'; ctx.fillRect(pos.x - 10, pos.y - 6, 20, 18);
                ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 12, 8, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#0F172A'; ctx.fillRect(pos.x - 12, pos.y - 22, 24, 6);
                }
                ctx.fillStyle = '#FACC15'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('🏴‍☠️ [E] Завдання піратів', pos.x, pos.y - 28);
                ctx.restore();
            }

            // 3) Люди та пірати, які потребують порятунку
            for (const r of this.rescues) {
                if (r.rescued || !camera.isVisible(r.x, r.y, 60)) continue;
                const pos = camera.worldToScreen(r.x, r.y);
                ctx.save();
                const drawn = r.kind === 'pirate' ? window.GameTextures?.drawPirate(ctx, r, pos.x, pos.y + 12, 44, 56) : window.GameTextures?.drawPlayer(ctx, r, camera);
                if (!drawn) {
                ctx.fillStyle = r.kind === 'person' ? '#0284C7' : '#B91C1C';
                ctx.fillRect(pos.x - 9, pos.y - 4, 18, 16);
                ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 10, 7, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = '#FEF08A'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(`🆘 [E] Врятувати (${r.kind === 'person' ? 'Людина' : 'Пірат'})`, pos.x, pos.y - 22);
                ctx.restore();
            }
        }
    }

    function ensureModal(id, title) {
        let m = document.getElementById(id);
        if (!m) {
            m = document.createElement('div');
            m.id = id;
            m.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.78);display:none;align-items:center;justify-content:center;z-index:9999;';
            m.innerHTML = `
                <div style="background:#0F172A;border:2px solid #334155;border-radius:14px;padding:20px;width:430px;max-width:92vw;color:#F8FAFC;font-family:system-ui,sans-serif;position:relative;">
                    <button class="cqr-close" style="position:absolute;top:10px;right:12px;background:none;border:none;color:#94A3B8;font-size:22px;cursor:pointer;">&times;</button>
                    <h3 style="margin-top:0;color:#FACC15;">${title}</h3>
                    <div class="cqr-body"></div>
                </div>
            `;
            m.querySelector('.cqr-close').onclick = () => { m.style.display = 'none'; };
            document.body.appendChild(m);
        }
        return m;
    }

    // ─── ІНТЕГРАЦІЯ З GAME ──────────────────────────────────
    if (window.Game) {
        const origInit = Game.prototype.init;
        Game.prototype.init = function () {
            origInit.call(this);
            this.cavesQuestsRescue = new CavesQuestsRescueSystem(this);
        };

        const origCollect = Game.prototype.collectSaveData;
        Game.prototype.collectSaveData = function (data) {
            data = origCollect.call(this, data);
            if (this.cavesQuestsRescue) {
                const s = this.cavesQuestsRescue;
                data.cavesQuestsRescue = {
                    activePirateQuestIdx: s.activePirateQuestIdx,
                    completedPirateQuests: s.completedPirateQuests,
                    caves: s.caves,
                    rescues: s.rescues,
                    rescuedPeopleCount: s.rescuedPeopleCount,
                    rescuedPiratesCount: s.rescuedPiratesCount
                };
            }
            if (this.cavesQuestsRescue?.activeCave && this.cavesQuestsRescue.caveReturn) {
                data.player.x = this.cavesQuestsRescue.caveReturn.x;
                data.player.y = this.cavesQuestsRescue.caveReturn.y;
            }
            return data;
        };

        const origLoad = Game.prototype.loadFromSave;
        Game.prototype.loadFromSave = function () {
            origLoad.call(this);
            this.cavesQuestsRescue = new CavesQuestsRescueSystem(this);
            const raw = window.SaveManager?.load();
            if (raw?.cavesQuestsRescue) {
                const s = raw.cavesQuestsRescue;
                this.cavesQuestsRescue.activePirateQuestIdx = s.activePirateQuestIdx || 0;
                this.cavesQuestsRescue.completedPirateQuests = s.completedPirateQuests || 0;
                if (s.caves?.length) this.cavesQuestsRescue.caves = s.caves;
                if (s.rescues?.length) this.cavesQuestsRescue.rescues = s.rescues;
                this.cavesQuestsRescue.rescuedPeopleCount = s.rescuedPeopleCount || 0;
                this.cavesQuestsRescue.rescuedPiratesCount = s.rescuedPiratesCount || 0;
            }
            // Recover older saves made while walking or driving through water.
            const p = this.player, w = this.world;
            if (p && w && !p.inBoat && !p.inCustomShip && !p.inSubmarine && !p.inBuggy && !this.megaSystem?.isDiving &&
                w.isWater(p.x, p.y) && !w.isWalkable(p.x, p.y, p.width, p.height, this.buildingSystem)) {
                const land = w.findNearestLand(p.x, p.y, p.width, p.height, this.buildingSystem);
                if (land) {
                    p.x = land.x; p.y = land.y;
                    this.camera.x = p.x; this.camera.y = p.y;
                    this.showNotification('Вас повернуто на найближчий берег.', 'info');
                }
            }
        };

        const origUpdate = Game.prototype.update;
        Game.prototype.update = function (dt) {
            if (this.cavesQuestsRescue?.activeCave) return this.cavesQuestsRescue.update(dt);
            origUpdate.call(this, dt);
            if (this.cavesQuestsRescue && !this.secretLabPlane?.inLab && !this.spaceAcc?.inSpace) this.cavesQuestsRescue.update(dt);
        };

        const origRender = Game.prototype.render;
        Game.prototype.render = function () {
            if (this.cavesQuestsRescue?.activeCave) return this.cavesQuestsRescue.render(this.ctx, this.camera);
            origRender.call(this);
            if (this.cavesQuestsRescue && this.camera && !this.secretLabPlane?.inLab && !this.spaceAcc?.inSpace) {
                this.cavesQuestsRescue.render(this.ctx, this.camera);
            }
        };

        const origInteract = Game.prototype.handleInteraction;
        Game.prototype.handleInteraction = function () {
            if (this.cavesQuestsRescue && this.cavesQuestsRescue.handleInteraction(this.player)) return true;
            return origInteract.call(this);
        };
    }

    console.log('[caves-quests-rescue.js] Завдання піратів, 4 Печери та Порятунок людей/піратів — завантажено ✅');
})();
