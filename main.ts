// Pink Hour — an original, inspired-by DIY perfume recipe entry.
// Writes one short recipe (1-800 chars) to $OUTPUT or /output/entry.txt,
// after checking the gate, the public notes, and that the drops add up.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Drops per ingredient, in the order the recipe adds them. The top notes
// are split: half goes in on day one, half the next day, so the citrus
// opening stays bright instead of going flat overnight.
const base: Array<[string, number]> = [
  ["patchouli", 2],
  ["vetiver", 1],
  ["vanilla", 3],
  ["white musk", 2],
];
const heart: Array<[string, number]> = [
  ["May rose", 5],
  ["jasmine", 4],
  ["lychee", 3],
];
const topDayOne: Array<[string, number]> = [
  ["Sicilian orange", 3],
  ["bergamot FCF", 2],
];
const topDayTwo: Array<[string, number]> = [
  ["orange", 3],
  ["bergamot", 2],
];

const alcoholMl = 8.5;
const totalDrops = [...base, ...heart, ...topDayOne, ...topDayTwo].reduce(
  (sum, [, drops]) => sum + drops,
  0,
);
// A standard dropper drop is about 0.05 ml, so 30 drops = 1.5 ml of
// concentrate in 8.5 ml of alcohol: a 10 ml bottle at 15% perfume.
const concentrateMl = totalDrops * 0.05;
const strengthPct = Math.round(
  (concentrateMl / (concentrateMl + alcoholMl)) * 100,
);

const recipe = [
  "Pink Hour: a Coco Mademoiselle-inspired 10ml spray, not the original formula.",
  `Need: 10ml spray bottle, small glass, dropper, ${alcoholMl}ml perfumer's alcohol or high-proof vodka, fragrance/essential oils below.`,
  "1. Base first: patchouli 2, vetiver 1, vanilla 3, white musk 2 drops; swirl 30 seconds to anchor the dry-down.",
  "2. Heart: May rose 5, jasmine 4, lychee 3 drops; swirl. Rose leads, lychee just lifts it.",
  "3. Half the top now: Sicilian orange 3, bergamot FCF 2 drops. Add alcohol, shake 1 minute, cap, rest overnight in a dark cupboard.",
  `4. Next day add orange 3, bergamot 2 (${totalDrops} drops = ${concentrateMl.toFixed(1)}ml, a ${strengthPct}% perfume), shake, funnel into bottle, chill 1 hour.`,
  "My trick: saving half the citrus for day two keeps the opening sparkling, not flat. Patch-test; keep sprayed skin out of sun.",
].join("\n");

// --- validation gates -------------------------------------------------------
function fail(message: string): never {
  throw new Error(`entry check failed: ${message}`);
}

if (recipe.trim().length === 0) fail("recipe is only white space");
if (recipe.length < 1 || recipe.length > 800) {
  fail(`recipe is ${recipe.length} chars, gate is 1-800`);
}
for (const ch of recipe) {
  const code = ch.codePointAt(0) ?? 0;
  if ((code < 0x20 && ch !== "\n") || code === 0x7f) {
    fail(`control character U+${code.toString(16)} in recipe`);
  }
}
// Every public note must be named, in its layer's step.
const required = [
  "Sicilian orange",
  "bergamot",
  "May rose",
  "jasmine",
  "lychee",
  "patchouli",
  "vetiver",
  "vanilla",
  "white musk",
];
for (const note of required) {
  if (!recipe.toLowerCase().includes(note.toLowerCase())) {
    fail(`missing note: ${note}`);
  }
}
// The text must state each ingredient with the same drop count the tables
// above use, so the printed recipe can never drift from the checked sums.
for (const [name, drops] of [...base, ...heart, ...topDayOne, ...topDayTwo]) {
  const stated = new RegExp(`${name} ${drops}\\b`, "i");
  if (!stated.test(recipe)) fail(`recipe does not state "${name} ${drops}"`);
}
// Layers must be added base, then heart, then top, in that order.
const stepAt = (marker: string) => recipe.indexOf(marker);
if (
  !(
    stepAt("1. Base") < stepAt("2. Heart") &&
    stepAt("2. Heart") < stepAt("3. Half the top")
  )
) {
  fail("steps are not in base/heart/top order");
}
// Quantities must be internally consistent: 30 drops, 1.5 ml, 15%, 10 ml.
if (totalDrops !== 30) fail(`drops total ${totalDrops}, expected 30`);
if (Math.abs(concentrateMl - 1.5) > 1e-9) fail("concentrate is not 1.5ml");
if (strengthPct !== 15) fail(`strength ${strengthPct}%, expected 15%`);
if (Math.abs(concentrateMl + alcoholMl - 10) > 1e-9) fail("not a 10ml bottle");

// --- write + read-back verify ----------------------------------------------
const out = process.env.OUTPUT ?? "/output/entry.txt";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, recipe, "utf8");
const back = readFileSync(out, "utf8");
if (back !== recipe) fail("read-back bytes differ from recipe");
console.log(`wrote ${recipe.length} chars to ${out}`);
