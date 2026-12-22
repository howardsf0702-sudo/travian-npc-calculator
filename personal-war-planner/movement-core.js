(() => {
  'use strict';

  // Mirrors the currently deployed Alliance Operations movement model
  // (js/29-alliance-operations.js): UNIT_SPEEDS, worldMovementMultiplier,
  // wrap-around map geometry, artefact boots, Arena bonus and rounded seconds.
  const UNIT_SPEEDS = Object.freeze({
    club1: { label: '棍棒兵', speed: 7, tribe: 'germanic' },
    axeman: { label: '斧頭兵', speed: 6, tribe: 'germanic' },
    knight1: { label: '條頓騎士', speed: 9, tribe: 'germanic' },
    swordsman: { label: '劍士', speed: 6, tribe: 'gaul' },
    theutates: { label: '雷法師', speed: 19, tribe: 'gaul' },
    haeduan: { label: '海頓聖騎', speed: 13, tribe: 'gaul' },
    imperian: { label: '帝國兵', speed: 7, tribe: 'roman' },
    imperatoris: { label: '帝國騎士', speed: 14, tribe: 'roman' },
    caesaris: { label: '將軍騎士', speed: 10, tribe: 'roman' },
    rams: { label: '衝撞車', speed: 4, tribe: 'siege' },
    catapults: { label: '投石車', speed: 3, tribe: 'siege' }
  });

  function coordinate(value) {
    if (value && typeof value === 'object' &&
        Number.isFinite(Number(value.x)) && Number.isFinite(Number(value.y))) {
      return { x: Number(value.x), y: Number(value.y) };
    }
    const raw = String(value ?? '')
      .replace(/[\u2212\u2012\u2013\u2014]/g, '-')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069]/g, '');
    const match = raw.match(/\(?\s*(-?\d+)\s*[|/]\s*(-?\d+)\s*\)?/);
    return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
  }

  function worldMovementMultiplier(speed) {
    const value = Number(speed) || 1;
    return value === 1 ? 1 : (value >= 10 ? 4 : (value >= 2 ? 2 : 1));
  }

  function mapDistance(sourceValue, targetValue, mapSize) {
    const source = coordinate(sourceValue);
    const target = coordinate(targetValue);
    const size = Number(mapSize) || 401;
    if (!source || !target || ![401, 801].includes(size)) {
      throw new Error('出發座標、目標座標或地圖尺寸無效。');
    }
    const limit = (size - 1) / 2;
    for (const point of [source, target]) {
      if (Math.abs(point.x) > limit || Math.abs(point.y) > limit) {
        throw new Error('出發村或目標座標超出地圖範圍。');
      }
    }
    const dx0 = Math.abs(source.x - target.x);
    const dy0 = Math.abs(source.y - target.y);
    const dx = Math.min(dx0, Math.max(0, size - dx0));
    const dy = Math.min(dy0, Math.max(0, size - dy0));
    return Math.hypot(dx, dy);
  }

  function slowestUnit(troopCounts, tribe) {
    const choices = Object.entries(troopCounts || {})
      .filter(([key, count]) => Number(count) > 0 && UNIT_SPEEDS[key])
      .map(([key]) => key);
    if (!choices.length) {
      throw new Error('請輸入至少一種大於 0 的兵力，才能計算最慢兵種。');
    }
    const key = choices.sort((a, b) => UNIT_SPEEDS[a].speed - UNIT_SPEEDS[b].speed)[0];
    const unit = UNIT_SPEEDS[key];
    if (unit.tribe !== 'siege' && unit.tribe !== tribe) {
      throw new Error('兵力 JSON 內的兵種與本次任務部族不一致：' + unit.label);
    }
    return { key, ...unit };
  }

  function calculate(input) {
    const source = coordinate(input.source);
    const target = coordinate(input.target);
    const mapSize = Number(input.mapSize) || 401;
    const distance = mapDistance(source, target, mapSize);
    const unit = slowestUnit(input.troopCounts, input.tribe);
    const world = worldMovementMultiplier(input.worldSpeed);
    const boots = input.artifactBoots === 'large' ? 1.5
      : input.artifactBoots === 'small_unique' ? 2 : 1;
    const arena = Math.max(0, Math.min(20, Number(input.arenaLevel) || 0));
    const effectiveSpeed = unit.speed * world * boots;
    const hours = Math.min(distance, 20) / effectiveSpeed
      + Math.max(distance - 20, 0) / (effectiveSpeed * (1 + 0.2 * arena));
    const travelSeconds = Math.round(hours * 3600);
    return {
      source, target, distance: Math.round(distance * 1000) / 1000,
      slowestUnitKey: unit.key, slowestUnitLabel: unit.label,
      unitSpeed: unit.speed, worldMultiplier: world, bootsMultiplier: boots,
      arenaLevel: arena, effectiveSpeed, travelSeconds,
      travelLabel: formatDuration(travelSeconds)
    };
  }

  function serverLocalDateTimeToIso(value, timezone) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return '';
    const target = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +(match[6] || 0));
    let guess = target;
    for (let i = 0; i < 4; i++) {
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit',
        day: '2-digit', hour: '2-digit', minute: '2-digit',
        second: '2-digit', hourCycle: 'h23'
      }).formatToParts(new Date(guess))
        .filter(part => part.type !== 'literal')
        .map(part => [part.type, part.value]));
      const represented = Date.UTC(+parts.year, +parts.month - 1, +parts.day,
        +parts.hour, +parts.minute, +parts.second);
      const delta = represented - target;
      if (!delta) break;
      guess -= delta;
    }
    return new Date(guess).toISOString();
  }

  function isoToServerDateTime(iso, timezone) {
    if (!iso) return '';
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit',
      second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(iso))
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day
      + 'T' + parts.hour + ':' + parts.minute;
  }

  function formatServerDateTime(iso, timezone) {
    if (!iso) return '未設定';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit',
      second: '2-digit', hourCycle: 'h23'
    }).format(new Date(iso)).replace(',', '');
  }

  function formatDuration(seconds) {
    const value = Math.max(0, Math.round(Number(seconds) || 0));
    return String(Math.floor(value / 3600)).padStart(2, '0') + ':'
      + String(Math.floor(value % 3600 / 60)).padStart(2, '0') + ':'
      + String(value % 60).padStart(2, '0');
  }

  function schedule(input) {
    const movement = calculate(input);
    const arrivalAt = input.arrivalAt instanceof Date
      ? input.arrivalAt.getTime()
      : Date.parse(input.arrivalAt || '');
    if (!Number.isFinite(arrivalAt)) {
      throw new Error('請設定有效的伺服器抵達時間。');
    }
    const dispatchAt = arrivalAt - movement.travelSeconds * 1000;
    return {
      ...movement,
      arrivalAt: new Date(arrivalAt).toISOString(),
      dispatchAt: new Date(dispatchAt).toISOString(),
      arrivalLabel: formatServerDateTime(new Date(arrivalAt).toISOString(), input.timezone),
      dispatchLabel: formatServerDateTime(new Date(dispatchAt).toISOString(), input.timezone)
    };
  }

  window.PWPMovement = Object.freeze({
    UNIT_SPEEDS,
    coordinate,
    worldMovementMultiplier,
    mapDistance,
    slowestUnit,
    calculate,
    schedule,
    serverLocalDateTimeToIso,
    isoToServerDateTime,
    formatServerDateTime,
    formatDuration
  });
})();