class UI {
        constructor() {
                // Conversion slider state (shown after NPC_B converts the player)
                this._convSliderValue = 0.05; // 0..1, left to right (start slightly filled)
                this._convSliderDragging = false;
                this._convSliderRect = null; // { x, y, w, h }
                this._convKnobRect = null; // { x, y, w, h }
                this._convLocked = false; // once at end, stays locked forever
                this._prevMouseDown = false;
                // Phase transition notifications
                this.notification = null; // { message: string, startTime: number, duration: number }
        }

        // Show a temporary notification
        showNotification(message, duration = 3000) {
                this.notification = {
                        message: message,
                        startTime: Date.now(),
                        duration: duration
                };
        }

        // Check if notification should still be shown
        _isNotificationActive() {
                if (!this.notification) return false;
                const elapsed = Date.now() - this.notification.startTime;
                if (elapsed >= this.notification.duration) {
                        this.notification = null;
                        return false;
                }
                return true;
        }

                draw(ctx, viewportWidth, viewportHeight, player, options = {}) {
                const margin = 16;
                const staminaWidth = 200;
                const staminaHeight = 10;
                const healthWidth = Math.round(staminaWidth * 1.5);
                const healthHeight = Math.round(staminaHeight * 1.5);

                // Pickup type labels (upper right, above bars)
                let topOffset = margin;
                {
                        // Live stats readout: MovSpd, AtkSpd, AtkPwr, Armor, HP, Stm
                        const weapon = options.weapon || null;
                        const weaponIndex = (options.weaponIndex != null) ? options.weaponIndex : null;
                        const fmt = (n, d = 0) => (typeof n === 'number' && Number.isFinite(n)) ? (d > 0 ? n.toFixed(d) : String(Math.round(n))) : '—';
                        const movSpd = fmt(player?.speed, 0);
                        // Show effective attack speed (fire rate scaled by player's AtkSpd%)
                        let atkSpd = '—';
                        try {
                                if (weapon && typeof weapon.fireRate === 'number') {
                                        const pct = Math.max(0, Math.min(500, player?.getTotalAttackSpeedPercent?.() || 0));
                                        const eff = weapon.fireRate * (1 + pct / 100);
                                        atkSpd = eff.toFixed(2);
                                }
                        } catch(_) {}
                        const atkPwr = (function() {
                                const ap = Math.max(0, player?.getTotalAttackPowerFlat?.() || 0);
                                if (weaponIndex === 0) return `30+${ap}`; // cone hit base + AP
                                if (weaponIndex === 1) return `20–100+${ap} AoE`; // explosion ring base + AP
                                if (weaponIndex === 2) return `30–45+${ap}`; // rect projectile base + AP
                                if (weaponIndex === 3) {
                                        const dot = (5 + ap * 0.1);
                                        return `DOT ${dot.toFixed(1)}/s×3s`; // DOT per second including AP×0.1
                                }
                                if (weaponIndex === 4) return `20+${ap}`; // default projectile base + AP
                                return (weapon ? `20+${ap}` : '—');
                        })();
                        const armor = (function(){
                                try {
                                        if (player && typeof player.getArmorReductionFactor === 'function') {
                                                const frac = Math.max(0, Math.min(0.5, player.getArmorReductionFactor()));
                                                return `${Math.round(frac * 100)}%`;
                                        }
                                } catch(_) {}
                                return '0%';
                        })();
                        const hp = (player && typeof player.health === 'number' && typeof player.healthMax === 'number') ? `${Math.max(0, Math.round(player.health))}/${Math.max(1, Math.round(player.healthMax))}` : '—';
                        const sMax = Math.max(1, Math.round(player?.staminaMax ?? 100));
                        const sCur = Math.max(0, Math.round(Math.min(sMax, player?.stamina ?? 0)));
                        const stm = `${sCur}/${sMax}`;
                        const critChan = (player && typeof player.critChance === 'number') ? `${Math.round(Math.max(0, Math.min(1, player.critChance)) * 100)}%` : '—';
                        const critDmg = (player && typeof player.critDamageMultiplier === 'number') ? `${Math.round(Math.max(1, player.critDamageMultiplier) * 100)}%` : '—';
                        const partsRow1 = [
                                `MovSpd: ${movSpd}`,
                                `AtkSpd: ${atkSpd}`,
                                `AtkPwr: ${atkPwr}`,
                                `CritChan: ${critChan}`,
                                `CritDmg: ${critDmg}`
                        ];
                        const partsRow2 = [
                                `Armor: ${armor}`,
                                `HP: ${hp}`,
                                `Stm: ${stm}`
                        ];
                        const label1 = partsRow1.join('  ');
                        const label2 = partsRow2.join('  ');
                        ctx.save();
                        ctx.textAlign = 'left';
                        ctx.textBaseline = 'top';
                        ctx.font = '14px monospace';
                        // Shadow for readability
                        ctx.fillStyle = 'rgba(0,0,0,0.5)';
                        ctx.fillText(label1, margin + 1, topOffset + 1);
                        ctx.fillText(label2, margin + 1, topOffset + 18 + 1);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillText(label1, margin, topOffset);
                        ctx.fillText(label2, margin, topOffset + 18);
                        ctx.restore();
                        // Keep bar offset at one row to avoid extra displacement
                        topOffset += 18; // approx font height for first row
                }

                // Currency wallet (ducats and blood markers) above health bar
                const currencyY = topOffset - 22;
                ctx.save();
                ctx.font = 'bold 14px monospace';
                ctx.textAlign = 'right';
                ctx.textBaseline = 'middle';
                
                // Get currency counts
                const ducatCount = (player && typeof player.ducats === 'number') ? player.ducats : 0;
                const markerCount = (player && typeof player.bloodMarkers === 'number') ? player.bloodMarkers : 0;
                
                // Blood Marker display (blood drop icon + count) - NOW ON LEFT
                const markerX = viewportWidth - margin - 80; // Position for blood marker count
                // Draw larger blood drop icon with proper teardrop shape
                ctx.save();
                const dropH = 16; // Increased from 10
                const dropW = 11; // Increased from 7
                const dropCX = markerX - 30; // Gap between icon and number
                const dropCY = currencyY;
                ctx.translate(dropCX, dropCY);
                
                // Improved teardrop shape - thin top, fat rounded bottom
                ctx.fillStyle = '#8b0000';
                ctx.beginPath();
                // Start at very top (thin point)
                ctx.moveTo(0, -dropH/2);
                // Right side curves - gentle curve at top, wider at bottom
                ctx.bezierCurveTo(dropW/3, -dropH/3, dropW/2, -dropH/8, dropW/2, dropH/6);
                // Bottom right curve (fat rounded part)
                ctx.bezierCurveTo(dropW/2, dropH/3, dropW/3, dropH/2.2, 0, dropH/2);
                // Bottom left curve (fat rounded part)
                ctx.bezierCurveTo(-dropW/3, dropH/2.2, -dropW/2, dropH/3, -dropW/2, dropH/6);
                // Left side curves back to top
                ctx.bezierCurveTo(-dropW/2, -dropH/8, -dropW/3, -dropH/3, 0, -dropH/2);
                ctx.fill();
                
                // Outline
                ctx.strokeStyle = '#3b0000';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(0, -dropH/2);
                ctx.bezierCurveTo(dropW/3, -dropH/3, dropW/2, -dropH/8, dropW/2, dropH/6);
                ctx.bezierCurveTo(dropW/2, dropH/3, dropW/3, dropH/2.2, 0, dropH/2);
                ctx.bezierCurveTo(-dropW/3, dropH/2.2, -dropW/2, dropH/3, -dropW/2, dropH/6);
                ctx.bezierCurveTo(-dropW/2, -dropH/8, -dropW/3, -dropH/3, 0, -dropH/2);
                ctx.stroke();
                
                // Highlight (inner lighter spot)
                ctx.fillStyle = '#c41e1e';
                ctx.beginPath();
                ctx.arc(-1, -dropH/5, 2, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.restore();
                // Draw count
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillText(`${markerCount}`, markerX + 1, currencyY + 1);
                ctx.fillStyle = '#ff5a5a';
                ctx.fillText(`${markerCount}`, markerX, currencyY);
                
                // Ducat display (gold coin icon + count) - NOW ON RIGHT
                const ducatX = viewportWidth - margin;
                // Draw gold coin icon
                ctx.save();
                const coinR = 6;
                const coinCX = ducatX - 30; // Reduced gap from 50 to 30
                const coinCY = currencyY;
                ctx.fillStyle = '#d4af37';
                ctx.beginPath();
                ctx.arc(coinCX, coinCY, coinR, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#8a6d1f';
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.fillStyle = '#f4cf47';
                ctx.beginPath();
                ctx.arc(coinCX, coinCY, coinR - 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                // Draw count
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillText(`${ducatCount}`, ducatX + 1, currencyY + 1);
                ctx.fillStyle = '#ffd36b';
                ctx.fillText(`${ducatCount}`, ducatX, currencyY);
                
                ctx.restore();
                
                // Health bar (upper right)
                const hx = viewportWidth - margin - healthWidth;
                const hy = topOffset;
                ctx.save();
                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                ctx.fillRect(hx, hy, healthWidth, healthHeight);
                // Base (red) up to baseline (baseHealthMax). Overcharge uses layered colors above baseline.
                ctx.fillStyle = '#ff5a5a';
                const totalHealth = Math.max(0, player.health ?? 0);
                const baseline = Math.max(1, (player.baseHealthMax || 100));
                const baseFrac = Math.min(1, totalHealth / baseline);
                const baseWidth = Math.round(healthWidth * baseFrac);
                ctx.fillRect(hx + (healthWidth - baseWidth), hy, baseWidth, healthHeight);
                // Overflow 1 (baseline..2×baseline) drawn over red in dark orange
                const overflow1 = Math.max(0, Math.min(baseline, totalHealth - baseline));
                if (overflow1 > 0) {
                        ctx.fillStyle = '#ff8c00';
                        const o1w = Math.round(healthWidth * (overflow1 / baseline));
                        ctx.fillRect(hx + (healthWidth - o1w), hy, o1w, healthHeight);
                }
                // Overflow 2 (2×baseline..3×baseline) drawn over orange in purple
                const overflow2 = Math.max(0, totalHealth - baseline * 2);
                if (overflow2 > 0) {
                        const capped2 = Math.min(baseline, overflow2);
                        ctx.fillStyle = '#a64dff';
                        const o2w = Math.round(healthWidth * (capped2 / baseline));
                        ctx.fillRect(hx + (healthWidth - o2w), hy, o2w, healthHeight);
                }
                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                ctx.lineWidth = 2;
                ctx.strokeRect(hx + 0.5, hy + 0.5, healthWidth, healthHeight);

                // Stamina bar just underneath (width scales with staminaMax; right-aligned; drains left→right)
                const sy = hy + healthHeight + 8;
                const sMax2 = Math.max(1, player?.staminaMax ?? 100);
                const staminaTotalWidth = Math.round(staminaWidth * sMax2 / 100);
                const sx = viewportWidth - margin - staminaTotalWidth;
                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                ctx.fillRect(sx, sy, staminaTotalWidth, staminaHeight);
                ctx.fillStyle = '#76ffb0';
                const sFrac = Math.max(0, Math.min(1, (player?.stamina ?? 0) / sMax2));
                const sFillW = Math.round(staminaTotalWidth * sFrac);
                ctx.fillRect(sx + (staminaTotalWidth - sFillW), sy, sFillW, staminaHeight);
                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                ctx.lineWidth = 2;
                ctx.strokeRect(sx + 0.5, sy + 0.5, staminaTotalWidth, staminaHeight);
                
                // Invincibility indicator above health bar (when cheat is active)
                try {
                        if (options.invincible) {
                                const invTextY = hy - 25; // Above health bar
                                const invTextX = hx - 20; // Moved left to avoid currency wallet overlap
                                
                                ctx.save();
                                ctx.font = 'bold 14px sans-serif';
                                ctx.textAlign = 'center';
                                ctx.textBaseline = 'middle';
                                
                                // Drop shadow for visibility
                                ctx.fillStyle = 'rgba(0,0,0,0.7)';
                                ctx.fillText('INVINCIBLE', invTextX + 1, invTextY + 1);
                                
                                // Yellow text
                                ctx.fillStyle = '#ffff00';
                                ctx.fillText('INVINCIBLE', invTextX, invTextY);
                                ctx.restore();
                                
                                // Gear/Settings icon to the right of INVINCIBLE text
                                const gearSize = 16;
                                const gearX = invTextX + 60; // To the right of INVINCIBLE text
                                const gearY = invTextY;
                                
                                ctx.save();
                                ctx.strokeStyle = '#cccccc';
                                ctx.lineWidth = 2;
                                ctx.lineCap = 'round';
                                
                                // Simple gear icon - circle with spokes
                                ctx.beginPath();
                                ctx.arc(gearX, gearY, gearSize/2 - 2, 0, Math.PI * 2);
                                ctx.stroke();
                                
                                // Inner circle
                                ctx.beginPath();
                                ctx.arc(gearX, gearY, gearSize/4, 0, Math.PI * 2);
                                ctx.stroke();
                                
                                // Gear teeth (8 spokes)
                                for (let i = 0; i < 8; i++) {
                                        const angle = (i * Math.PI * 2) / 8;
                                        const innerR = gearSize/2 - 2;
                                        const outerR = gearSize/2 + 2;
                                        const x1 = gearX + Math.cos(angle) * innerR;
                                        const y1 = gearY + Math.sin(angle) * innerR;
                                        const x2 = gearX + Math.cos(angle) * outerR;
                                        const y2 = gearY + Math.sin(angle) * outerR;
                                        
                                        ctx.beginPath();
                                        ctx.moveTo(x1, y1);
                                        ctx.lineTo(x2, y2);
                                        ctx.stroke();
                                }
                                ctx.restore();
                        }
                } catch(e) {
                        // Fail silently if invincible state is not available
                }
                
                ctx.restore();

        // (moved ammo overlay below to draw after quickbar)

                // Conversion slider (upper right, under stamina bar) when player has been converted via dialogue
                try {
                        const flags = (typeof window !== 'undefined') ? (window.dialogueFlags || {}) : {};
                        const isConverted = !!flags.playerConverted;
                        if (isConverted) {
                                const mx = options.mouseX ?? -1;
                                const my = options.mouseY ?? -1;
                                const isMouseDown = !!options.mouseDown;
                                // Geometry under stamina bar: push slider further down to avoid overlap, label just above slider
                                const trackY = sy + staminaHeight + 28;
                                const trackW = staminaTotalWidth;
                                const trackH = 12;
                                const trackX = sx;
                                const baseline = 0.05;

                                // Start/stop dragging on mouse transitions (disabled once locked)
                                // Restore locked state from global (persists across UI instances/frames)
                                try {
                                        if (typeof window !== 'undefined' && window.__killThemAllLocked === true) {
                                                this._convLocked = true;
                                                this._convSliderValue = 1;
                                        }
                                } catch(_) {}
                                if (!this._convLocked) {
                                        if (!this._prevMouseDown && isMouseDown) {
                                                // On press, if inside track, start dragging and set value from mouse
                                                const insideTrack = (mx >= trackX && mx <= trackX + trackW && my >= trackY && my <= trackY + trackH);
                                                if (insideTrack) {
                                                        this._convSliderDragging = true;
                                                        // do not snap immediately; physics update below will move toward target
                                                }
                                        }
                                        if (this._prevMouseDown && !isMouseDown) {
                                                this._convSliderDragging = false;
                                        }
                                        // Physics-based movement with friction and fall-back toward baseline when released
                                        {
                                                const dt = (typeof window !== 'undefined' && window.state && typeof window.state._lastDt === 'number')
                                                        ? Math.max(0.001, Math.min(0.05, window.state._lastDt))
                                                        : (typeof window !== 'undefined' && typeof window._lastDt === 'number' ? Math.max(0.001, Math.min(0.05, window._lastDt)) : 0.016);
                                                const rel = (mx - trackX) / Math.max(1, trackW);
                                                let target = this._convSliderDragging ? Math.max(0, Math.min(1, rel)) : baseline; // fall toward baseline when not dragging
                                                // Slight snap assist very near the end while dragging
                                                if (this._convSliderDragging && rel > 0.98) target = 1;
                                                // Stiffness/damping; allow more drive while dragging, mild resistance near end
                                                const baseStiff = this._convSliderDragging ? 24 : 12;
                                                const baseDamp = 8;
                                                const nearEnd = this._convSliderValue > 0.9 || target > 0.9;
                                                const stiffness = nearEnd ? baseStiff * 0.85 : baseStiff;
                                                const damping = baseDamp;
                                                if (typeof this._convSliderV !== 'number') this._convSliderV = 0;
                                                const accel = (target - this._convSliderValue) * stiffness - this._convSliderV * damping;
                                                this._convSliderV += accel * dt;
                                                // clamp max speed (fraction per second)
                                                const maxSpeed = this._convSliderDragging ? 4.0 : 2.2; // allow faster catch-up while dragging
                                                if (this._convSliderV > maxSpeed) this._convSliderV = maxSpeed;
                                                if (this._convSliderV < -maxSpeed) this._convSliderV = -maxSpeed;
                                                this._convSliderValue += this._convSliderV * dt;
                                                if (this._convSliderValue < 0) this._convSliderValue = 0;
                                                if (this._convSliderValue > 1) this._convSliderValue = 1;
                                        }
                                        // Lock permanently if fully to the right
                                        if (this._convSliderValue >= 0.995) {
                                                this._convSliderValue = 1;
                                                this._convLocked = true;
                                                this._convSliderDragging = false;
                                                this._convSliderV = 0;
                                                try { if (typeof window !== 'undefined') window.__killThemAllLocked = true; } catch(_) {}
                                                // Notify server of evil state change for PvP friendly fire
                                                try {
                                                        if (window.networkManager?.connected) {
                                                                window.networkManager.socket.emit('setEvilState', { isEvil: true });
                                                                console.log('[UI] Sent evil state to server: true');
                                                        }
                                                } catch(_) {}
                                        }
                                }

                                // Draw label (just above slider)
                                const showKill = (this._convLocked || this._convSliderValue >= 0.95);
                                const label = showKill ? 'Kill all Companions or Steal the Artifact' : 'that which is done cannot be undone';
                                ctx.save();
                                ctx.font = '14px sans-serif';
                                ctx.textAlign = 'center';
                                ctx.textBaseline = 'bottom';
                                // shadow
                                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                                ctx.fillText(label, trackX + trackW / 2 + 1, trackY - 4 + 1);
                                ctx.fillStyle = '#ffffff';
                                ctx.fillText(label, trackX + trackW / 2, trackY - 4);

                                // Draw slider track
                                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                                ctx.fillRect(trackX, trackY, trackW, trackH);
                                ctx.lineWidth = 2;
                                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                                ctx.strokeRect(trackX + 0.5, trackY + 0.5, trackW, trackH);

                                // Draw fill from left to value with color interpolating to red as it increases
                                const fillW = Math.round(trackW * this._convSliderValue);
                                const t = Math.max(0, Math.min(1, this._convSliderValue));
                                const lerp = (a, b, p) => Math.round(a + (b - a) * p);
                                // from grey (154,160,174) to red (255,90,90)
                                const r = lerp(154, 255, t);
                                const g = lerp(160, 90, t);
                                const b = lerp(174, 90, t);
                                ctx.fillStyle = `rgb(${r},${g},${b})`;
                                if (this._convLocked) {
                                        // Stronger glow: double pass (outer + inner)
                                        ctx.save();
                                        ctx.shadowColor = 'rgba(255,40,40,0.85)';
                                        ctx.shadowBlur = 40;
                                        ctx.fillRect(trackX, trackY, fillW, trackH);
                                        ctx.restore();
                                        ctx.save();
                                        ctx.shadowColor = 'rgba(255,80,80,1)';
                                        ctx.shadowBlur = 22;
                                        ctx.fillRect(trackX, trackY, fillW, trackH);
                                        ctx.restore();
                                }
                                ctx.fillRect(trackX, trackY, fillW, trackH);

                                // Draw knob
                                const knobW = 12;
                                const knobH = 18;
                                const knobX = Math.round(trackX + Math.max(0, Math.min(trackW, fillW)) - knobW / 2);
                                const knobY = Math.round(trackY + trackH / 2 - knobH / 2);
                                // knob color matches fill interpolation, slightly brighter; locked -> red
                                const nr = this._convLocked ? 255 : Math.min(255, r + 20);
                                const ng = this._convLocked ? 90 : Math.min(255, g + 10);
                                const nb = this._convLocked ? 90 : Math.min(255, b + 10);
                                ctx.fillStyle = `rgb(${nr},${ng},${nb})`;
                                ctx.strokeStyle = '#000000';
                                ctx.lineWidth = 2;
                                ctx.beginPath();
                                if (this._convLocked) {
                                        // Stronger glow around knob: double pass
                                        ctx.save();
                                        ctx.shadowColor = 'rgba(255,40,40,0.85)';
                                        ctx.shadowBlur = 36;
                                        ctx.rect(knobX + 0.5, knobY + 0.5, knobW, knobH);
                                        ctx.fill();
                                        ctx.restore();
                                        ctx.save();
                                        ctx.shadowColor = 'rgba(255,80,80,1)';
                                        ctx.shadowBlur = 22;
                                        ctx.rect(knobX + 0.5, knobY + 0.5, knobW, knobH);
                                        ctx.fill();
                                        ctx.restore();
                                }
                                ctx.rect(knobX + 0.5, knobY + 0.5, knobW, knobH);
                                ctx.fill();
                                ctx.stroke();
                                ctx.restore();

                                // Update hit rects for potential future use
                                this._convSliderRect = { x: trackX, y: trackY, w: trackW, h: trackH };
                                this._convKnobRect = { x: knobX, y: knobY, w: knobW, h: knobH };

                                // Publish current progress globally for other systems (e.g., player glow)
                                try { if (typeof window !== 'undefined') window.__killThemAllProgress = this._convSliderValue; } catch(_) {}

                                // Remember mouse for next frame
                                this._prevMouseDown = isMouseDown;
                        }
                } catch(_) {
                        // no-op if flags/ui not available
                }

                // Death overlay
                if (options.dead) {
                        const timeLeft = Math.max(0, options.respawnTimer || 0);
                        ctx.save();
                        ctx.fillStyle = 'rgba(0,0,0,0.5)';
                        ctx.fillRect(0, 0, viewportWidth, viewportHeight);
                        ctx.fillStyle = '#ffffff';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.font = 'bold 48px sans-serif';
                        ctx.fillText('You Died', viewportWidth / 2, viewportHeight / 2 - 20);
                        ctx.font = '20px sans-serif';
                        ctx.fillText(`Respawning in ${timeLeft.toFixed(1)}s`, viewportWidth / 2, viewportHeight / 2 + 24);
                        ctx.restore();
                }

                // Inventory slots (left side, centered vertically)
                {
                        const hasArtifact = !!options.artifactCarried;
                        const equippedCount = Math.max(0, Math.min(6, options.inventoryCount || 0));
                        // Always render 6 base slots, plus artifact slot if carried
                        const invCount = 6 + (hasArtifact ? 1 : 0);
                        const slotSize = 56;
                        const gap = 10;
                        const totalH = invCount * slotSize + (invCount - 1) * gap;
                        const startY = Math.max(margin, Math.round((viewportHeight - totalH) / 2));
                        const x = margin;
                        const radius = 10;
                        const mx = options.mouseX ?? -1;
                        const my = options.mouseY ?? -1;
                        const isMouseDown = !!options.mouseDown;
                        for (let i = 0; i < invCount; i++) {
                                const y = startY + i * (slotSize + gap);
                                ctx.save();
                                ctx.beginPath();
                                const r = Math.min(radius, slotSize / 2);
                                const x0 = x, y0 = y, w = slotSize, h = slotSize;
                                ctx.moveTo(x0 + r, y0);
                                ctx.lineTo(x0 + w - r, y0);
                                ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
                                ctx.lineTo(x0 + w, y0 + h - r);
                                ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
                                ctx.lineTo(x0 + r, y0 + h);
                                ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
                                ctx.lineTo(x0, y0 + r);
                                ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
                                ctx.closePath();
                                ctx.fillStyle = 'rgba(0,0,0,0.28)';
                                ctx.fill();
                                // Base outline
                                ctx.lineWidth = 2;
                                ctx.strokeStyle = '#000000';
                                ctx.stroke();
                                // Hover/click rim
                                if (mx >= x0 && mx <= x0 + w && my >= y0 && my <= y0 + h) {
                                        if (isMouseDown) {
                                                ctx.lineWidth = 2;
                                                ctx.strokeStyle = '#5aa6ff'; // slightly dimmer when clicked
                                                ctx.stroke();
                                        } else {
                                                ctx.lineWidth = 3;
                                                ctx.strokeStyle = '#8ecaff';
                                                ctx.stroke();
                                        }
                                }
                                ctx.restore();

                                // Draw artifact icon in the last slot if carried
                                if (hasArtifact && i === invCount - 1) {
                                        const iconCx = x + slotSize / 2;
                                        const iconCy = y + slotSize / 2;
                                        const rIcon = 16; // larger than in-world diamond for readability in UI
                                        ctx.save();
                                        ctx.shadowColor = '#4df2ff';
                                        ctx.shadowBlur = 12;
                                        ctx.fillStyle = '#8af7ff';
                                        ctx.strokeStyle = '#2bc7d6';
                                        ctx.lineWidth = 2;
                                        ctx.beginPath();
                                        ctx.moveTo(iconCx, iconCy - rIcon);
                                        ctx.lineTo(iconCx + rIcon, iconCy);
                                        ctx.lineTo(iconCx, iconCy + rIcon);
                                        ctx.lineTo(iconCx - rIcon, iconCy);
                                        ctx.closePath();
                                        ctx.fill();
                                        ctx.stroke();
                                        ctx.restore();
                                }
                                // Draw hex stat icon for equipped items in the first 6 slots
                                const firstEquippedIdx = 0;
                                if (i >= firstEquippedIdx && i < firstEquippedIdx + equippedCount) {
                                        const iconCx = x + slotSize / 2;
                                        // Nudge icon up a bit to make room for label text beneath
                                        const iconCy = y + slotSize / 2 - 6;
                                        const r = 14;
                                        const color = options.getEquippedColor ? options.getEquippedColor(i - firstEquippedIdx) : '#ffffff';
                                        ctx.save();
                                        ctx.shadowColor = color;
                                        ctx.shadowBlur = 12;
                                        ctx.fillStyle = color;
                                        ctx.strokeStyle = '#000000';
                                        ctx.lineWidth = 2;
                                        ctx.beginPath();
                                        for (let k = 0; k < 6; k++) {
                                                const a = Math.PI / 3 * k + Math.PI / 6;
                                                const px = iconCx + Math.cos(a) * r;
                                                const py = iconCy + Math.sin(a) * r;
                                                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                                        }
                                        ctx.closePath();
                                        ctx.fill();
                                        ctx.stroke();
                                        ctx.restore();

                                        // Draw label text under icon, centered; use rarity color for text
                                        const label = options.getEquippedLabel ? (options.getEquippedLabel(i - firstEquippedIdx) || '') : '';
                                        if (label) {
                                                ctx.save();
                                                ctx.font = '12px monospace';
                                                ctx.textAlign = 'center';
                                                ctx.textBaseline = 'top';
                                                // shadow for readability
                                                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                                                ctx.fillText(label, x + slotSize / 2 + 1, y + slotSize - 14 + 1);
                                                ctx.fillStyle = color;
                                                ctx.fillText(label, x + slotSize / 2, y + slotSize - 14);
                                                ctx.restore();
                                        }
                                }
                        }
                }

		// Mode timer at top center
		if (options.modeName) {
			let label;
			const isWave = options.modeName.startsWith('Wave');
			const isGuard = options.modeName.startsWith('Guard');
			if (isWave) {
				// Waves: count up in MM:SS
				const minutes = Math.floor((options.modeTimeLeft || 0) / 60);
				const seconds = Math.floor((options.modeTimeLeft || 0) % 60);
				label = `${options.modeName} ${minutes}:${seconds.toString().padStart(2, '0')}`;
			} else if (isGuard) {
				// Guard: countdown in MM:SS
				const t = Math.max(0, options.modeTimeLeft || 0);
				const minutes = Math.floor(t / 60);
				const seconds = Math.floor(t % 60);
				label = `${options.modeName} ${minutes}:${seconds.toString().padStart(2, '0')}`;
			} else {
				// Default (Search): countdown in MM:SS
				const t = Math.max(0, options.modeTimeLeft || 0);
				const minutes = Math.floor(t / 60);
				const seconds = Math.floor(t % 60);
				label = `${options.modeName} ${minutes}:${seconds.toString().padStart(2, '0')}`;
			}
			
			ctx.save();
			ctx.textAlign = 'center';
			ctx.textBaseline = 'top';
			ctx.font = 'bold 18px sans-serif';
			// Shadow for readability
                        ctx.fillStyle = 'rgba(0,0,0,0.5)';
                        ctx.fillText(label, viewportWidth / 2 + 1, margin + 1);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillText(label, viewportWidth / 2, margin);
                        ctx.restore();
                        
                        // Notification below timer (if active)
                        if (this._isNotificationActive()) {
                        	ctx.save();
                        	ctx.textAlign = 'center';
                        	ctx.textBaseline = 'top';
                        	ctx.font = 'bold 16px sans-serif';
                        	
                        	const notificationY = margin + 24; // Below timer
                        	
                        	// Calculate fade-out effect in last 500ms
                        	const elapsed = Date.now() - this.notification.startTime;
                        	const fadeStart = this.notification.duration - 500;
                        	let alpha = 1.0;
                        	if (elapsed > fadeStart) {
                        		alpha = 1.0 - ((elapsed - fadeStart) / 500);
                        	}
                        	
                        	// Background box for readability
                        	ctx.fillStyle = `rgba(0, 0, 0, ${0.7 * alpha})`;
                        	const textMetrics = ctx.measureText(this.notification.message);
                        	const boxPadding = 12;
                        	const boxWidth = textMetrics.width + boxPadding * 2;
                        	const boxHeight = 28;
                        	ctx.fillRect(
                        		viewportWidth / 2 - boxWidth / 2, 
                        		notificationY - 4, 
                        		boxWidth, 
                        		boxHeight
                        	);
                        	
                        	// Text with shadow and gold color
                        	ctx.fillStyle = `rgba(0, 0, 0, ${0.6 * alpha})`;
                        	ctx.fillText(this.notification.message, viewportWidth / 2 + 1, notificationY + 1);
                        	ctx.fillStyle = `rgba(255, 215, 0, ${alpha})`; // Gold color
                        	ctx.fillText(this.notification.message, viewportWidth / 2, notificationY);
                        	ctx.restore();
                        }
                }

                // Quickbar: 10 boxes labeled 1-10 in lower-left (hidden when requested)
                if (!options.hideQuickbar) {
                        const qbMargin = 16;
                        const boxSize = 56;
                        const gap = 6;
                        const by = viewportHeight - qbMargin - boxSize;
                        ctx.save();
                        ctx.font = '12px monospace';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        // Fade when hideQuickbarRecently is provided (0..0.7s age)
                        let alpha = 1;
                        if (typeof options.quickbarFade === 'number') {
                                const t = Math.max(0, Math.min(0.7, options.quickbarFade));
                                alpha = 1 - (t / 0.7);
                        }
                        ctx.globalAlpha = alpha;
                        for (let i = 0; i < 10; i++) {
                                const bx = qbMargin + i * (boxSize + gap);
                                const isSelected = (options.selectedSlotIndex === i);
                                ctx.fillStyle = isSelected ? '#9aa0ae' : '#6e7380'; // lighter grey when selected
                                ctx.fillRect(bx, by, boxSize, boxSize);
                                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                                ctx.lineWidth = 2;
                                ctx.strokeRect(bx + 0.5, by + 0.5, boxSize, boxSize);
                                ctx.fillStyle = '#ffffff';
                                ctx.fillText(String(i + 1), bx + boxSize / 2, by + boxSize / 2);
                        }
                        ctx.restore();

                        // Weapon 7 ammo/reload UI over the quickbar 7 icon (only when selected)
                        try {
                                const wIdx = options.weaponIndex;
                                if (wIdx === 6 && typeof window !== 'undefined' && window.projectiles) {
                                        const ammo = Math.max(0, window.projectiles.ammo7 || 0);
                                        const ammoMax = Math.max(1, window.projectiles.ammo7Max || 60);
                                        const reloading = (window.projectiles.ammo7ReloadTimer || 0) > 0;
                                        const bx7 = qbMargin + 6 * (boxSize + gap);
                                        const cx = bx7 + boxSize / 2;
                                        const cy = by + boxSize / 2;
                                        ctx.save();
                                        ctx.globalAlpha = alpha;
                                        ctx.textAlign = 'center';
                                        ctx.textBaseline = 'middle';
                                        ctx.font = 'bold 11px monospace';
                                        const label = `${ammo}/${ammoMax}`;
                                        // Place label near bottom of slot to avoid overlapping the center numeral
                                        let yLabel = by + boxSize - 10;
                                        if (reloading) {
                                                const padTmp = 6;
                                                const bhTmp = 6;
                                                const ryTmp = by + boxSize - padTmp - bhTmp;
                                                yLabel = ryTmp - 4;
                                        }
                                        ctx.fillStyle = 'rgba(0,0,0,0.65)';
                                        ctx.fillText(label, cx + 1, yLabel + 1);
                                        ctx.fillStyle = '#ffffff';
                                        ctx.fillText(label, cx, yLabel);
                                        if (reloading) {
                                                const total = Math.max(0.001, window.projectiles.ammo7ReloadSeconds || 3);
                                                const rem = Math.max(0, Math.min(total, window.projectiles.ammo7ReloadTimer || 0));
                                                const frac = 1 - (rem / total);
                                                const pad = 6;
                                                const bw = boxSize - pad * 2;
                                                const bh = 6;
                                                const rx = bx7 + pad;
                                                const ry2 = by + boxSize - pad - bh;
                                                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                                                ctx.fillRect(rx, ry2, bw, bh);
                                                ctx.fillStyle = '#ffd36b';
                                                ctx.fillRect(rx, ry2, Math.round(bw * frac), bh);
                                                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                                                ctx.lineWidth = 1.5;
                                                ctx.strokeRect(rx + 0.5, ry2 + 0.5, bw, bh);
                                        }
                                        ctx.restore();
                                }
                        } catch(_) {}
                }
        }
}

window.UI = UI;


