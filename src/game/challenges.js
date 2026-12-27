// Three required goals per Challenge stage. Completing them summons the stage boss.
const goal = (key, target, label) => Object.freeze({ key, target, label });
export const LEVEL_CHALLENGES = Object.freeze({
1: Object.freeze([goal("prey", 10, "Eat 10 prey"), goal("turtle", 2, "Eat 2 turtles"), goal("leaps", 1, "Leap out of the water")]),
2: Object.freeze([goal("prey", 15, "Eat 15 prey"), goal("surface", 2, "Eat 2 swimmers or surfers"), goal("leaps", 2, "Make 2 leaps")]),
3: Object.freeze([goal("prey", 18, "Eat 18 prey"), goal("tuna", 3, "Eat 3 tuna"), goal("layer2", 1, "Dive to Twilight Waters")]),
4: Object.freeze([goal("prey", 20, "Eat 20 prey"), goal("octopus", 3, "Eat 3 octopuses"), goal("deep10", 10, "Spend 10 s below Sunlit Shallows")]),
5: Object.freeze([goal("prey", 22, "Eat 22 prey"), goal("layer3", 1, "Dive to The Abyss"), goal("leaps", 2, "Make 2 leaps")]),
6: Object.freeze([goal("prey", 20, "Eat 20 prey"), goal("turtle", 3, "Eat 3 turtles"), goal("leaps", 2, "Make 2 leaps")]),
});
export function createChallengeCounters() {
return { prey: 0, leaps: 0, surface: 0, turtle: 0, octopus: 0, tuna: 0, surfer: 0, swimmer: 0, sailboat: 0, cargo: 0, tanker: 0, survived: 0 };
}
export function noteChallengeEat(c, rungId) {
if (!c) return;
c.prey += 1;
if (rungId === "surfer" || rungId === "swimmer") c.surface += 1;
if (rungId === "large_fish") c.tuna += 1;
else if (rungId === "large_ship") c.cargo += 1;
else if (Object.prototype.hasOwnProperty.call(c, rungId)) c[rungId] += 1;
}
export function challengeLevelFor(modeId, huntStageId, hudSize) {
if (modeId === "challenge" || modeId === "hunt") return Math.max(1, Math.min(6, Math.floor(Number(huntStageId) || 1)));
const s = Number(hudSize) || 1;
if (s < 5) return 1;
if (s < 10) return 2;
if (s < 14) return 3;
if (s < 17) return 4;
if (s < 25) return 5;
return 6;
}
export function evaluateChallenges(level, counters, stats) {
const list = LEVEL_CHALLENGES[level] || LEVEL_CHALLENGES[1];
const c = counters || createChallengeCounters();
const st = stats || {};
return list.map((ch) => {
let cur = c[ch.key] || 0;
if (ch.key === "layer2") cur = (st.maxLayerReached || 1) >= 2 ? 1 : 0;
else if (ch.key === "layer3") cur = (st.maxLayerReached || 1) >= 3 ? 1 : 0;
else if (ch.key === "deep10") cur = Math.floor(st.deepTimeS || 0);
return { label: ch.label, current: Math.min(cur, ch.target), target: ch.target, done: cur >= ch.target };
});
}
