import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Crown,
  Crosshair,
  Flame,
  Gauge,
  Info,
  Layers3,
  Play,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import {
  buildFromItems,
  champions,
  clampNumber,
  getSimulationResults,
  getWarnings,
  recommendItemSwaps,
  itemCatalog,
  presetBuilds,
  targetPresets,
} from "./lib/combatEngine.js";

function StatChip({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-cyan-300/15 bg-[#071d2a]/90 px-3 py-2 shadow-[0_0_18px_rgba(34,211,238,0.08)]">
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-cyan-300">
        <Icon size={13} />
        {label}
      </div>
      <div className="mt-1 text-xl font-black text-slate-100">{value}</div>
    </div>
  );
}

function CommandButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`rounded border px-4 py-1 text-[11px] font-black uppercase tracking-widest transition ${
        active ? "border-cyan-300 bg-cyan-300/20 text-white" : "border-cyan-900 bg-[#061522] text-cyan-200 hover:border-cyan-400"
      }`}
    >
      {children}
    </button>
  );
}

function TargetCard({ active, title, subtitle, icon, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`group relative min-h-36 overflow-hidden rounded-[2rem] border p-4 text-center transition ${
        active ? "border-cyan-300 bg-cyan-300/10 shadow-[0_0_35px_rgba(34,211,238,0.24)]" : "border-cyan-900/70 bg-[#071d2a]/80 hover:border-cyan-400/70"
      }`}
    >
      <div className="absolute inset-x-8 top-6 h-20 rounded-full bg-cyan-300/10 blur-2xl" />
      <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/70 bg-[#0a1625] text-3xl shadow-[inset_0_0_18px_rgba(251,191,36,0.2)]">{icon}</div>
      <div className="relative mt-3 text-xs font-black uppercase tracking-widest text-slate-100">{title}</div>
      <div className="relative mt-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200/80">{subtitle}</div>
    </button>
  );
}

function BarRow({ label, value, max }) {
  return (
    <div className="grid grid-cols-[110px_1fr_52px] items-center gap-3 text-xs">
      <span className="truncate text-slate-300">{label}</span>
      <div className="h-2 rounded-full bg-cyan-950">
        <div className="h-2 rounded-full bg-cyan-300" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
      </div>
      <strong className="text-right text-cyan-100">{Math.round(value)}</strong>
    </div>
  );
}

function BuildCard({ result, active, title }) {
  return (
    <div className={`rounded-2xl border p-3 ${active ? "border-cyan-300 bg-cyan-300/10 shadow-[0_0_22px_rgba(34,211,238,0.18)]" : "border-cyan-900 bg-[#071d2a]/80"}`}>
      <div className="text-[10px] font-black uppercase tracking-widest text-cyan-300">{title}</div>
      <div className="mt-1 font-black text-white">{result.build.label}</div>
      <div className="mt-1 min-h-10 text-xs text-slate-400">{result.build.name}</div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded border border-cyan-900 p-2">Script <strong className="float-right text-cyan-100">{Math.round(result.scriptDamage ?? result.total)}</strong></div>
        <div className="rounded border border-cyan-900 p-2">Eff DPS <strong className="float-right text-cyan-100">{Math.round(result.effectiveDps ?? result.dps)}</strong></div>
        <div className="rounded border border-cyan-900 p-2">Eff Dmg <strong className="float-right text-cyan-100">{Math.round(result.effectiveDamage ?? result.total)}</strong></div>
        <div className="rounded border border-cyan-900 p-2">Score <strong className="float-right text-cyan-100">{result.score}</strong></div>
      </div>
      <div className={`mt-3 rounded-lg p-2 text-center text-[11px] font-black ${result.killConfirmed ? "bg-emerald-400/15 text-emerald-200" : "bg-rose-400/15 text-rose-200"}`}>
        {result.killConfirmed ? "LETHAL WINDOW" : `${Math.round(result.targetHp)} HP REMAINS`}
      </div>
    </div>
  );
}

function ChampionDrawer({ champion }) {
  return (
    <div className="rounded-2xl border border-cyan-900 bg-[#03101a] p-4">
      <div className="text-xs font-black uppercase tracking-widest text-cyan-300">Champion Intel</div>
      <div className="mt-3 flex items-center gap-3">
        <div className="text-5xl">{champion.icon}</div>
        <div>
          <div className="text-2xl font-black">{champion.name}</div>
          <div className="text-sm text-slate-400">{champion.role} · {champion.profile}</div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-5 gap-2">
        {Object.values(champion.abilities).map((ability) => (
          <div key={ability.key} className="rounded-xl border border-cyan-900 bg-[#092033] p-2 text-center">
            <strong>{ability.key}</strong>
            <div className="text-[10px] text-slate-400">{ability.damageType}</div>
            <div className="text-[10px] text-cyan-200">{ability.scalingStat.toUpperCase()} × {ability.ratio}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LeagueCommandCenter() {
  const [mode, setMode] = useState("Combat");
  const [championId, setChampionId] = useState("Jinx");
  const champion = champions.find((entry) => entry.id === championId) ?? champions[0];
  const [combo, setCombo] = useState(champion.defaultCombo);
  const [baseAd, setBaseAd] = useState(champion.baseAd);
  const [baseAp, setBaseAp] = useState(champion.baseAp);
  const [targetKey, setTargetKey] = useState("Rift");
  const [customTarget, setCustomTarget] = useState(targetPresets.Rift);
  const [intent, setIntent] = useState("DPS");
  const [hitChance, setHitChance] = useState(100);
  const [critMode, setCritMode] = useState("expected");
  const [commandHitChances, setCommandHitChances] = useState({ AA: 100, Q: 100, W: 100, E: 100, R: 100 });
  const [itemIds, setItemIds] = useState(["kraken", "bork", "ldr", "ie", "bt", "none"]);
  const [championSearch, setChampionSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [hasRun, setHasRun] = useState(true);
  const [savedScenarios, setSavedScenarios] = useState([]);

  const selectedTarget = targetKey === "Custom" ? customTarget : targetPresets[targetKey];
  const safeTarget = useMemo(
    () => ({
      hp: clampNumber(selectedTarget.hp, 1, 10000),
      armor: clampNumber(selectedTarget.armor, -100, 500),
      mr: clampNumber(selectedTarget.mr, -100, 500),
      label: selectedTarget.label ?? "Custom Target",
      damageTakenMultiplier: selectedTarget.damageTakenMultiplier ?? 1,
      physicalDamageTakenMultiplier: selectedTarget.physicalDamageTakenMultiplier ?? 1,
      magicDamageTakenMultiplier: selectedTarget.magicDamageTakenMultiplier ?? 1,
      damageReductionPercent: selectedTarget.damageReductionPercent ?? 0,
    }),
    [selectedTarget]
  );

  const filteredChampions = useMemo(
    () => champions.filter((entry) => (roleFilter === "all" || entry.profile === roleFilter) && `${entry.name} ${entry.role}`.toLowerCase().includes(championSearch.toLowerCase())),
    [championSearch, roleFilter]
  );

  const results = useMemo(
    () => getSimulationResults({ champion, combo, baseAd, baseAp, target: safeTarget, itemIds, hitChance, critMode, intent, commandHitChances }),
    [champion, combo, baseAd, baseAp, safeTarget, itemIds, hitChance, critMode, intent, commandHitChances]
  );

  const leader = results[0];
  const customResult = results.find((result) => result.build.label === "Custom Loadout") ?? leader;
  const topPreset = results.find((result) => result.build.label !== "Custom Loadout") ?? leader;
  const antiTank = results.find((result) => result.build.label.includes("LDR") || result.build.label.includes("BORK")) ?? topPreset;
  const displayedSourceTotals = leader.effectiveSourceTotals ?? leader.sourceTotals;
  const displayedByType = leader.effectiveByType ?? leader.byType;
  const maxSource = Math.max(...Object.values(displayedSourceTotals), 1);
  const physicalShare = leader.effectiveDamage ? Math.round((displayedByType.physical / leader.effectiveDamage) * 100) : 0;
  const magicShare = leader.effectiveDamage ? Math.round((displayedByType.magic / leader.effectiveDamage) * 100) : 0;
  const customRank = results.findIndex((result) => result.build.label === "Custom Loadout") + 1;
  const warnings = getWarnings({ champion, build: buildFromItems(itemIds, "Custom Loadout"), target: safeTarget, combo, hitChance });
  const swapRecommendations = useMemo(
    () => recommendItemSwaps({ champion, combo, baseAd, baseAp, target: safeTarget, itemIds, hitChance, critMode, intent, commandHitChances, limit: 4 }),
    [champion, combo, baseAd, baseAp, safeTarget, itemIds, hitChance, critMode, intent, commandHitChances]
  );

  function chooseChampion(id) {
    const next = champions.find((entry) => entry.id === id) ?? champions[0];
    setChampionId(next.id);
    setCombo(next.defaultCombo);
    setBaseAd(next.baseAd);
    setBaseAp(next.baseAp);
    setHasRun(false);
  }

  function updateCustomTarget(key, value) {
    setTargetKey("Custom");
    setCustomTarget((current) => ({ ...current, label: "Custom Target", [key]: Number(value) }));
    setHasRun(false);
  }

  function saveScenario() {
    const id = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
    setSavedScenarios((current) => [
      {
        id,
        championId,
        championName: champion.name,
        championIcon: champion.icon,
        combo,
        targetKey,
        customTarget,
        intent,
        hitChance,
        critMode,
        commandHitChances,
        itemIds,
        damage: Math.round(customResult.effectiveDamage ?? customResult.total),
        score: customResult.score,
      },
      ...current,
    ].slice(0, 8));
  }

  function loadScenario(scenario) {
    const next = champions.find((entry) => entry.id === scenario.championId) ?? champion;
    setChampionId(next.id);
    setBaseAd(next.baseAd);
    setBaseAp(next.baseAp);
    setCombo(scenario.combo);
    setTargetKey(scenario.targetKey);
    setCustomTarget(scenario.customTarget);
    setIntent(scenario.intent);
    setHitChance(scenario.hitChance);
    setCritMode(scenario.critMode);
    setCommandHitChances(scenario.commandHitChances ?? { AA: 100, Q: 100, W: 100, E: 100, R: 100 });
    setItemIds(scenario.itemIds);
    setHasRun(true);
  }

  return (
    <div className="min-h-screen overflow-hidden bg-[#02080d] text-slate-100">
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(34,211,238,0.14),transparent_34%),linear-gradient(90deg,rgba(6,20,33,0.96),rgba(2,8,13,0.82)_50%,rgba(6,20,33,0.96)),radial-gradient(circle_at_15%_85%,rgba(20,184,166,0.18),transparent_30%)]" />
      <div className="fixed inset-0 opacity-25 [background-image:linear-gradient(rgba(34,211,238,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,.12)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div className="relative mx-auto max-w-[1500px] p-3">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-cyan-900/70 bg-[#061522]/90 px-3 py-2 shadow-[0_0_30px_rgba(34,211,238,0.08)]">
          <div className="flex gap-2">
            {["Party", "Lobby", "Combat"].map((entry) => (
              <CommandButton key={entry} active={mode === entry} onClick={() => setMode(entry)}>{entry}</CommandButton>
            ))}
          </div>
          <div className="hidden text-center md:block">
            <div className="text-[10px] font-black uppercase tracking-[0.45em] text-cyan-300">League Command Center V7</div>
            <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Command hit chance · target modifiers · effective scoring</div>
          </div>
          <div className="flex items-center gap-2 rounded border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-black text-amber-200"><Crown size={14} /> Custom #{customRank}</div>
        </header>

        <main className="grid min-h-[calc(100vh-76px)] gap-3 lg:grid-cols-[290px_1fr_330px]">
          <aside className="rounded-2xl border border-cyan-900/80 bg-[#061522]/95 p-3 shadow-[0_0_40px_rgba(8,145,178,0.12)]">
            <div className="mb-3 flex items-center justify-between">
              <div><div className="text-[10px] font-black uppercase tracking-widest text-cyan-300">Return to Champion Selection</div><h2 className="text-xl font-black">Champion Select</h2></div>
              <Users className="text-cyan-300" size={22} />
            </div>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-3 text-cyan-400" size={15} />
              <input value={championSearch} onChange={(event) => setChampionSearch(event.target.value)} placeholder="Search champion..." className="w-full rounded-xl border border-cyan-900 bg-[#03101a] py-2 pl-9 pr-3 text-sm outline-none focus:border-cyan-300" />
            </div>
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="mb-3 w-full rounded-xl border border-cyan-900 bg-[#03101a] p-2 text-sm font-bold outline-none focus:border-cyan-300">
              <option value="all">All profiles</option>
              <option value="marksman">Marksman</option>
              <option value="crit">Crit carry</option>
              <option value="mage">Mage</option>
              <option value="assassin">Assassin</option>
              <option value="fighter">Fighter</option>
              <option value="tank">Tank</option>
              <option value="support">Support</option>
              <option value="duelist">Duelist</option>
            </select>
            <div className="grid max-h-[520px] grid-cols-4 gap-2 overflow-auto pr-1">
              {filteredChampions.map((entry) => (
                <button key={entry.id} onClick={() => chooseChampion(entry.id)} title={`${entry.name} · ${entry.role}`} className={`rounded-xl border p-2 text-center transition ${entry.id === champion.id ? "border-amber-300 bg-amber-300/15 shadow-[0_0_20px_rgba(251,191,36,0.18)]" : "border-cyan-900 bg-[#092033] hover:border-cyan-300"}`}>
                  <div className="text-2xl">{entry.icon}</div>
                  <div className="truncate text-[10px] font-black">{entry.name}</div>
                </button>
              ))}
            </div>
          </aside>

          <section className="relative rounded-2xl border border-cyan-900/80 bg-[#061522]/90 p-4 shadow-[0_0_60px_rgba(8,145,178,0.13)]">
            <div className="absolute inset-x-16 top-0 h-24 rounded-full bg-cyan-300/10 blur-3xl" />
            <div className="relative mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300 bg-[#0a1625] text-5xl shadow-[inset_0_0_20px_rgba(251,191,36,0.2),0_0_30px_rgba(34,211,238,0.16)]">{champion.icon}</div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">Run Combat Simulation</div>
                  <h1 className="text-4xl font-black uppercase tracking-wide">{champion.name}</h1>
                  <p className="text-sm text-slate-400">{champion.role} · {safeTarget.label} · {intent} intent</p>
                </div>
              </div>
              <div className={`rounded-full border px-4 py-2 text-xs font-black uppercase tracking-widest ${hasRun ? "border-emerald-300/50 bg-emerald-400/10 text-emerald-200" : "border-amber-300/50 bg-amber-300/10 text-amber-200"}`}>{hasRun ? "SIM READY" : "CHANGES PENDING"}</div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatChip icon={Flame} label="Script" value={Math.round(leader.scriptDamage ?? leader.total)} />
              <StatChip icon={Gauge} label="Eff DPS" value={Math.round(leader.effectiveDps ?? leader.dps)} />
              <StatChip icon={Shield} label="HP Left" value={Math.round(leader.targetHp)} />
              <StatChip icon={Target} label="TTK" value={leader.timeToKillMs === null ? "—" : `${(leader.timeToKillMs / 1000).toFixed(1)}s`} />
            </div>

            <div className="relative grid gap-3 md:grid-cols-4">
              {Object.entries(targetPresets).slice(0, 4).map(([key, preset], index) => (
                <TargetCard key={key} active={targetKey === key} title={preset.label} subtitle={index === 2 ? "2v2v2v2" : "5v5"} icon={index === 0 ? "⚜️" : index === 1 ? "💠" : index === 2 ? "🎯" : "🛡️"} onClick={() => { setTargetKey(key); setHasRun(false); }} />
              ))}
            </div>

            {mode === "Party" && (
              <div className="mt-4 rounded-2xl border border-cyan-900 bg-[#03101a] p-4">
                <h3 className="mb-3 text-sm font-black uppercase tracking-widest text-cyan-200">Saved Party Scenarios</h3>
                {savedScenarios.length === 0 && <p className="text-sm text-slate-400">No saved scenarios yet. Save a setup from Combat mode.</p>}
                <div className="grid gap-2 md:grid-cols-2">
                  {savedScenarios.map((scenario) => (
                    <button key={scenario.id} onClick={() => loadScenario(scenario)} className="rounded-xl border border-cyan-900 bg-[#092033] p-3 text-left">
                      <div className="text-2xl">{scenario.championIcon}</div>
                      <strong>{scenario.championName}</strong>
                      <div className="text-xs text-slate-400">{scenario.damage} damage · score {scenario.score}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === "Lobby" && (
              <div className="mt-4 grid gap-3 xl:grid-cols-2">
                <ChampionDrawer champion={champion} />
                <div className="rounded-2xl border border-cyan-900 bg-[#03101a] p-4">
                  <div className="text-xs font-black uppercase tracking-widest text-cyan-300">Draft Recommendation</div>
                  <p className="mt-3 text-sm text-slate-400">Use Lobby mode to pick champion, matchup, intent, and loadout before running the detailed combat timeline.</p>
                  <div className="mt-3 space-y-2">
                    {warnings.length === 0 ? <div className="rounded-xl border border-emerald-300/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">No major warnings for this setup.</div> : warnings.map((warning) => <div key={warning} className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-200"><AlertTriangle className="mr-2 inline" size={15} />{warning}</div>)}
                  </div>
                </div>
              </div>
            )}

            {mode === "Combat" && (
              <>
                <div className="relative mt-4 grid gap-3 xl:grid-cols-[1fr_360px]">
                  <div className="rounded-2xl border border-cyan-900/70 bg-[#03101a]/90 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200"><Swords size={16} /> Combat Script</h3>
                      <button onClick={() => { setCombo(champion.defaultCombo); setHasRun(false); }} className="rounded border border-cyan-800 px-2 py-1 text-[10px] font-black uppercase text-cyan-200">Default</button>
                    </div>
                    <textarea value={combo} onChange={(event) => { setCombo(event.target.value); setHasRun(false); }} className="h-24 w-full rounded-xl border border-cyan-900 bg-[#02080d] p-3 font-mono text-sm text-cyan-100 outline-none focus:border-cyan-300" />
                    <div className="mt-2 grid grid-cols-5 gap-2">
                      {["AA", "Q", "W", "E", "R"].map((key) => <button key={key} onClick={() => { setCombo((current) => current.trim() ? `${current} > ${key}` : key); setHasRun(false); }} className="rounded-lg border border-cyan-900 bg-[#092033] py-2 text-sm font-black hover:border-cyan-300">{key}</button>)}
                    </div>
                    <div className="mt-4 grid gap-2 md:grid-cols-5">
                      {["Burst", "DPS", "Anti-Tank", "Sustain", "Hybrid"].map((entry) => <button key={entry} onClick={() => { setIntent(entry); setHasRun(false); }} className={`rounded-xl border p-2 text-xs font-black uppercase ${intent === entry ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-cyan-900 bg-[#071d2a] text-cyan-100"}`}>{entry}</button>)}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => setHasRun(true)} className="flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 font-black text-[#03101a]"><Play size={17} />Run Simulation</button>
                      <button onClick={saveScenario} className="flex items-center gap-2 rounded-xl border border-cyan-800 bg-cyan-300/10 px-4 py-3 font-black text-cyan-100"><Save size={17} />Save Scenario</button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-cyan-900/70 bg-[#03101a]/90 p-4">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200"><Activity size={16} /> Source Matrix</h3>
                    <div className="space-y-2">{Object.entries(displayedSourceTotals).map(([label, value]) => <BarRow key={label} label={label} value={value} max={maxSource} />)}</div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <StatChip icon={Crosshair} label="Physical" value={`${physicalShare}%`} />
                      <StatChip icon={Sparkles} label="Magic" value={`${magicShare}%`} />
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-300/10 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div><div className="text-[10px] font-black uppercase tracking-widest text-amber-200">Recommended Build</div><h3 className="text-xl font-black">{leader.build.label}</h3><p className="text-sm text-slate-400">{leader.build.name}</p></div>
                    <strong className={leader.killConfirmed ? "text-emerald-200" : "text-rose-200"}>{leader.killConfirmed ? `Lethal · ${Math.round(leader.overkillDamage ?? 0)} overkill` : `${Math.round(leader.targetHp)} HP left`}</strong>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 xl:grid-cols-3">
                  <BuildCard result={customResult} active={leader.build.label === customResult.build.label} title="Custom Build" />
                  <BuildCard result={topPreset} active={leader.build.label === topPreset.build.label} title="Top Preset" />
                  <BuildCard result={antiTank} active={leader.build.label === antiTank.build.label} title="Anti-Tank Lens" />
                </div>

                <div className="mt-3 overflow-hidden rounded-2xl border border-cyan-900/70 bg-[#03101a]/90">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#061522] text-[10px] uppercase tracking-widest text-cyan-300"><tr><th className="p-3">#</th><th className="p-3">Build</th><th className="p-3">Script</th><th className="p-3">Eff DPS</th><th className="p-3">Healing</th><th className="p-3">Score</th></tr></thead>
                    <tbody>{results.map((result, index) => <tr key={`${result.build.label}-${index}`} className="border-t border-cyan-950/80"><td className="p-3 font-black text-amber-200">#{index + 1}</td><td className="p-3"><strong>{result.build.label}</strong><div className="text-xs text-slate-500">{result.build.name}</div></td><td className="p-3">{Math.round(result.scriptDamage ?? result.total)}</td><td className="p-3">{Math.round(result.effectiveDps ?? result.dps)}</td><td className="p-3">{Math.round(result.selfHealing)}</td><td className="p-3 font-black text-cyan-200">{result.score}</td></tr>)}</tbody>
                  </table>
                </div>

                <div className="mt-3 max-h-72 overflow-auto rounded-2xl border border-cyan-900 bg-[#03101a] p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200"><BarChart3 size={16} />Combat Log</h3>
                  {leader.timeline.map((event, index) => <div key={`${event.time}-${index}`} className="mb-2 rounded-xl border border-cyan-950 bg-[#071d2a] p-2 text-xs"><div className="flex justify-between"><strong>{event.command} · {event.name}</strong><span className="text-cyan-200">{event.finalDamage.toFixed(0)}</span></div><div className="mt-1 text-slate-500">{event.time}ms · raw {event.raw.toFixed(0)} · effective {(event.effectiveDamage ?? event.finalDamage).toFixed(0)} · heal {event.healing.toFixed(0)} · {event.notes.join(" · ")}</div><details className="mt-1 text-slate-400"><summary>Source parts</summary>{event.parts.map((part, partIndex) => <p key={`${part.label}-${partIndex}`}>{part.label}: {part.raw.toFixed(0)} raw → {part.finalDamage.toFixed(0)} final · {(part.effectiveDamage ?? part.finalDamage).toFixed(0)} effective</p>)}</details></div>)}
                </div>
              </>
            )}
          </section>

          <aside className="rounded-2xl border border-cyan-900/80 bg-[#061522]/95 p-3 shadow-[0_0_40px_rgba(8,145,178,0.12)]">
            <div className="mb-3 flex items-center justify-between"><div><div className="text-[10px] font-black uppercase tracking-widest text-cyan-300">Choose weapons</div><h2 className="text-xl font-black">Choose Runes</h2></div><Layers3 className="text-cyan-300" size={22} /></div>
            <div className="space-y-2">
              {itemIds.map((itemId, index) => <div key={index} className="rounded-xl border border-cyan-900 bg-[#03101a] p-2"><div className="mb-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500"><span className="flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/40 text-amber-200">{index + 1}</span>Slot {index + 1}</div><select value={itemId} onChange={(event) => { setItemIds((current) => current.map((value, slot) => slot === index ? event.target.value : value)); setHasRun(false); }} className="w-full rounded-lg border border-cyan-900 bg-[#092033] p-2 text-sm font-bold outline-none focus:border-cyan-300">{Object.entries(itemCatalog).map(([id, item]) => <option key={id} value={id}>{item.icon} {item.name} · {item.tags}</option>)}</select></div>)}
            </div>

            <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-200">Custom Build Stats</div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm"><div>AD <strong className="text-cyan-200">+{customResult.build.adBonus}</strong></div><div>AP <strong className="text-cyan-200">+{customResult.build.apBonus}</strong></div><div>Crit <strong className="text-cyan-200">{customResult.build.crit}%</strong></div><div>AS <strong className="text-cyan-200">{customResult.build.attackSpeed.toFixed(2)}</strong></div></div>
            </div>

            <div className="mt-4 rounded-2xl border border-cyan-900 bg-[#03101a] p-3">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200"><Target size={15} /> Target Tuning</h3>
              {[["HP", "hp", 500, 7000], ["Armor", "armor", -50, 350], ["MR", "mr", -50, 350]].map(([label, key, min, max]) => <div key={key} className="mb-3"><div className="mb-1 flex justify-between text-[10px] font-black uppercase text-slate-400"><span>{label}</span><span>{safeTarget[key]}</span></div><input type="range" min={min} max={max} value={safeTarget[key]} onChange={(event) => updateCustomTarget(key, Number(event.target.value))} className="w-full" /></div>)}
              <div className="grid grid-cols-2 gap-2"><label className="text-[10px] font-black uppercase text-slate-500">Hit %<input type="number" value={hitChance} onChange={(event) => { setHitChance(clampNumber(event.target.value, 0, 100)); setHasRun(false); }} className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#092033] p-2 text-sm text-white" /></label><label className="text-[10px] font-black uppercase text-slate-500">Crit<select value={critMode} onChange={(event) => { setCritMode(event.target.value); setHasRun(false); }} className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#092033] p-2 text-sm text-white"><option value="expected">Expected</option><option value="none">None</option><option value="guaranteed">Guaranteed</option></select></label></div>
              <div className="mt-4 rounded-xl border border-cyan-900 bg-[#071d2a]/70 p-3">
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-cyan-300">Command Hit Chances</div>
                {["AA", "Q", "W", "E", "R"].map((command) => (
                  <div key={command} className="mb-2">
                    <div className="mb-1 flex justify-between text-[10px] font-black uppercase text-slate-400"><span>{command}</span><span>{commandHitChances[command]}%</span></div>
                    <input type="range" min={0} max={100} value={commandHitChances[command]} onChange={(event) => { const next = Number(event.target.value); setCommandHitChances((current) => ({ ...current, [command]: next })); setHasRun(false); }} className="w-full" />
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-cyan-900 bg-[#071d2a]/70 p-3">
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-cyan-300">Target Modifiers</div>
                <div className="mb-3"><div className="mb-1 flex justify-between text-[10px] font-black uppercase text-slate-400"><span>Damage Taken</span><span>{Math.round(safeTarget.damageTakenMultiplier * 100)}%</span></div><input type="range" min={50} max={150} value={Math.round(safeTarget.damageTakenMultiplier * 100)} onChange={(event) => updateCustomTarget("damageTakenMultiplier", Number(event.target.value) / 100)} className="w-full" /></div>
                <div className="mb-3"><div className="mb-1 flex justify-between text-[10px] font-black uppercase text-slate-400"><span>Physical Taken</span><span>{Math.round(safeTarget.physicalDamageTakenMultiplier * 100)}%</span></div><input type="range" min={50} max={150} value={Math.round(safeTarget.physicalDamageTakenMultiplier * 100)} onChange={(event) => updateCustomTarget("physicalDamageTakenMultiplier", Number(event.target.value) / 100)} className="w-full" /></div>
                <div><div className="mb-1 flex justify-between text-[10px] font-black uppercase text-slate-400"><span>Magic Taken</span><span>{Math.round(safeTarget.magicDamageTakenMultiplier * 100)}%</span></div><input type="range" min={50} max={150} value={Math.round(safeTarget.magicDamageTakenMultiplier * 100)} onChange={(event) => updateCustomTarget("magicDamageTakenMultiplier", Number(event.target.value) / 100)} className="w-full" /></div>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-cyan-900 bg-[#03101a] p-3">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200"><Info size={15} />Validation</h3>
              {warnings.length === 0 ? <div className="rounded-xl border border-emerald-300/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">No major warnings.</div> : warnings.map((warning) => <div key={warning} className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-200"><AlertTriangle className="mr-2 inline" size={15} />{warning}</div>)}
            </div>

            <div className="mt-4 rounded-2xl border border-emerald-300/25 bg-emerald-400/10 p-3">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-emerald-200"><Zap size={15} />Upgrade Advisor</h3>
              {swapRecommendations.length === 0 ? (
                <div className="rounded-xl border border-cyan-900 bg-[#03101a] p-3 text-sm text-slate-300">No positive single-item swap found for this target and intent.</div>
              ) : (
                <div className="space-y-2">
                  {swapRecommendations.map((recommendation, index) => (
                    <button
                      key={`${recommendation.slotIndex}-${recommendation.to.name}-${index}`}
                      onClick={() => { setItemIds(recommendation.itemIds); setHasRun(false); }}
                      className="w-full rounded-xl border border-emerald-300/20 bg-[#03101a]/90 p-3 text-left text-xs transition hover:border-emerald-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-emerald-100">Slot {recommendation.slotIndex + 1}: {recommendation.from.icon} → {recommendation.to.icon} {recommendation.to.name}</strong>
                        <span className="rounded-full bg-emerald-300/15 px-2 py-1 font-black text-emerald-200">Score +{Math.round(recommendation.deltaScore ?? 0)}</span>
                      </div>
                      <div className="mt-1 text-slate-400">Damage {recommendation.deltaDamage >= 0 ? "+" : ""}{Math.round(recommendation.deltaDamage)} · Eff DPS {recommendation.deltaDps >= 0 ? "+" : ""}{Math.round(recommendation.deltaDps)} · Heal {recommendation.deltaHealing >= 0 ? "+" : ""}{Math.round(recommendation.deltaHealing)}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button onClick={() => { chooseChampion("Jinx"); setTargetKey("Rift"); setCustomTarget(targetPresets.Rift); setIntent("DPS"); setItemIds(["kraken", "bork", "ldr", "ie", "bt", "none"]); setHitChance(100); setCritMode("expected"); setCommandHitChances({ AA: 100, Q: 100, W: 100, E: 100, R: 100 }); setHasRun(true); }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 font-black text-[#03101a]"><RotateCcw size={16} /> Reset Command Center</button>
            {savedScenarios.length > 0 && <button onClick={() => setSavedScenarios([])} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300/30 bg-rose-400/10 px-4 py-3 font-black text-rose-200"><Trash2 size={16} />Clear Saved</button>}
          </aside>
        </main>
      </div>
    </div>
  );
}
