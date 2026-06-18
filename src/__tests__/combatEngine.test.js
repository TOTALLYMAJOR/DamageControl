import { describe, expect, it } from "vitest";
import {
  buildFromItems,
  champions,
  damagePartFinal,
  effectiveResistanceAfterPenetration,
  getTargetDamageMultiplier,
  mitigation,
  parseCombo,
  runDebugTests,
  simulateBuild,
  targetPresets,
  getWarnings,
  recommendItemSwaps,
} from "../lib/combatEngine.js";

const jinx = champions.find((champion) => champion.id === "Jinx");

describe("combat engine", () => {
  it("loads at least 50 champions", () => {
    expect(champions.length).toBeGreaterThanOrEqual(50);
  });

  it("parses valid combo commands and ignores invalid commands", () => {
    expect(parseCombo("AA > Q > BAD > R", jinx.abilities)).toEqual(["AA", "Q", "R"]);
  });

  it("mitigates positive resistance correctly", () => {
    expect(mitigation(100, 100, 0)).toBe(50);
  });

  it("keeps true damage unmitigated", () => {
    const build = buildFromItems(["ldr"]);
    expect(damagePartFinal({ raw: 100, damageType: "true" }, { armor: 999, mr: 999 }, build)).toBe(100);
  });

  it("supports six item slots with empty slot excluded from stats", () => {
    const build = buildFromItems(["kraken", "bork", "ldr", "ie", "bt", "none"]);
    expect(build.items.length).toBe(5);
    expect(build.adBonus).toBeGreaterThan(0);
  });

  it("runs a complete simulation", () => {
    const build = buildFromItems(["kraken", "bork", "ldr", "ie", "bt", "none"]);
    const result = simulateBuild({
      champion: jinx,
      combo: jinx.defaultCombo,
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "expected",
    });
    expect(result.scriptDamage).toBeGreaterThan(0);
    expect(result.effectiveDamage).toBeGreaterThan(0);
    expect(result.timeline.length).toBeGreaterThan(0);
  });

  it("caps effective damage to target HP while preserving script damage and overkill", () => {
    const build = buildFromItems(["kraken", "bork", "ldr", "ie", "bt", "none"]);
    const target = { hp: 500, armor: 20, mr: 20, label: "Low HP target" };
    const result = simulateBuild({
      champion: jinx,
      combo: jinx.defaultCombo,
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target,
      build,
      hitChance: 100,
      critMode: "guaranteed",
    });
    expect(result.scriptDamage).toBeGreaterThan(target.hp);
    expect(result.effectiveDamage).toBe(target.hp);
    expect(result.overkillDamage).toBeGreaterThan(0);
    expect(result.timeToKillMs).not.toBeNull();
  });

  it("models magic on-hit as magic damage mitigated by MR", () => {
    const build = buildFromItems(["wits"]);
    const lowMrTarget = { hp: 3000, armor: 40, mr: 0, label: "Low MR" };
    const highMrTarget = { hp: 3000, armor: 40, mr: 200, label: "High MR" };

    const lowMr = simulateBuild({
      champion: jinx,
      combo: "AA",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: lowMrTarget,
      build,
      hitChance: 100,
      critMode: "none",
    });
    const highMr = simulateBuild({
      champion: jinx,
      combo: "AA",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: highMrTarget,
      build,
      hitChance: 100,
      critMode: "none",
    });

    expect(lowMr.byType.magic).toBeGreaterThan(highMr.byType.magic);
    expect(lowMr.timeline[0].parts.some((part) => part.label === "Wit's End" && part.damageType === "magic")).toBe(true);
  });

  it("uses spellblade as next-auto with cooldown instead of every spell hit", () => {
    const build = buildFromItems(["trinity"]);
    const result = simulateBuild({
      champion: jinx,
      combo: "Q > AA > Q > AA",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "none",
    });
    const spellbladeParts = result.timeline.flatMap((event) => event.parts).filter((part) => part.label === "Trinity Spellblade");
    expect(spellbladeParts.length).toBe(1);
  });

  it("caps lifesteal healing to effective physical damage instead of overkill script damage", () => {
    const build = buildFromItems(["bt", "ie", "kraken"]);
    const tinyTarget = { hp: 150, armor: 0, mr: 0, label: "Tiny target" };
    const result = simulateBuild({
      champion: jinx,
      combo: "AA > AA > AA > AA",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: tinyTarget,
      build,
      hitChance: 100,
      critMode: "guaranteed",
    });

    expect(result.scriptSelfHealing).toBeGreaterThan(result.selfHealing);
    expect(result.selfHealing).toBeLessThanOrEqual(tinyTarget.hp * build.lifesteal + 0.0001);
  });

  it("uses command-level hit chance for expected damage", () => {
    const build = buildFromItems(["kraken"]);
    const fullReliability = simulateBuild({
      champion: jinx,
      combo: "AA > Q",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "none",
    });
    const qMisses = simulateBuild({
      champion: jinx,
      combo: "AA > Q",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "none",
      commandHitChances: { Q: 0 },
    });

    expect(qMisses.scriptDamage).toBeLessThan(fullReliability.scriptDamage);
    expect(qMisses.timeline.find((event) => event.command === "Q").finalDamage).toBe(0);
  });

  it("does not recommend duplicate items into empty slots", () => {
    const recommendations = recommendItemSwaps({
      champion: jinx,
      combo: jinx.defaultCombo,
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      itemIds: ["kraken", "bork", "none", "none", "none", "none"],
      hitChance: 100,
      critMode: "expected",
      intent: "DPS",
    });

    expect(recommendations.every((recommendation) => !["kraken", "bork"].includes(recommendation.toId))).toBe(true);
  });

  it("built-in debug tests all pass", () => {
    expect(runDebugTests().every((test) => test.pass)).toBe(true);
  });

  it("applies percent penetration before flat penetration", () => {
    expect(effectiveResistanceAfterPenetration(100, 0.3, 12)).toBeCloseTo(58);
    expect(mitigation(100, 100, 0.3, 12)).toBeCloseTo(63.2911, 3);
  });

  it("models lethality as flat armor penetration rather than percent penetration", () => {
    const noPen = buildFromItems(["none"]);
    const lethality = buildFromItems(["youmuu"]);
    const target = { hp: 3000, armor: 100, mr: 100, label: "Armor target" };

    const noPenDamage = damagePartFinal({ raw: 100, damageType: "physical" }, target, noPen);
    const lethalityDamage = damagePartFinal({ raw: 100, damageType: "physical" }, target, lethality);

    expect(lethality.flatArmorPen).toBeGreaterThan(0);
    expect(lethality.armorPenPercent).toBe(0);
    expect(lethalityDamage).toBeGreaterThan(noPenDamage);
  });

  it("applies Rabadon's AP multiplier to total AP used by AP spells", () => {
    const ahri = champions.find((champion) => champion.id === "Ahri");
    const noItems = buildFromItems(["none"]);
    const deathcap = buildFromItems(["rabadon"]);
    const target = { hp: 5000, armor: 50, mr: 50, label: "Training Dummy" };

    const baseline = simulateBuild({
      champion: ahri,
      combo: "Q",
      baseAd: ahri.baseAd,
      baseAp: ahri.baseAp,
      target,
      build: noItems,
      hitChance: 100,
      critMode: "none",
    });
    const amplified = simulateBuild({
      champion: ahri,
      combo: "Q",
      baseAd: ahri.baseAd,
      baseAp: ahri.baseAp,
      target,
      build: deathcap,
      hitChance: 100,
      critMode: "none",
    });

    expect(deathcap.apMultiplierBonus).toBeGreaterThan(0);
    expect(amplified.ap).toBeCloseTo((ahri.baseAp + deathcap.apBonus) * 1.3);
    expect(amplified.scriptDamage).toBeGreaterThan(baseline.scriptDamage);
  });

  it("caps attack speed at the engine maximum", () => {
    const fastBuild = buildFromItems(["kraken", "bork", "rageblade", "wits", "nashor", "trinity"]);
    expect(fastBuild.attackSpeed).toBeLessThanOrEqual(2.5);
  });

  it("models collector-style execute threshold as effective true execute damage", () => {
    const collectorBuild = buildFromItems(["collector"]);
    const target = { hp: 370, armor: 0, mr: 0, label: "Execute Target" };
    const result = simulateBuild({
      champion: jinx,
      combo: "AA",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target,
      build: collectorBuild,
      hitChance: 100,
      critMode: "guaranteed",
    });

    const executePart = result.timeline.flatMap((event) => event.parts).find((part) => part.label === "Execute Threshold");
    expect(collectorBuild.executeThreshold).toBe(0.05);
    expect(result.killConfirmed).toBe(true);
    expect(executePart).toBeTruthy();
    expect(result.effectiveSourceTotals.Execute).toBeGreaterThan(0);
  });

  it("produces warnings for low reliability and armor mismatch", () => {
    const build = buildFromItems(["kraken", "bork", "none", "none", "none", "none"]);
    const warnings = getWarnings({
      champion: jinx,
      build,
      target: { hp: 3000, armor: 240, mr: 60, label: "Armor Stack" },
      combo: jinx.defaultCombo,
      hitChance: 55,
    });

    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings.some((warning) => warning.includes("Low hit chance"))).toBe(true);
    expect(warnings.some((warning) => warning.includes("High armor"))).toBe(true);
  });

  it("recommends item swaps with normalized candidate-pool scoring", () => {
    const recommendations = recommendItemSwaps({
      champion: jinx,
      combo: jinx.defaultCombo,
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      itemIds: ["none", "none", "none", "none", "none", "none"],
      hitChance: 100,
      critMode: "expected",
      intent: "DPS",
    });

    expect(recommendations.length).toBeGreaterThan(0);
    expect(Number.isFinite(recommendations[0].deltaScore)).toBe(true);
    expect(recommendations[0].deltaDamage).toBeGreaterThanOrEqual(0);
  });
  it("applies target damage taken multipliers after mitigation", () => {
    const build = buildFromItems(["none"]);
    const normalTarget = { hp: 1000, armor: 0, mr: 0, label: "Normal" };
    const vulnerableTarget = { hp: 1000, armor: 0, mr: 0, label: "Vulnerable", damageTakenMultiplier: 1.2 };
    const reducedTarget = { hp: 1000, armor: 0, mr: 0, label: "Reduced", physicalDamageReductionPercent: 0.25 };

    expect(getTargetDamageMultiplier(vulnerableTarget, "physical")).toBeCloseTo(1.2);
    expect(damagePartFinal({ raw: 100, damageType: "physical" }, vulnerableTarget, build)).toBeCloseTo(120);
    expect(damagePartFinal({ raw: 100, damageType: "physical" }, reducedTarget, build)).toBeCloseTo(75);
    expect(damagePartFinal({ raw: 100, damageType: "magic" }, reducedTarget, build)).toBeCloseTo(damagePartFinal({ raw: 100, damageType: "magic" }, normalTarget, build));
  });

  it("uses command-level hit chance in timeline raw and final damage display", () => {
    const build = buildFromItems(["none"]);
    const full = simulateBuild({
      champion: jinx,
      combo: "Q",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "none",
      commandHitChances: { Q: 100 },
    });
    const half = simulateBuild({
      champion: jinx,
      combo: "Q",
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      build,
      hitChance: 100,
      critMode: "none",
      commandHitChances: { Q: 50 },
    });

    expect(half.timeline[0].raw).toBeCloseTo(full.timeline[0].raw * 0.5);
    expect(half.timeline[0].finalDamage).toBeCloseTo(full.timeline[0].finalDamage * 0.5);
    expect(half.scriptDamage).toBeCloseTo(full.scriptDamage * 0.5);
  });

  it("does not warn about armor mismatch when flat penetration is already present", () => {
    const build = buildFromItems(["youmuu", "eclipse"]);
    const warnings = getWarnings({
      champion: jinx,
      build,
      target: { hp: 3000, armor: 240, mr: 60, label: "Armor Stack" },
      combo: jinx.defaultCombo,
      hitChance: 100,
    });

    expect(warnings.some((warning) => warning.includes("High armor"))).toBe(false);
  });

  it("item swap recommendations expose item ids for deterministic UI handling", () => {
    const recommendations = recommendItemSwaps({
      champion: jinx,
      combo: jinx.defaultCombo,
      baseAd: jinx.baseAd,
      baseAp: jinx.baseAp,
      target: targetPresets.Rift,
      itemIds: ["none", "none", "none", "none", "none", "none"],
      hitChance: 100,
      critMode: "expected",
      intent: "DPS",
    });

    expect(recommendations[0].toId).toBeTruthy();
    expect(recommendations[0].fromId).toBeTruthy();
  });

});
