import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { readCalendar, activityGraph, stripHiddenRank } from "../scripts/update-profile-stats.mjs";

const calendar = (dates, missingTip = -1) => dates.map((date, index) =>
  `<td data-date="${date}" id="day-${index}"></td>` +
  (index === missingTip ? "" : `<tool-tip for="day-${index}">${index + 1} contributions on ${date}</tool-tip>`),
).join("");
const dates = Array.from({ length: 31 }, (_, index) =>
  `2020-01-${String(index + 1).padStart(2, "0")}`,
);

test("readCalendar parses 31 days and contribution counts", () => {
  const days = readCalendar(calendar(dates));
  assert.equal(days.length, 31);
  assert.deepEqual(days[0], { date: "2020-01-01", count: 1, label: "1 contributions on 2020-01-01" });
  assert.equal(days.at(-1).count, 31);
});

test("readCalendar rejects too few days and missing tooltips", () => {
  assert.throws(() => readCalendar(calendar(dates.slice(0, 30))), /calendar format was not recognized/);
  assert.throws(() => readCalendar(calendar(dates, 5)), /calendar format was not recognized/);
});

test("readCalendar sorts dates, ignores future dates, and retains the latest 31", () => {
  const input = ["2019-12-31", ...dates, "9999-12-31"].reverse();
  assert.deepEqual(readCalendar(calendar(input)).map((day) => day.date), dates);
});

test("activityGraph escapes XML in dot titles and totals contributions", () => {
  const days = dates.map((date, index) => ({ date, count: index + 1 }));
  days[1].date = '2020-01-02 & <"';
  const svg = activityGraph(days);
  assert.match(svg, /^<svg\b/);
  assert.ok(svg.includes('<title>2020-01-02 &amp; &lt;&quot;: 2 contribuições</title>'));
  assert.ok(svg.includes('496 contribuições no período'));
});

test("stripHiddenRank removes rank only from titles", () => {
  const svg = '<svg><title>Stats &amp; more, Rank: A+</title><text>Rank: A+</text><title>Other</title></svg>';
  assert.equal(stripHiddenRank(svg), '<svg><title>Stats &amp; more</title><text>Rank: A+</text><title>Other</title></svg>');
});

test("README local src and href references exist and no URLs use HTTP", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const readme = readFileSync(path.join(root, "README.md"), "utf8");
  assert.doesNotMatch(readme, /http:\/\//i);
  const references = [...readme.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)];
  assert.ok(references.length > 0);
  for (const [, reference] of references) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) continue;
    const localPath = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    assert.ok(existsSync(path.resolve(root, localPath)), `Missing README reference: ${reference}`);
  }
});
