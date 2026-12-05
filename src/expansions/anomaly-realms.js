// Anomalies connect the island to self-contained puzzle locations.
(function () {
    'use strict';

    const REALMS = {
        echoes: {
            title: 'Сад відлунь', color: '#82e7df', accent: '#c6fff3', ground: '#142f32',
            npc: 'Міра, хранителька саду', npcShort: 'Міра',
            intro: 'Я бережу голоси тих, хто колись пройшов крізь цей розлом. Серце саду згасло, а разом із ним зникла дорога додому для багатьох мандрівників.',
            hint: 'Подумай про те, що можна почути у горах чи печері, але чого не можна побачити. Відповідь схована у самій назві саду.',
            riddle: 'Я відповідаю, хоча не маю вуст. Повторюю слова, але не знаю їхнього змісту. Хто я?',
            answers: ['Вітер', 'Відлуння', 'Тінь'], correct: 1,
            success: 'Камінь загудів у відповідь. Серце саду знову світиться!',
            reward: 'gold_coin', rewardCount: 5
        },
        stars: {
            title: 'Обсерваторія зірок', color: '#be9fff', accent: '#f1ddff', ground: '#25213e',
            npc: 'Оріон, мандрівний астроном', npcShort: 'Оріон',
            intro: 'Ця обсерваторія застрягла між миттєвостями. Її механізм пам’ятає шлях світла від світанку до ночі.',
            hint: 'Пройди шлях доби: спочатку сходить сонце, потім з’являється місяць, а за ним на нічному небі видно зорі.',
            riddle: 'Торкнися символів у порядку, який описав Оріон.',
            sequence: ['sun', 'moon', 'star'],
            success: 'Кільця обсерваторії вирівнялися, і зірки повернулися на свої місця!',
            reward: 'rare_material', rewardCount: 2
        }
    };
    const SYMBOLS = { sun: '☀ Сонце', moon: '☾ Місяць', star: '✦ Зоря' };
    const START = { x: 700, y: 610 };
    const EXIT = { x: 700, y: 690 };
    const NPC = { x: 510, y: 440 };
    const PUZZLE = { x: 890, y: 420 };
    const LIMITS = { left: 160, right: 1240, top: 140, bottom: 760 };

    function freshProgress() { return { solved: false, rewarded: false, talked: false, hints: false, attempts: 0, sequence: [] }; }
    function isDryIslandTile(world, wx, wy, buildingSystem, strictGrass = false) {
        if (!world) return false;
        const margin = 16;
        if (wx < margin || wy < margin || wx >= world.width * world.tileSize - margin || wy >= world.height * world.tileSize - margin) {
            return false;
        }
        const tile = world.getTileAtWorld(wx, wy);
        if (strictGrass ? (tile !== 3 && tile !== 4) : (tile < 2 || tile > 5)) return false;
        if (buildingSystem) {
            for (const r of buildingSystem.getCollisionRects()) {
                if (!r.passable && wx + 14 > r.x - r.w / 2 && wx - 14 < r.x + r.w / 2 &&
                    wy + 14 > r.y - r.h / 2 && wy - 14 < r.y + r.h / 2) {
                    return false;
                }
            }
        }
        return true;
    }
    function findSafeLandPoint(game, targetX, targetY) {
        const w = game.world, bs = game.buildingSystem;
        if (isDryIslandTile(w, targetX, targetY, bs, true)) return { x: targetX, y: targetY };
        const ts = w ? w.tileSize : 32;
        const baseTx = Math.floor((targetX ?? (w.width * ts) / 2) / ts);
        const baseTy = Math.floor((targetY ?? (w.height * ts) / 2) / ts);
        // First pass: find grass/forest (tile 3 or 4) so player never spawns on flooded beach/sea
        for (const strict of [true, false]) {
            for (let radius = 0; radius <= Math.max(w.width, w.height); radius++) {
                let best = null, bestDist = Infinity;
                for (let dy = -radius; dy <= radius; dy++) {
                    for (let dx = -radius; dx <= radius; dx++) {
                        if (radius > 0 && Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
                        const wx = (baseTx + dx) * ts + ts / 2;
                        const wy = (baseTy + dy) * ts + ts / 2;
                        if (!isDryIslandTile(w, wx, wy, bs, strict)) continue;
                        const d = Math.hypot(wx - targetX, wy - targetY);
                        if (d < bestDist) { bestDist = d; best = { x: wx, y: wy }; }
                    }
                }
                if (best) return best;
            }
        }
        return { x: (w.width * ts) / 2, y: (w.height * ts) / 2 };
    }
    function portalPositions(game) {
        const p = game.player, w = game.world, result = [];
        // Search nearby dry island land for reachable, distinct portals without placing them in the sea.
        for (const angle of [-0.9, 0.9]) {
            let best = null, score = Infinity;
            for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
                const x = Math.floor(p.x / 32 + dx) * 32 + 16;
                const y = Math.floor(p.y / 32 + dy) * 32 + 16;
                const dist = Math.hypot(x - p.x, y - p.y);
                if (dist < 115 || dist > 250 || !isDryIslandTile(w, x, y, game.buildingSystem, true)) continue;
                if (result.some(other => Math.hypot(x - other.x, y - other.y) < 105)) continue;
                const s = Math.hypot(x - (p.x + Math.cos(angle) * 170), y - (p.y + Math.sin(angle) * 170));
                if (s < score) { best = { x, y }; score = s; }
            }
            result.push(best || findSafeLandPoint(game, p.x + 100 * Math.cos(angle), p.y + 100 * Math.sin(angle)));
        }
        return result;
    }

    class AnomalyRealms {
        constructor(game, data) {
            this.game = game;
            this.portals = data?.portals
                ? data.portals.map(pt => findSafeLandPoint(game, pt.x, pt.y))
                : portalPositions(game);
            this.active = REALMS[data?.active] ? data.active : null;
            this.returnPoint = data?.returnPoint ? findSafeLandPoint(game, data.returnPoint.x, data.returnPoint.y) : null;
            this.progress = {};
            for (const id of Object.keys(REALMS)) this.progress[id] = { ...freshProgress(), ...(data?.progress?.[id] || {}) };
            this.time = 0;
            this.cooldown = 1;
            this.dialogOpen = false;
            this.dialog = null;
        }
        serialize() { return { portals: this.portals, active: this.active, returnPoint: this.returnPoint, progress: this.progress }; }
        enter(id) {
            if (this.active || this.game.player.inBoat || this.game.buildMode) return;
            const p = this.game.player;
            this.returnPoint = findSafeLandPoint(this.game, p.x, p.y);
            document.querySelectorAll('.game-panel, .modal').forEach(panel => {
                panel.classList.add('hidden'); panel.style.display = 'none';
            });
            this.active = id;
            document.getElementById('game-container').classList.add('in-anomaly-realm');
            p.x = START.x; p.y = START.y;
            this.game.camera.x = p.x; this.game.camera.y = p.y;
            this.cooldown = 1.5;
            this.game.showNotification(`✦ ${REALMS[id].title}: поговоріть із хранителем і знайдіть аномалію.`, 'info');
        }
        exit() {
            if (!this.active) return;
            const p = this.game.player;
            const realmIdx = Object.keys(REALMS).indexOf(this.active);
            const portalFallback = realmIdx >= 0 ? this.portals[realmIdx] : null;
            const target = this.returnPoint || portalFallback || { x: (this.game.world.width * this.game.world.tileSize) / 2, y: (this.game.world.height * this.game.world.tileSize) / 2 };
            const safe = findSafeLandPoint(this.game, target.x, target.y);
            p.x = safe.x; p.y = safe.y;
            p.inBoat = false; p.isSwimming = false; p.isWading = false;
            this.game.camera.x = p.x; this.game.camera.y = p.y;
            this.active = null; this.returnPoint = null; this.cooldown = 2.5;
            document.getElementById('game-container').classList.remove('in-anomaly-realm');
            this.closeDialog();
            this.game.showNotification('Ви повернулися на острів.', 'info');
        }
        openDialog(title, text, choices) {
            if (!this.dialog) {
                const el = document.createElement('section');
                el.className = 'anomaly-dialog';
                el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
                el.innerHTML = '<div class="anomaly-dialog-card"><div class="anomaly-dialog-kicker">✦ АНОМАЛІЯ</div><h2></h2><p></p><div class="anomaly-dialog-choices"></div></div>';
                document.getElementById('game-container').appendChild(el);
                this.dialog = el;
            }
            this.dialogOpen = true;
            this.dialog.hidden = false;
            this.dialog.querySelector('h2').textContent = title;
            this.dialog.querySelector('p').textContent = text;
            const list = this.dialog.querySelector('.anomaly-dialog-choices');
            list.replaceChildren();
            for (const choice of choices) {
                const button = document.createElement('button');
                button.type = 'button'; button.textContent = choice.label;
                button.addEventListener('click', () => choice.action());
                list.appendChild(button);
            }
            list.querySelector('button')?.focus();
        }
        closeDialog() { this.dialogOpen = false; if (this.dialog) this.dialog.hidden = true; }
        talk() {
            const id = this.active, realm = REALMS[id], state = this.progress[id];
            state.talked = true;
            const text = state.solved ? 'Ти повернув світло цій землі. Дякую, мандрівнику. Портал за тобою завжди відкритий.' : realm.intro;
            const options = [
                { label: 'Розкажи про це місце', action: () => this.openDialog(realm.npc, realm.intro, [{ label: 'Повернутися до розмови', action: () => this.talk() }]) },
                { label: 'Що я маю зробити?', action: () => this.openDialog(realm.npc, `Знайди аномалію праворуч від мене. ${realm.riddle}`, [{ label: 'Повернутися до розмови', action: () => this.talk() }]) },
                { label: 'Попросити підказку', action: () => { state.hints = true; this.openDialog(realm.npc, realm.hint, [{ label: 'Дякую', action: () => this.talk() }]); } }
            ];
            if (state.solved && !state.rewarded) options.push({ label: 'Отримати нагороду', action: () => this.claimReward() });
            options.push({ label: 'Завершити розмову', action: () => this.closeDialog() });
            this.openDialog(realm.npc, text, options);
        }
        claimReward() {
            const realm = REALMS[this.active], state = this.progress[this.active];
            if (state.rewarded) return this.talk();
            const inv = this.game.player.inventory;
            const staged = new window.Inventory(inv.maxSlots);
            staged.slots = inv.slots.map(slot => slot ? { ...slot } : null);
            if (staged.addItem(realm.reward, realm.rewardCount) !== realm.rewardCount) {
                return this.openDialog(realm.npc, 'Звільни місце в інвентарі та повернися по нагороду. Я збережу її для тебе.', [{ label: 'Зрозуміло', action: () => this.closeDialog() }]);
            }
            inv.slots = staged.slots; state.rewarded = true;
            this.game.player.addXP(50);
            const item = window.ITEM_DB[realm.reward];
            this.openDialog(realm.npc, `Дякую за допомогу! Твоя нагорода: ${item?.name || realm.reward} × ${realm.rewardCount} та 50 досвіду.`, [{ label: 'Дякую', action: () => this.closeDialog() }]);
        }
        solve() {
            const state = this.progress[this.active], realm = REALMS[this.active];
            state.solved = true; state.sequence = [];
            this.openDialog('Аномалію заспокоєно', `${realm.success} Повернися до персонажа по нагороду.`, [{ label: 'Продовжити', action: () => this.closeDialog() }]);
        }
        puzzle() {
            const realm = REALMS[this.active], state = this.progress[this.active];
            if (state.solved) return this.openDialog('Аномалію заспокоєно', 'Механізм працює. Якщо ще не отримав нагороду, поговори з хранителем.', [{ label: 'Закрити', action: () => this.closeDialog() }]);
            if (realm.answers) {
                return this.openDialog('Камінь відлуння', realm.riddle, [
                    ...realm.answers.map((answer, i) => ({ label: answer, action: () => {
                        if (i === realm.correct) return this.solve();
                        state.attempts++;
                        this.openDialog('Камінь мовчить', 'Ця відповідь не підходить. Спробуй ще раз або попроси підказку у Міри.', [{ label: 'Спробувати знову', action: () => this.puzzle() }, { label: 'Відійти', action: () => this.closeDialog() }]);
                    } })),
                    { label: 'Відійти', action: () => this.closeDialog() }
                ]);
            }
            const selected = state.sequence.map(x => SYMBOLS[x]).join(' → ') || 'ще нічого';
            this.openDialog('Зоряний механізм', `${realm.riddle}\nОбрано: ${selected}`, [
                ...Object.keys(SYMBOLS).map(symbol => ({ label: SYMBOLS[symbol], action: () => {
                    state.sequence.push(symbol);
                    const index = state.sequence.length - 1;
                    if (state.sequence[index] !== realm.sequence[index]) {
                        state.attempts++; state.sequence = [];
                        return this.openDialog('Механізм завмер', 'Порядок неправильний. Почни спочатку або запитай Оріона про підказку.', [{ label: 'Спробувати знову', action: () => this.puzzle() }, { label: 'Відійти', action: () => this.closeDialog() }]);
                    }
                    if (state.sequence.length === realm.sequence.length) return this.solve();
                    this.puzzle();
                } })),
                { label: 'Відійти', action: () => this.closeDialog() }
            ]);
        }
        interact() {
            if (!this.active || this.dialogOpen) return false;
            const p = this.game.player;
            if (Math.hypot(p.x - NPC.x, p.y - NPC.y) < 75) { this.talk(); return true; }
            if (Math.hypot(p.x - PUZZLE.x, p.y - PUZZLE.y) < 75) { this.puzzle(); return true; }
            if (Math.hypot(p.x - EXIT.x, p.y - EXIT.y) < 75) { this.exit(); return true; }
            return false;
        }
        update(dt) {
            this.time += dt; this.cooldown = Math.max(0, this.cooldown - dt);
            const game = this.game, p = game.player, input = game.input;
            if (!this.active) {
                if (!this.cooldown && !this.dialogOpen && !p.inBoat && !game.buildMode) {
                    const index = this.portals.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < 24);
                    if (index !== -1) this.enter(Object.keys(REALMS)[index]);
                }
                return;
            }
            if (input.wasPressed('escape')) {
                if (this.dialogOpen) this.closeDialog();
                else if (document.querySelector('.game-panel:not(.hidden), .modal:not(.hidden)')) game.togglePanel('');
                else { game.pause(); input.update(); return; }
            }
            const panelOpen = !!document.querySelector('.game-panel:not(.hidden), .modal:not(.hidden)');
            if (!this.dialogOpen && !panelOpen) {
                if (input.wasPressed('i')) game.togglePanel('panel-inventory');
                if (input.wasPressed('e')) {
                    this.interact();
                    if (!this.active) {
                        input.update();
                        window.updateHUD();
                        return;
                    }
                }
                const movement = input.getMovement();
                if (movement.x || movement.y) {
                    p.moving = true;
                    p.direction = Math.abs(movement.x) > Math.abs(movement.y) ? (movement.x < 0 ? 1 : 2) : (movement.y < 0 ? 3 : 0);
                    p.x = Math.max(LIMITS.left, Math.min(LIMITS.right, p.x + movement.x * p.speed * dt));
                    p.y = Math.max(LIMITS.top, Math.min(LIMITS.bottom, p.y + movement.y * p.speed * dt));
                    p.animTimer += dt * 10;
                    if (p.animTimer > 1) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }
                } else p.moving = false;
            } else p.moving = false;
            game.camera.follow(p.x, p.y, dt);
            window.GameTextures?.advance(dt); window.GameTextures?.observePlayer(p);
            input.update(); window.updateHUD();
        }
        drawPortal(x, y, color, label) {
            const ctx = this.game.ctx, pos = this.game.camera.worldToScreen(x, y), t = this.time;
            ctx.save(); ctx.translate(pos.x, pos.y);
            ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(0, 12, 38, 12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.shadowColor = color; ctx.shadowBlur = 18 + 8 * Math.sin(t * 2);
            ctx.save();
            if (color === REALMS.stars.color) ctx.filter = 'hue-rotate(80deg)';
            const textured = window.GameTextures?.drawAnimation(ctx, 'portal', -45, -79, 90, 104, t * 4);
            ctx.restore();
            if (!textured) {
            ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -21, 24 + Math.sin(t * 2) * 2, 39, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = color; ctx.globalAlpha = .20; ctx.beginPath(); ctx.ellipse(0, -21, 21, 35, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = .8; ctx.lineWidth = 1.5;
            for (let i = 0; i < 6; i++) { const a = t * 1.3 + i * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * 15, -21 + Math.sin(a) * 27, 1.6 + (i % 2), 0, Math.PI * 2); ctx.fill(); }
            ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.fillStyle = '#e8fffa'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, 0, -68);
            ctx.restore();
        }
        render() {
            const game = this.game, ctx = game.ctx;
            if (!this.active) {
                Object.keys(REALMS).forEach((id, i) => this.drawPortal(this.portals[i].x, this.portals[i].y, REALMS[id].color, REALMS[id].title));
                return;
            }
            const realm = REALMS[this.active], state = this.progress[this.active], cam = game.camera;
            ctx.fillStyle = '#080e18'; ctx.fillRect(0, 0, game.canvas.width, game.canvas.height);
            const top = cam.worldToScreen(LIMITS.left, LIMITS.top), bottom = cam.worldToScreen(LIMITS.right, LIMITS.bottom);
            ctx.fillStyle = realm.ground; ctx.fillRect(top.x, top.y, bottom.x - top.x, bottom.y - top.y);
            ctx.save(); ctx.strokeStyle = realm.color; ctx.globalAlpha = .12; ctx.lineWidth = 1;
            for (let x = LIMITS.left; x <= LIMITS.right; x += 64) { const a = cam.worldToScreen(x, LIMITS.top), b = cam.worldToScreen(x, LIMITS.bottom); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
            for (let y = LIMITS.top; y <= LIMITS.bottom; y += 64) { const a = cam.worldToScreen(LIMITS.left, y), b = cam.worldToScreen(LIMITS.right, y); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
            ctx.globalAlpha = .36; ctx.strokeStyle = realm.color; ctx.strokeRect(top.x, top.y, bottom.x - top.x, bottom.y - top.y);
            // Distinct landmarks make the two locations readable without blocking movement.
            for (let i = 0; i < 18; i++) {
                const x = LIMITS.left + 55 + ((i * 211) % 970), y = LIMITS.top + 45 + ((i * 149) % 520);
                if ([NPC, PUZZLE, START, EXIT].some(point => Math.hypot(point.x - x, point.y - y) < 90)) continue;
                const pos = cam.worldToScreen(x, y);
                ctx.save(); ctx.translate(pos.x, pos.y); ctx.globalAlpha = .5;
                if (this.active === 'echoes') {
                    ctx.fillStyle = '#253e3a'; ctx.fillRect(-3, -12, 6, 24);
                    ctx.fillStyle = '#4a8170'; ctx.beginPath(); ctx.arc(0, -17, 11 + (i % 3) * 3, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#b6ead2'; ctx.beginPath(); ctx.arc(4, -19, 2, 0, Math.PI * 2); ctx.fill();
                } else {
                    ctx.strokeStyle = realm.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 9 + i % 3 * 3, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.stroke();
                }
                ctx.restore();
            }
            for (let i = 0; i < 30; i++) { const x = LIMITS.left + ((i * 193) % (LIMITS.right - LIMITS.left)), y = LIMITS.top + ((i * 127) % (LIMITS.bottom - LIMITS.top)); const pos = cam.worldToScreen(x, y); ctx.globalAlpha = .2 + .2 * Math.sin(this.time * 1.7 + i); ctx.fillStyle = realm.accent; ctx.beginPath(); ctx.arc(pos.x, pos.y + Math.sin(this.time + i) * 5, 2, 0, Math.PI * 2); ctx.fill(); }
            ctx.restore();
            this.drawPortal(EXIT.x, EXIT.y, realm.color, 'Повернутися на острів');
            const npc = cam.worldToScreen(NPC.x, NPC.y);
            ctx.save(); ctx.translate(npc.x, npc.y);
            const npcSprite = this.active === 'echoes' ? 'guardian' : 'astronomer';
            if (!window.GameTextures?.drawSprite(ctx, npcSprite, -32, -63 + Math.sin(this.time * 1.5) * 1.5, 64, 86)) {
                ctx.shadowColor = realm.color; ctx.shadowBlur = 18; ctx.fillStyle = realm.color;
                ctx.beginPath(); ctx.arc(0, -13, 12, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-16, 20); ctx.lineTo(16, 20); ctx.closePath(); ctx.fill();
            }
            ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(realm.npcShort, 0, -60); ctx.restore();
            const stone = cam.worldToScreen(PUZZLE.x, PUZZLE.y);
            ctx.save(); ctx.translate(stone.x, stone.y); ctx.rotate(Math.sin(this.time) * .08); ctx.strokeStyle = realm.color; ctx.shadowColor = realm.color; ctx.shadowBlur = 16; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 27 + Math.sin(this.time * 2) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.rotate(this.time * .4); ctx.strokeRect(-15, -15, 30, 30); ctx.shadowBlur = 0; ctx.rotate(-this.time * .4); ctx.fillStyle = realm.accent; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.solved ? '✓' : '✦', 0, 0); ctx.restore();
            game.player.draw(ctx, cam);
            ctx.fillStyle = realm.accent; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left'; ctx.fillText(realm.title.toUpperCase(), 24, game.canvas.height - 64);
            ctx.font = '13px system-ui'; ctx.fillStyle = '#d9e6df'; ctx.fillText(state.solved ? 'Загадку розв’язано · Поговоріть із хранителем' : 'Поговоріть із хранителем · Дослідіть аномалію', 24, game.canvas.height - 42);
            const p = game.player;
            const hint = Math.hypot(p.x - NPC.x, p.y - NPC.y) < 75 ? '[E] Поговорити' : Math.hypot(p.x - PUZZLE.x, p.y - PUZZLE.y) < 75 ? '[E] Дослідити аномалію' : Math.hypot(p.x - EXIT.x, p.y - EXIT.y) < 75 ? '[E] На острів' : '';
            if (hint) { const pos = cam.worldToScreen(p.x, p.y - 42); ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(hint, pos.x, pos.y); }
        }
    }

    const init = Game.prototype.init;
    Game.prototype.init = function () {
        this.anomalyRealms?.closeDialog();
        document.getElementById('game-container').classList.remove('in-anomaly-realm');
        init.call(this); this.anomalyRealms = new AnomalyRealms(this);
    };
    const load = Game.prototype.loadFromSave;
    Game.prototype.loadFromSave = function () {
        load.call(this);
        const data = window.SaveManager?.load();
        if (!data || !this.player || !this.world) return;
        this.anomalyRealms?.closeDialog();
        this.anomalyRealms = new AnomalyRealms(this, data.anomalyRealms);
        document.getElementById('game-container').classList.toggle('in-anomaly-realm', !!this.anomalyRealms.active);
        if (this.anomalyRealms.active) { this.camera.x = this.player.x; this.camera.y = this.player.y; }
    };
    const collect = Game.prototype.collectSaveData;
    Game.prototype.collectSaveData = function (data) {
        data = collect.call(this, data);
        if (this.anomalyRealms) data.anomalyRealms = this.anomalyRealms.serialize();
        return data;
    };
    const update = Game.prototype.update;
    Game.prototype.update = function (dt) {
        if (this.anomalyRealms?.active) return this.anomalyRealms.update(dt);
        update.call(this, dt);
        this.anomalyRealms?.update(dt);
    };
    const render = Game.prototype.render;
    Game.prototype.render = function () {
        if (this.anomalyRealms?.active) return this.anomalyRealms.render();
        render.call(this);
        this.anomalyRealms?.render();
    };
    const interact = Game.prototype.handleInteraction;
    Game.prototype.handleInteraction = function () {
        if (this.anomalyRealms?.active) return this.anomalyRealms.interact();
        return interact.call(this);
    };
})();
