// Connected base, farm and exploration systems. State is kept in normal saves.
(() => {
    'use strict';
    const item = window.ITEM_DB, recipes = window.RECIPE_DB, buildings = window.BUILDING_DB;
    Object.assign(item, {
        'diving_tank_upgrade': { id:'diving_tank_upgrade', name:'Покращений кисневий балон', icon:'diving_tank_upgrade', category:'resource', maxStack:1, description:'Поки балон в інвентарі, занурення триває 180 секунд.' },
        'base_lantern_item': { id:'base_lantern_item', name:'Ліхтар бази', icon:'base_lantern_item', category:'building', maxStack:5, placeable:'base_lantern', description:'Освітлює базу та допомагає відлякувати зомбі.' },
        'base_table_item': { id:'base_table_item', name:'Стіл', icon:'base_table_item', category:'building', maxStack:5, placeable:'base_table', description:'Меблі для облаштування бази.' }
    });
    Object.assign(recipes, {
        'diving_tank_upgrade': { id:'diving_tank_upgrade', name:'Покращений кисневий балон', result:{id:'diving_tank_upgrade',count:1}, materials:[{id:'metal_scrap',count:6},{id:'glass_shard',count:3},{id:'rope',count:2}], requires:'workbench' },
        'base_lantern_item': { id:'base_lantern_item', name:'Ліхтар бази', result:{id:'base_lantern_item',count:1}, materials:[{id:'metal_scrap',count:2},{id:'glass_shard',count:2},{id:'fuel',count:1}], requires:null },
        'base_table_item': { id:'base_table_item', name:'Стіл', result:{id:'base_table_item',count:1}, materials:[{id:'wood',count:4},{id:'branch',count:2}], requires:null }
    });
    Object.assign(buildings, {
        base_lantern: { id:'base_lantern', name:'Ліхтар бази', width:26, height:26, passable:false, maxHealth:100, func:'base_lantern', description:'Освітлює базу та відлякує зомбі поблизу.', cost:[{id:'metal_scrap',count:2},{id:'glass_shard',count:2},{id:'fuel',count:1}] },
        base_table: { id:'base_table', name:'Стіл', width:42, height:32, passable:false, maxHealth:100, func:'base_table', description:'Дерев’яні меблі для облаштування бази.', cost:[{id:'wood',count:4},{id:'branch',count:2}] }
    });

    // Floors and roofs are separate layers; two objects on the same layer still collide.
    const canPlace = window.BuildingSystem.prototype.canPlace;
    window.BuildingSystem.prototype.canPlace = function(type, x, y, tiles, tileSize) {
        const def = buildings[type];
        if (!def) return canPlace.call(this, type, x, y, tiles, tileSize);
        const layer = d => d?.isRoof ? 'roof' : d?.isFloor ? 'floor' : 'object';
        const original = this.buildings;
        try {
            this.buildings = original.filter(b => layer(buildings[b.type]) === layer(def));
            return canPlace.call(this, type, x, y, tiles, tileSize);
        } finally { this.buildings = original; }
    };
    const collision = window.BuildingSystem.prototype.getCollisionRects;
    window.BuildingSystem.prototype.getCollisionRects = function() {
        const original = this.buildings;
        try {
            this.buildings = original.filter(b => !['gate','stick_door','stone_door'].includes(b.type));
            const rects = collision.call(this);
            for (const b of original) if (['gate','stick_door','stone_door'].includes(b.type) && !b.isOpen) {
                const d = buildings[b.type]; rects.push({ x:b.x,y:b.y,w:d.width,h:d.height,passable:false });
            }
            return rects;
        } finally { this.buildings = original; }
    };
    const buildingInteract = window.BuildingSystem.prototype.interact;
    window.BuildingSystem.prototype.interact = function(id, player) {
        const b = this.buildings.find(v => v.id === id);
        if (b?.type === 'base_lantern') { b.active = !b.active; return { action:'interact',message:b.active ? 'Ліхтар увімкнено.' : 'Ліхтар вимкнено.',data:b }; }
        if (b?.type === 'base_table') return { action:'interact',message:'Міцний стіл для вашої бази.',data:b };
        return buildingInteract.call(this, id, player);
    };

    const sleep = window.MegaExpansionSystem.prototype.sleepInBed;
    window.MegaExpansionSystem.prototype.sleepInBed = function() {
        const p = this.game.player;
        if (!p) return;
        const foes = [...(this.game.zombieManager?.zombies || []), ...(this.game.activeRaidPirates || []), ...(this.game.fortPirates || []), ...(this.bosses || []).filter(b => b.active)];
        if (!this.inPlayerBunker && foes.some(e => e.health > 0 && Math.hypot(e.x-p.x,e.y-p.y) < 180)) {
            this.game.showNotification('Поруч вороги: спочатку захистіть базу.', 'warning'); return;
        }
        const oldSleep = this.timeSinceLastSleep, oldEnergy = p.energy, oldDay = this.game.timeSystem?.day;
        sleep.call(this);
        const slept = (oldSleep > 0 && this.timeSinceLastSleep === 0) || p.energy > oldEnergy || this.game.timeSystem?.day !== oldDay;
        if (slept && this.game.buildingSystem?.buildings.some(b => buildings[b.type]?.isRoof && Math.hypot(b.x-p.x,b.y-p.y) < 85)) {
            p.health = Math.min(p.maxHealth, p.health + 15);
            this.game.showNotification('Дах захистив від негоди: додатково відновлено здоров’я.', 'success');
        }
    };

    const startDiving = window.MegaExpansionSystem.prototype.startDiving;
    window.MegaExpansionSystem.prototype.startDiving = function() {
        startDiving.call(this);
        this.maxOxygen = this.game.player?.inventory?.hasItem('diving_tank_upgrade') ? 180 : 100;
        this.oxygen = this.maxOxygen;
        this.game.frontier?.ensureWreck();
    };
    const walkable = window.World.prototype.isWalkable;
    window.World.prototype.isWalkable = function(x,y,w,h,system,cx,cy) {
        if (window.game?.world === this && window.game?.megaSystem?.isDiving && !window.game?.anomalyRealms?.active) {
            return x-w/2 >= 0 && y-h/2 >= 0 && x+w/2 < this.width*this.tileSize && y+h/2 < this.height*this.tileSize;
        }
        return walkable.call(this,x,y,w,h,system,cx,cy);
    };

    const places = [
        { id:'volcano', name:'Вулканічний острів', tileX:111, tileY:111, label:'🌋 Вулканічне родовище', loot:[['obsidian_shard',3],['stone',5]], color:'#fb923c' },
        { id:'ruins', name:'Затоплені руїни', tileX:45, tileY:8, label:'🏛 Руїни старого храму', loot:[['pearl',2],['gold_coin',6]], color:'#7dd3fc' },
        { id:'mist', name:'Острів густого туману', tileX:9, tileY:43, label:'🌫 Забута схованка', loot:[['electronics',2],['berry',5]], color:'#b8eddb' }
    ];
    function landNear(game, tx, ty) {
        const w=game.world, s=game.tileSize;
        for (let r=0;r<16;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) {
            const x=(tx+dx)*s+s/2,y=(ty+dy)*s+s/2;
            if (w.getTile(tx+dx,ty+dy)>=2 && w.isWalkable(x,y,18,18,null)) return {x,y};
        }
        return {x:tx*s,y:ty*s};
    }
    function deposit(game,id,count,x,y) {
        const n=game.player.inventory.addItem(id,count);
        if (n<count) game.world.addDroppedItem(id,count-n,x,y);
    }
    function installIslands(game) {
        const w=game.world,s=game.tileSize;
        for(const place of places) {
            for(let dy=-6;dy<=6;dy++) for(let dx=-6;dx<=6;dx++) {
                const tx=place.tileX+dx,ty=place.tileY+dy,dist=Math.hypot(dx,dy);
                if(dist>6 || tx<0 || ty<0 || tx>=w.width || ty>=w.height || w.tiles[ty][tx]>=2) continue;
                const occupied=game.buildingSystem?.buildings.some(b=>Math.abs(b.x-(tx+.5)*s)<s&&Math.abs(b.y-(ty+.5)*s)<s);
                if(occupied) continue;
                w.tiles[ty][tx]=dist>4.4?2:(place.id==='volcano'?5:place.id==='mist'?4:3);
            }
            const types=place.id==='volcano'?['rock_node','rock_node','rock_node']:place.id==='mist'?['tree','berry_bush','mushroom_spot']:['palm','rock_node','branch_pile'];
            types.forEach((type,i)=>{
                const x=(place.tileX-2+i*2)*s+s/2,y=(place.tileY+2)*s+s/2;
                if(w.getTile(Math.floor(x/s),Math.floor(y/s))<2)return;
                const id='frontier_res_'+place.id+'_'+i;
                if(w.resources.some(r=>r.id===id))return;
                w.resources.push({id,type,x,y,health:100,maxHealth:100,respawnTime:w.getRespawnTime(type),depleted:false,depletedAt:0});
            });
        }
    }
    class Frontier {
        constructor(game, data) {
            this.game=game;
            if(!data?.islandsInstalled) installIslands(game);
            this.islandsInstalled=true;
            this.sites = places.map(p => ({...p, ...landNear(game,p.tileX,p.tileY), ...(data?.sites?.find(s => s.id===p.id) || {})}));
            this.visited = data?.visited || {};
            this.wrecks = data?.wrecks || [];
            if (!this.wrecks.some(w => w.id === 'ruins_wreck')) {
                const w=game.world, s=game.tileSize, center=places.find(p => p.id === 'ruins');
                for(let radius=7;radius<20;radius++) {
                    let found=false;
                    for(let dy=-radius;dy<=radius&&!found;dy++) for(let dx=-radius;dx<=radius;dx++) {
                        const tx=center.tileX+dx,ty=center.tileY+dy;
                        if(tx<0||ty<0||tx>=w.width||ty>=w.height||w.getTile(tx,ty)>1) continue;
                        this.wrecks.push({id:'ruins_wreck',x:(tx+.5)*s,y:(ty+.5)*s,looted:false});found=true;break;
                    }
                    if(found) break;
                }
            }
            this.lastRegion = null;
            this.ambientCooldown = 0;
            this.boss = data?.boss || null;
            this.bossState = data?.bossState || { windup:0,cooldown:5,rewarded:false };
            this.modal = null;
            this.addBoss();
        }
        serialize() { return { islandsInstalled:this.islandsInstalled, sites:this.sites, visited:this.visited, wrecks:this.wrecks, boss:this.boss, bossState:this.bossState }; }
        addBoss() {
            if (!this.game.megaSystem) return;
            if (!this.boss) {
                const p=landNear(this.game,45,8);
                this.boss={ id:'boss_ruin_guardian',name:'Вартовий руїн',type:'guardian',x:p.x+110,y:p.y+30,health:450,maxHealth:450,speed:34,active:true,attackCd:0 };
            }
            this.game.megaSystem.bosses = this.game.megaSystem.bosses.filter(b => b.id !== 'boss_ruin_guardian');
            this.game.megaSystem.bosses.push(this.boss);
        }
        ensureWreck() {
            if (this.wrecks.some(w => w.id === 'deepwreck1')) return;
            const p=this.game.player,w=this.game.world,s=this.game.tileSize;
            for(let r=2;r<24;r++) {
                for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++) {
                    const tx=Math.floor(p.x/s)+dx,ty=Math.floor(p.y/s)+dy;
                    if(tx<0||ty<0||tx>=w.width||ty>=w.height||w.getTile(tx,ty)>1) continue;
                    this.wrecks.push({id:'deepwreck1',x:tx*s+s/2,y:ty*s+s/2,looted:false}); return;
                }
            }
        }
        penState(pen) { return pen.farm || (pen.farm={ animals:[], feed:0, produce:{} }); }
        interact() {
            const g=this.game,p=g.player;
            if(!p || g.buildMode || g.anomalyRealms?.active) return false;
            if(g.megaSystem?.isDiving) {
                const wreck=this.wrecks.find(w=>Math.hypot(w.x-p.x,w.y-p.y)<65);
                if(wreck) {
                    if(wreck.looted) {g.showNotification('Ці уламки вже досліджені.','info');return true;}
                    wreck.looted=true; for(const [id,n] of [['pearl',2],['metal_scrap',4],['electronics',1]]) deposit(g,id,n,p.x,p.y);
                    g.showNotification('Знайдено перлини, металобрухт та електроніку!','success');return true;
                }
            }
            const pen=g.buildingSystem?.buildings.find(b=>b.type==='animal_pen'&&Math.hypot(b.x-p.x,b.y-p.y)<70);
            if(pen) { this.showPen(pen); return true; }
            const garden=g.buildingSystem?.buildings.find(b=>b.type==='garden'&&Math.hypot(b.x-p.x,b.y-p.y)<60);
            const crop=garden && g.ultimateSystem?.crops?.get(garden.id);
            if(crop && crop.stage<3 && !crop.watered && p.inventory.hasItem('water',1)) {
                p.inventory.removeItem('water',1);g.ultimateSystem.waterGarden(garden.id);return true;
            }
            const site=this.sites.find(s=>Math.hypot(s.x-p.x,s.y-p.y)<65);
            if(site) {
                if(!site.looted) {site.looted=true;for(const [id,n] of site.loot) deposit(g,id,n,p.x,p.y);g.showNotification(`${site.label}: знайдено скарб!`,'success');p.addXP(40);}
                else g.showNotification('Це місце вже досліджено.','info');
                return true;
            }
            return false;
        }
        showPen(pen) {
            if(!this.modal) {
                this.modal=document.createElement('div'); this.modal.className='modal hidden'; this.modal.id='frontier-pen-modal';
                this.modal.innerHTML='<div class="modal-content" style="max-width:520px"><button class="close-btn" type="button" aria-label="Закрити">×</button><h2>🐓 Загін для тварин</h2><p class="farm-status"></p><div class="farm-actions" style="display:grid;gap:8px;margin-top:16px"></div></div>';
                this.modal.querySelector('.close-btn').onclick=()=>{this.modal.classList.add('hidden');this.modal.style.display='none';};
                document.getElementById('game-container').appendChild(this.modal);
            }
            const g=this.game,f=this.penState(pen), inv=g.player.inventory;
            this.modal.querySelector('.farm-status').textContent=`Тварини: ${f.animals.length}/8 (молодих: ${f.animals.filter(a=>a.growTime>0).length}) · Корм: ${f.feed} · Яйця: ${f.produce.egg||0} · Молоко: ${f.produce.milk||0}`;
            const area=this.modal.querySelector('.farm-actions'); area.replaceChildren();
            const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='menu-btn';b.style.cssText='width:100%;padding:9px;font-size:12px';b.textContent=label;b.onclick=()=>{fn();this.showPen(pen)};area.appendChild(b);};
            for (const species of ['chicken','goat']) add(`Завести поруч ${species==='chicken'?'курку':'козу'} у загін`,()=>{
                const list=g.animalManager?.animals || [];
                const animal=list.find(a=>a.species===species && a.health>0 && Math.hypot(a.x-pen.x,a.y-pen.y)<170);
                if(!animal || f.animals.length>=8) return g.showNotification('Потрібна жива тварина поблизу та вільне місце в загоні.','warning');
                list.splice(list.indexOf(animal),1); f.animals.push({species,timer:45,growTime:0});g.showNotification('Тварина тепер живе в загоні.','success');
            });
            add('Додати корм: 1 насіння ягід або 2 волокна',()=>{
                if(inv.hasItem('berry_seeds',1)) inv.removeItem('berry_seeds',1);
                else if(inv.hasItem('fiber',2)) inv.removeItem('fiber',2);
                else return g.showNotification('Потрібне насіння ягід або 2 волокна.','warning');
                f.feed++;g.showNotification('Корм додано до загону.','success');
            });
            for(const species of ['chicken','goat']) add(`Розвести ${species==='chicken'?'курей':'кіз'}: двоє дорослих і 2 корми`,()=>{
                if(f.animals.filter(a=>a.species===species&&!(a.growTime>0)).length<2||f.feed<2||f.animals.length>=8) return g.showNotification('Потрібні дві дорослі тварини одного виду, 2 корми та місце.','warning');
                f.feed-=2; f.animals.push({species,timer:45,growTime:120});g.showNotification('У загоні з’явилася молода тварина!','success');
            });
            add('Зібрати яйця та молоко',()=>{
                let count=0; for(const id of ['egg','milk']) {const n=f.produce[id]||0;if(n){deposit(g,id,n,g.player.x,g.player.y);count+=n;f.produce[id]=0;}}
                g.showNotification(count?'Продукцію зібрано.':'Продукція ще не готова.',count?'success':'info');
            });
            this.modal.classList.remove('hidden'); this.modal.style.display='flex';
        }
        update(dt) {
            const g=this.game,p=g.player;if(!p||g.anomalyRealms?.active)return;
            for(const pen of g.buildingSystem?.buildings || []) if(pen.type==='animal_pen'&&pen.farm) {
                const f=this.penState(pen);
                for(const a of f.animals) {
                    if(a.growTime>0) {a.growTime=Math.max(0,a.growTime-dt);continue;}
                    if(f.feed<=0) continue;
                    a.timer-=dt;if(a.timer<=0) { f.feed--;const id=a.species==='chicken'?'egg':'milk'; f.produce[id]=Math.min(20,(f.produce[id]||0)+1);a.timer+=60; }
                }
            }
            for(const lamp of g.buildingSystem?.buildings || []) if(lamp.type==='base_lantern'&&lamp.active) {
                for(const z of g.zombieManager?.zombies || []) {const d=Math.hypot(z.x-lamp.x,z.y-lamp.y);if(d<100&&d>0){z.x+=(z.x-lamp.x)/d*18*dt;z.y+=(z.y-lamp.y)/d*18*dt;}}
            }
            const site=this.sites.find(s=>Math.hypot(p.x-s.x,p.y-s.y)<300);
            if(site && this.lastRegion!==site.id) {this.lastRegion=site.id;this.visited[site.id]=true;g.showNotification(`Відкрито: ${site.name}. Знайдіть ${site.label.toLowerCase()}.`,'info');}
            if(!site)this.lastRegion=null;
            this.ambientCooldown=Math.max(0,this.ambientCooldown-dt);
            if(site?.id==='volcano'&&Math.hypot(p.x-site.x,p.y-site.y)<120&&this.ambientCooldown<=0) {p.health=Math.max(0,p.health-4);this.ambientCooldown=10;g.showNotification('Жар вулкану обпікає. Відійдіть від кратера!','warning');}
            const b=this.boss,s=this.bossState;
            if(b && !b.active && !s.rewarded) {s.rewarded=true;deposit(g,'pearl',3,b.x,b.y);deposit(g,'gold_coin',8,b.x,b.y);g.showNotification('Вартового руїн переможено! Знайдено перлини та золото.','success');}
            if(b?.active) {
                s.cooldown=Math.max(0,s.cooldown-dt);
                if(s.windup>0) {s.windup-=dt;if(s.windup<=0){if(Math.hypot(p.x-b.x,p.y-b.y)<100){p.health=Math.max(0,p.health-22);g.showNotification('Удар вартового руїн!','warning');}s.cooldown=6;}}
                else if(s.cooldown<=0 && Math.hypot(p.x-b.x,p.y-b.y)<160){s.windup=1.6;g.showNotification('Вартовий готує удар: відійдіть від нього!','warning');}
            }
        }
        render() {
            const g=this.game;if(g.anomalyRealms?.active)return;
            const ctx=g.ctx,cam=g.camera,t=window.GameTextures?.time||0;
            const mist=this.sites.find(s=>s.id==='mist');
            if(mist && Math.hypot(g.player.x-mist.x,g.player.y-mist.y)<260) {
                ctx.save();ctx.fillStyle='rgba(190,220,215,.20)';ctx.fillRect(0,0,g.canvas.width,g.canvas.height);ctx.restore();
            }
            for (const site of this.sites) if (cam.isVisible(site.x, site.y, 130)) {
                const q = cam.worldToScreen(site.x, site.y);
                ctx.save();
                const volcano = site.id === 'volcano' && ((g.megaSystem?.volcanoErupting && window.GameTextures?.drawAnimation(ctx, 'volcano-eruption', q.x - 88, q.y - 125, 176, 170, t * 5)) || window.GameTextures?.drawSprite(ctx, 'volcano', q.x - 88, q.y - 105, 176, 150));
                if (volcano) {
                    for (let i = 0; i < 4; i++) {
                        const rise = (t * 0.3 + i / 4) % 1;
                        ctx.globalAlpha = (1 - rise) * 0.65; ctx.fillStyle = i % 2 ? '#ffb34d' : '#aab4b8';
                        ctx.beginPath(); ctx.arc(q.x + Math.sin(t * 2 + i * 3) * 6, q.y - 81 - rise * 32, 2 + rise * 3, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = site.color; ctx.shadowColor = site.color; ctx.shadowBlur = 12;
                    ctx.beginPath(); ctx.arc(q.x, q.y - 10, 8 + Math.sin(t * 2) * 2, 0, Math.PI * 2); ctx.fill();
                    ctx.shadowBlur = 0;
                }
                ctx.fillStyle = site.color; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(site.looted ? 'Досліджено' : site.label + ' [E]', q.x, q.y - (volcano ? 110 : 26));
                ctx.restore();
            }
            if(g.megaSystem?.isDiving) for(const w of this.wrecks) if(cam.isVisible(w.x,w.y,100)) {const q=cam.worldToScreen(w.x,w.y);ctx.save();ctx.fillStyle='#876f50';ctx.fillRect(q.x-25,q.y-11,50,22);ctx.strokeStyle='#d0c19a';ctx.strokeRect(q.x-22,q.y-9,44,18);ctx.fillStyle='#d8f7ff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(w.looted?'Знайдені уламки':'Затонулий вантаж [E]',q.x,q.y-18);ctx.restore();}
            const b=this.boss,s=this.bossState;if(b?.active&&cam.isVisible(b.x,b.y,100)){const q=cam.worldToScreen(b.x,b.y);ctx.save();ctx.fillStyle='#617c7c';ctx.beginPath();ctx.arc(q.x,q.y-12,22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#9df1e1';ctx.fillRect(q.x-10,q.y-18,7,4);ctx.fillRect(q.x+3,q.y-18,7,4);if(s.windup>0){ctx.strokeStyle='#fb7185';ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y,100,0,Math.PI*2);ctx.stroke();}ctx.restore();}
            for(const pen of g.buildingSystem?.buildings||[])if(pen.type==='animal_pen'&&pen.farm&&cam.isVisible(pen.x,pen.y,90)){const q=cam.worldToScreen(pen.x,pen.y);ctx.save();ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(`🐓 ${pen.farm.animals.length} · корм ${pen.farm.feed}`,q.x,q.y-47);ctx.restore();}
            for(const b of g.buildingSystem?.buildings||[])if(['base_lantern','base_table'].includes(b.type)&&cam.isVisible(b.x,b.y,60)){const q=cam.worldToScreen(b.x,b.y);ctx.save();if(b.type==='base_lantern'){if(b.active){ctx.fillStyle='rgba(255,217,130,.16)';ctx.beginPath();ctx.arc(q.x,q.y,65,0,Math.PI*2);ctx.fill();}ctx.fillStyle=b.active?'#ffe19c':'#666';ctx.fillRect(q.x-5,q.y-12,10,17);}else{ctx.fillStyle='#9a7046';ctx.fillRect(q.x-20,q.y-11,40,22);ctx.strokeStyle='#593b29';ctx.strokeRect(q.x-20,q.y-11,40,22);}ctx.restore();}
        }
    }
    const init=Game.prototype.init; Game.prototype.init=function(){init.call(this);this.frontier=new Frontier(this);};
    const load=Game.prototype.loadFromSave;Game.prototype.loadFromSave=function(){load.call(this);const data=window.SaveManager?.load();if(data&&this.world&&this.player)this.frontier=new Frontier(this,data.frontier);};
    const collect=Game.prototype.collectSaveData;Game.prototype.collectSaveData=function(data){data=collect.call(this,data);if(this.frontier)data.frontier=this.frontier.serialize();return data;};
    const update=Game.prototype.update;Game.prototype.update=function(dt){update.call(this,dt);this.frontier?.update(dt);};
    const render=Game.prototype.render;Game.prototype.render=function(){render.call(this);this.frontier?.render();};
    const interact=Game.prototype.handleInteraction;Game.prototype.handleInteraction=function(){if(this.frontier?.interact())return;return interact.call(this);};
})();
