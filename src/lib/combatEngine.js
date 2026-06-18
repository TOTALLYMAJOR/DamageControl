import { championSeeds, profileKits } from "../data/champions.js";
import { itemCatalog, presetBuilds } from "../data/items.js";
import { targetPresets } from "../data/targets.js";

export { championSeeds, profileKits } from "../data/champions.js";
export { itemCatalog, presetBuilds } from "../data/items.js";
export { targetPresets } from "../data/targets.js";

export const SHEEN_COOLDOWN_MS = 1500;
export const MAX_ATTACK_SPEED = 2.5;

export const slugify = (value) => value.replace(/[^a-z0-9]/gi, "");

export function createChampion(seed) {
  const [name, icon, role, profile] = seed;
  const kit = profileKits[profile] ?? profileKits.marksman;
  const makeAbility = (slot, values, source = slot === "R" ? "Execute" : "Spell combo") => ({
    key: slot,
    name: `${name} ${slot}`,
    delay: slot === "R" ? 900 : slot === "W" ? 300 : 250,
    base: values[0],
    ratio: values[1],
    scalingStat: values[2],
    damageType: values[3],
    source,
    castLock: 150,
  });

  return {
    id: slugify(name),
    name,
    icon,
    role,
    profile,
    baseAd: kit.baseAd,
    baseAp: kit.baseAp,
    defaultCombo: kit.combo,
    abilities: {
      Q: makeAbility("Q", kit.q),
      W: makeAbility("W", kit.w),
      E: makeAbility("E", kit.e),
      R: makeAbility("R", kit.r, "Execute"),
      AA: {
        key: "AA",
        name: `${name} autos`,
        delay: 0,
        base: 0,
        ratio: 1,
        scalingStat: "ad",
        damageType: "physical",
        source: "Autos + crit",
        castLock: 0,
      },
    },
  };
}

export const champions = championSeeds.map(createChampion);

export function clampNumber(value, min, max) {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}

export function effectiveResistanceAfterPenetration(resistance, penetrationPercent = 0, flatPenetration = 0) {
  return resistance * (1 - clampNumber(penetrationPercent, 0, 0.95)) - Math.max(0, Number(flatPenetration) || 0);
}

export function mitigation(rawDamage, resistance, penetrationPercent = 0, flatPenetration = 0) {
  if (rawDamage <= 0) return 0;
  const effectiveResistance = effectiveResistanceAfterPenetration(resistance, penetrationPercent, flatPenetration);
  return effectiveResistance >= 0
    ? rawDamage * (100 / (100 + effectiveResistance))
    : rawDamage * (2 - 100 / (100 - effectiveResistance));
}

export function parseCombo(combo, championAbilities) {
  return combo
    .replaceAll("→", ">")
    .split(">")
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean)
    .filter((x) => Boolean(championAbilities[x]));
}

function normalizePartDefinition(part) {
  return {
    label: part.label,
    damageType: part.damageType ?? "physical",
    source: part.source ?? "On-hit",
    flat: part.flat ?? 0,
    scalingStat: part.scalingStat ?? null,
    ratio: part.ratio ?? 0,
    trigger: part.trigger ?? "auto",
  };
}

export function buildFromItems(itemIds, label = "Custom Loadout") {
  const items = itemIds
    .map((id) => itemCatalog[id])
    .filter(Boolean)
    .filter((item) => item.name !== "Empty Slot");

  const build = {
    id: slugify(label),
    label,
    items,
    crit: 0,
    adBonus: 0,
    apBonus: 0,
    attackSpeed: 0.65,
    armorPenPercent: 0,
    magicPenPercent: 0,
    flatArmorPen: 0,
    flatMagicPen: 0,
    lifesteal: 0,
    critDamageMultiplier: 2,
    apMultiplierBonus: 0,
    executeThreshold: 0,
    onHitParts: [],
    spellbladeParts: [],
    bork: false,
    kraken: false,
  };

  for (const item of items) {
    build.crit += item.crit ?? 0;
    build.adBonus += item.adBonus ?? 0;
    build.apBonus += item.apBonus ?? 0;
    build.attackSpeed += item.attackSpeed ?? 0;
    build.armorPenPercent = Math.min(0.75, build.armorPenPercent + (item.armorPenPercent ?? 0));
    build.magicPenPercent = Math.min(0.75, build.magicPenPercent + (item.magicPenPercent ?? 0));
    build.flatArmorPen += item.flatArmorPen ?? 0;
    build.flatMagicPen += item.flatMagicPen ?? 0;
    build.lifesteal += item.lifesteal ?? 0;
    build.critDamageMultiplier += item.critDamageBonus ?? 0;
    build.apMultiplierBonus += item.apMultiplierBonus ?? 0;
    build.executeThreshold = Math.max(build.executeThreshold, item.executeThreshold ?? 0);
    build.bork ||= Boolean(item.bork);
    build.kraken ||= Boolean(item.kraken);

    if (Array.isArray(item.onHitParts)) {
      build.onHitParts.push(...item.onHitParts.map(normalizePartDefinition));
    }

    if (Array.isArray(item.spellbladeParts)) {
      build.spellbladeParts.push(...item.spellbladeParts.map(normalizePartDefinition));
    }
  }

  build.attackSpeed = clampNumber(build.attackSpeed, 0.2, MAX_ATTACK_SPEED);
  build.name = items.map((item) => `${item.icon} ${item.name}`).join("  •  ") || "No items selected";
  build.tags = items.map((item) => item.tags).join(" · ") || "empty build";
  return build;
}

export function getTargetDamageMultiplier(target, damageType) {
  const genericTaken = target.damageTakenMultiplier ?? 1;
  const typeTaken =
    damageType === "physical"
      ? target.physicalDamageTakenMultiplier ?? 1
      : damageType === "magic"
        ? target.magicDamageTakenMultiplier ?? 1
        : target.trueDamageTakenMultiplier ?? 1;
  const genericReduction = 1 - clampNumber(target.damageReductionPercent ?? 0, 0, 0.95);
  const typeReduction =
    damageType === "physical"
      ? 1 - clampNumber(target.physicalDamageReductionPercent ?? 0, 0, 0.95)
      : damageType === "magic"
        ? 1 - clampNumber(target.magicDamageReductionPercent ?? 0, 0, 0.95)
        : 1 - clampNumber(target.trueDamageReductionPercent ?? 0, 0, 0.95);

  return Math.max(0, genericTaken * typeTaken * genericReduction * typeReduction);
}

export function damagePartFinal(part, target, build) {
  const targetMultiplier = getTargetDamageMultiplier(target, part.damageType);
  if (part.damageType === "true") return part.raw * targetMultiplier;
  const resistance = part.damageType === "physical" ? target.armor : target.mr;
  const penetration = part.damageType === "physical" ? build.armorPenPercent : build.magicPenPercent;
  const flatPenetration = part.damageType === "physical" ? build.flatArmorPen : build.flatMagicPen;
  return mitigation(part.raw, resistance, penetration, flatPenetration) * targetMultiplier;
}

function getStatValue(statName, ad, ap) {
  if (statName === "ad") return ad;
  if (statName === "ap") return ap;
  return 0;
}

function resolveRawPart(part, ad, ap) {
  return (part.flat ?? 0) + getStatValue(part.scalingStat, ad, ap) * (part.ratio ?? 0);
}

function shouldApplyOnHitPart(part, command, isAuto) {
  if (part.trigger === "spellOrAuto") return isAuto || command === "Q";
  if (part.trigger === "spell") return !isAuto;
  return isAuto;
}

function getCritMultiplier({ isAuto, build, critMode }) {
  if (!isAuto) return 1;
  if (critMode === "none") return 1;
  if (critMode === "guaranteed") return build.critDamageMultiplier;
  const critChance = clampNumber(build.crit, 0, 100) / 100;
  return 1 + critChance * (build.critDamageMultiplier - 1);
}

function getEventReliability({ command, hitChance, commandHitChances }) {
  const globalReliability = clampNumber(hitChance, 0, 100) / 100;
  const commandHitChance = commandHitChances?.[command];
  if (commandHitChance === undefined || commandHitChance === null) return globalReliability;
  return globalReliability * (clampNumber(commandHitChance, 0, 100) / 100);
}

export function simulateBuild({ champion, combo, baseAd, baseAp, target, build, hitChance, critMode, commandHitChances = {} }) {
  const commands = parseCombo(combo, champion.abilities);
  const ad = baseAd + build.adBonus;
  const ap = (baseAp + build.apBonus) * (1 + build.apMultiplierBonus);
  const reliability = clampNumber(hitChance, 0, 100) / 100;

  let time = 0;
  let targetHpForProcs = target.hp;
  let scriptDamage = 0;
  let effectiveDamage = 0;
  let autos = 0;
  let tempoStacks = 0;
  let scriptSelfHealing = 0;
  let selfHealing = 0;
  let nextSpellbladeReadyAt = 0;
  let spellbladeQueued = false;
  let timeToKillMs = null;

  const sourceTotals = {
    "Autos + crit": 0,
    "Spell combo": 0,
    "On-hit": 0,
    "Every 3rd auto": 0,
    "Current HP proc": 0,
    Execute: 0,
  };
  const effectiveSourceTotals = {
    "Autos + crit": 0,
    "Spell combo": 0,
    "On-hit": 0,
    "Every 3rd auto": 0,
    "Current HP proc": 0,
    Execute: 0,
  };
  const byType = { physical: 0, magic: 0, true: 0 };
  const effectiveByType = { physical: 0, magic: 0, true: 0 };
  const timeline = [];

  for (const command of commands) {
    const ability = champion.abilities[command];
    const isAuto = command === "AA";
    const castAt = time;

    if (!isAuto && build.spellbladeParts.length > 0 && castAt >= nextSpellbladeReadyAt) {
      spellbladeQueued = true;
      nextSpellbladeReadyAt = castAt + SHEEN_COOLDOWN_MS;
    }

    if (isAuto) autos += 1;

    const critMultiplier = getCritMultiplier({ isAuto, build, critMode });
    const scalingValue = ability.scalingStat === "ad" ? ad : ap;
    const baseRaw = isAuto ? ad * critMultiplier : ability.base + ability.ratio * scalingValue;
    const parts = [{ label: ability.source, raw: baseRaw, damageType: ability.damageType, source: ability.source }];

    for (const onHitPart of build.onHitParts) {
      if (shouldApplyOnHitPart(onHitPart, command, isAuto)) {
        parts.push({
          label: onHitPart.label,
          raw: resolveRawPart(onHitPart, ad, ap),
          damageType: onHitPart.damageType,
          source: onHitPart.source,
        });
      }
    }

    if (isAuto && spellbladeQueued) {
      for (const spellbladePart of build.spellbladeParts) {
        parts.push({
          label: spellbladePart.label,
          raw: resolveRawPart(spellbladePart, ad, ap),
          damageType: spellbladePart.damageType,
          source: spellbladePart.source,
        });
      }
      spellbladeQueued = false;
    }

    if ((command === "Q" || isAuto) && build.bork) {
      parts.push({
        label: "BORK",
        raw: Math.max(15, targetHpForProcs * 0.06),
        damageType: "physical",
        source: "Current HP proc",
      });
    }

    if (isAuto && build.kraken && autos % 3 === 0) {
      parts.push({ label: "Kraken", raw: 280, damageType: "physical", source: "Every 3rd auto" });
    }

    tempoStacks = Math.min(6, tempoStacks + (isAuto ? 1 : 0));
    const tempoAmp = 1 + tempoStacks * 0.008;
    const resolved = parts.map((part) => {
      const raw = part.raw * tempoAmp;
      const finalDamage = damagePartFinal({ ...part, raw }, target, build);
      return { ...part, raw, finalDamage };
    });

    const eventScriptDamage = resolved.reduce((sum, part) => sum + part.finalDamage, 0);
    const eventReliability = getEventReliability({ command, hitChance, commandHitChances });
    const reliableEventScriptDamage = eventScriptDamage * eventReliability;
    const remainingBeforeEvent = Math.max(0, target.hp - effectiveDamage);
    const reliableEventEffectiveDamage = Math.min(remainingBeforeEvent, reliableEventScriptDamage);
    const remainingAfterEvent = Math.max(0, remainingBeforeEvent - reliableEventEffectiveDamage);
    const executeThresholdHp = target.hp * build.executeThreshold;
    const executeDamage =
      build.executeThreshold > 0 &&
      remainingAfterEvent > 0 &&
      remainingAfterEvent <= executeThresholdHp &&
      reliableEventEffectiveDamage > 0
        ? remainingAfterEvent
        : 0;
    const totalEventEffectiveDamage = reliableEventEffectiveDamage + executeDamage;
    const effectiveScale = reliableEventScriptDamage > 0 ? reliableEventEffectiveDamage / reliableEventScriptDamage : 0;

    const eventScriptHealing = resolved
      .filter((part) => part.damageType === "physical")
      .reduce((sum, part) => sum + part.finalDamage * eventReliability * build.lifesteal, 0);
    const eventEffectiveHealing = resolved
      .filter((part) => part.damageType === "physical")
      .reduce((sum, part) => sum + part.finalDamage * eventReliability * effectiveScale * build.lifesteal, 0);

    for (const part of resolved) {
      const reliableFinal = part.finalDamage * eventReliability;
      sourceTotals[part.source] += reliableFinal;
      byType[part.damageType] += reliableFinal;
      effectiveSourceTotals[part.source] += reliableFinal * effectiveScale;
      effectiveByType[part.damageType] += reliableFinal * effectiveScale;
    }

    if (executeDamage > 0) {
      sourceTotals.Execute += executeDamage;
      effectiveSourceTotals.Execute += executeDamage;
      byType.true += executeDamage;
      effectiveByType.true += executeDamage;
    }

    scriptDamage += reliableEventScriptDamage + executeDamage;
    effectiveDamage += totalEventEffectiveDamage;
    scriptSelfHealing += eventScriptHealing;
    selfHealing += eventEffectiveHealing;
    targetHpForProcs = Math.max(0, targetHpForProcs - totalEventEffectiveDamage);

    const hitAt = time + ability.delay;
    if (timeToKillMs === null && effectiveDamage >= target.hp) {
      timeToKillMs = hitAt;
    }

    timeline.push({
      time: hitAt,
      command,
      name: ability.name,
      raw: resolved.reduce((sum, part) => sum + part.raw, 0) * eventReliability,
      finalDamage: reliableEventScriptDamage + executeDamage,
      effectiveDamage: totalEventEffectiveDamage,
      targetHp: Math.max(0, target.hp - effectiveDamage),
      healing: eventEffectiveHealing,
      scriptHealing: eventScriptHealing,
      parts: [
        ...resolved.map((part) => ({
          ...part,
          raw: part.raw * eventReliability,
          finalDamage: part.finalDamage * eventReliability,
          effectiveDamage: part.finalDamage * eventReliability * effectiveScale,
        })),
        ...(executeDamage > 0
          ? [{
              label: "Execute Threshold",
              raw: executeDamage,
              finalDamage: executeDamage,
              effectiveDamage: executeDamage,
              damageType: "true",
              source: "Execute",
            }]
          : []),
      ],
      notes: [`Tempo ${tempoStacks}`, `Crit ${critMode}`, `Hit ${Math.round(eventReliability * 100)}%`],
    });

    time = hitAt + (isAuto ? Math.round(1000 / Math.max(0.2, build.attackSpeed)) : ability.castLock);
  }

  const durationSeconds = Math.max(0.25, time / 1000);
  const timeToKillSeconds = timeToKillMs === null ? null : Math.max(0.25, timeToKillMs / 1000);
  const effectiveDps = timeToKillSeconds === null ? effectiveDamage / durationSeconds : effectiveDamage / timeToKillSeconds;

  return {
    build,
    ad,
    ap,
    total: scriptDamage,
    scriptDamage,
    effectiveDamage,
    overkillDamage: Math.max(0, scriptDamage - effectiveDamage),
    dps: scriptDamage / durationSeconds,
    effectiveDps,
    scriptSelfHealing,
    selfHealing,
    targetHp: Math.max(0, target.hp - effectiveDamage),
    killConfirmed: effectiveDamage >= target.hp,
    timeToKillMs,
    sourceTotals,
    effectiveSourceTotals,
    byType,
    effectiveByType,
    timeline,
    durationMs: time,
    reliability,
  };
}

function normalize(results, selector) {
  const values = results.map(selector);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(1, max - min);
  return results.reduce((map, result) => {
    map[result.build.id] = (selector(result) - min) / spread;
    return map;
  }, {});
}

export function scoreResults(results, target, intent) {
  const intentWeights = {
    Burst: { scriptDamage: 0.34, effectiveDps: 0.23, antiTank: 0.07, sustain: 0.04, execution: 0.32 },
    DPS: { scriptDamage: 0.22, effectiveDps: 0.42, antiTank: 0.08, sustain: 0.06, execution: 0.22 },
    "Anti-Tank": { scriptDamage: 0.2, effectiveDps: 0.24, antiTank: 0.34, sustain: 0.03, execution: 0.19 },
    Sustain: { scriptDamage: 0.14, effectiveDps: 0.16, antiTank: 0.04, sustain: 0.48, execution: 0.18 },
    Hybrid: { scriptDamage: 0.24, effectiveDps: 0.28, antiTank: 0.17, sustain: 0.08, execution: 0.23 },
  };

  const weights = intentWeights[intent] ?? intentWeights.Hybrid;
  const scriptDamage = normalize(results, (r) => r.scriptDamage);
  const effectiveDps = normalize(results, (r) => r.effectiveDps);
  const antiTank = normalize(
    results,
    (r) =>
      (r.effectiveSourceTotals?.["Current HP proc"] ?? r.sourceTotals["Current HP proc"]) +
      (r.effectiveSourceTotals?.["Every 3rd auto"] ?? r.sourceTotals["Every 3rd auto"]) +
      r.build.armorPenPercent * (target.armor + target.hp / 40) +
      r.build.flatArmorPen * 2 +
      r.build.magicPenPercent * Math.max(0, target.mr) * 0.5 +
      r.build.flatMagicPen * 1.5
  );
  const sustain = normalize(results, (r) => r.selfHealing);
  const execution = normalize(results, (r) => {
    if (!r.killConfirmed) return Math.max(0, 1 - r.targetHp / Math.max(1, target.hp));
    const timeScore = 1 - (r.timeToKillMs ?? r.durationMs) / Math.max(1, r.durationMs + 1000);
    return 1 + Math.max(0, timeScore);
  });

  return results
    .map((result) => ({
      ...result,
      score: Math.round(
        1000 *
          (scriptDamage[result.build.id] * weights.scriptDamage +
            effectiveDps[result.build.id] * weights.effectiveDps +
            antiTank[result.build.id] * weights.antiTank +
            sustain[result.build.id] * weights.sustain +
            execution[result.build.id] * weights.execution)
      ),
    }))
    .sort((a, b) => b.score - a.score);
}

export function getSimulationResults({ champion, combo, baseAd, baseAp, target, itemIds, hitChance, critMode, intent, commandHitChances = {} }) {
  const builds = [buildFromItems(itemIds, "Custom Loadout"), ...presetBuilds.map(([label, ids]) => buildFromItems(ids, label))];
  return scoreResults(
    builds.map((build) => simulateBuild({ champion, combo, baseAd, baseAp, target, build, hitChance, critMode, commandHitChances })),
    target,
    intent
  );
}

export function recommendItemSwaps({ champion, combo, baseAd, baseAp, target, itemIds, hitChance, critMode, intent, commandHitChances = {}, limit = 5 }) {
  const currentBuild = buildFromItems(itemIds, "Current Custom");
  const candidates = [];
  const candidateIds = Object.keys(itemCatalog).filter((id) => id !== "none");
  const seen = new Set();

  for (let slotIndex = 0; slotIndex < itemIds.length; slotIndex += 1) {
    for (const candidateId of candidateIds) {
      if (candidateId === itemIds[slotIndex]) continue;
      if (itemIds.includes(candidateId)) continue;

      const nextItemIds = itemIds.map((id, index) => (index === slotIndex ? candidateId : id));
      const signature = nextItemIds.join("|");
      if (seen.has(signature)) continue;
      seen.add(signature);

      candidates.push({
        slotIndex,
        currentItemId: itemIds[slotIndex],
        candidateId,
        itemIds: nextItemIds,
        build: buildFromItems(nextItemIds, `Swap slot ${slotIndex + 1} ${candidateId}`),
      });
    }
  }

  const resultPool = [
    simulateBuild({ champion, combo, baseAd, baseAp, target, build: currentBuild, hitChance, critMode, commandHitChances }),
    ...candidates.map((candidate) => simulateBuild({ champion, combo, baseAd, baseAp, target, build: candidate.build, hitChance, critMode, commandHitChances })),
  ];

  const scoredPool = scoreResults(resultPool, target, intent);
  const scoredByBuildId = new Map(scoredPool.map((result) => [result.build.id, result]));
  const currentResult = scoredByBuildId.get(currentBuild.id);

  return candidates
    .map((candidate) => {
      const candidateResult = scoredByBuildId.get(candidate.build.id);
      return {
        slotIndex: candidate.slotIndex,
        fromId: candidate.currentItemId,
        toId: candidate.candidateId,
        from: itemCatalog[candidate.currentItemId] ?? itemCatalog.none,
        to: itemCatalog[candidate.candidateId],
        itemIds: candidate.itemIds,
        deltaDamage: candidateResult.scriptDamage - currentResult.scriptDamage,
        deltaEffectiveDamage: candidateResult.effectiveDamage - currentResult.effectiveDamage,
        deltaDps: candidateResult.effectiveDps - currentResult.effectiveDps,
        deltaHealing: candidateResult.selfHealing - currentResult.selfHealing,
        deltaScore: candidateResult.score - currentResult.score,
        candidateResult,
      };
    })
    .filter((recommendation) => recommendation.deltaScore > 0 || recommendation.deltaEffectiveDamage > 0 || recommendation.deltaDamage > 0 || recommendation.deltaDps > 0 || recommendation.deltaHealing > 0)
    .sort((a, b) => b.deltaScore - a.deltaScore || b.deltaDamage - a.deltaDamage || b.deltaDps - a.deltaDps)
    .slice(0, limit);
}

export function getWarnings({ champion, build, target, combo, hitChance }) {
  const parsed = parseCombo(combo, champion.abilities);
  const warnings = [];
  if (parsed.length === 0) warnings.push("No valid damage commands in combo.");
  if (hitChance < 70) warnings.push("Low hit chance: reliability is weak.");
  if (target.armor > 170 && build.armorPenPercent < 0.25 && build.flatArmorPen < 15) warnings.push("High armor target: consider armor penetration.");
  if (target.mr > 170 && build.magicPenPercent < 0.25 && build.flatMagicPen < 15) warnings.push("High MR target: consider magic penetration.");
  if (champion.profile === "mage" && build.adBonus > build.apBonus * 1.4) warnings.push("AD-heavy build on mage profile may be inefficient.");
  if ((champion.profile === "marksman" || champion.profile === "crit") && build.apBonus > build.adBonus * 1.4) warnings.push("AP-heavy build on marksman profile may be inefficient.");
  return warnings;
}

export function runDebugTests() {
  const jinx = champions.find((champion) => champion.id === "Jinx") ?? champions[0];
  const build = buildFromItems(["kraken", "bork", "ldr", "none", "none", "none"]);
  const target = { ...targetPresets.Rift };
  const simulation = simulateBuild({ champion: jinx, combo: jinx.defaultCombo, baseAd: jinx.baseAd, baseAp: jinx.baseAp, target, build, hitChance: 100, critMode: "expected" });

  return [
    { name: "50+ champions loaded", pass: champions.length >= 50 },
    { name: "Item build supports 6 slots with empty slots", pass: buildFromItems(["kraken", "bork", "ldr", "ie", "bt", "none"]).items.length === 5 },
    { name: "Combo parser ignores invalid commands", pass: parseCombo("AA > Q > BAD > R", jinx.abilities).join(",") === "AA,Q,R" },
    { name: "Mitigation returns less than raw against positive armor", pass: mitigation(100, 100, 0) === 50 },
    { name: "Simulation produces damage and timeline events", pass: simulation.scriptDamage > 0 && simulation.timeline.length > 0 },
    { name: "Effective damage is capped by target HP", pass: simulation.effectiveDamage <= target.hp },
    { name: "Hit chance of zero removes expected total damage", pass: simulateBuild({ champion: jinx, combo: "AA > Q", baseAd: jinx.baseAd, baseAp: jinx.baseAp, target, build, hitChance: 0, critMode: "expected" }).scriptDamage === 0 },
    { name: "True damage ignores resistance", pass: damagePartFinal({ raw: 100, damageType: "true" }, { hp: 1000, armor: 999, mr: 999 }, build) === 100 },
    { name: "Item swap advisor returns upgrade candidates", pass: recommendItemSwaps({ champion: jinx, combo: jinx.defaultCombo, baseAd: jinx.baseAd, baseAp: jinx.baseAp, target, itemIds: ["none", "none", "none", "none", "none", "none"], hitChance: 100, critMode: "expected", intent: "DPS" }).length > 0 },
    { name: "Target damage multiplier increases final damage", pass: damagePartFinal({ raw: 100, damageType: "physical" }, { hp: 1000, armor: 0, mr: 0, damageTakenMultiplier: 1.2 }, build) === 120 },
  ];
}
