import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  compare,
  makeSnapshot,
  parseRelationship,
  toCsv,
  classifyFile,
} from "../lib/analysis.ts";
const list = (names) =>
  names.map((value) => ({
    string_list_data: [{ value, timestamp: 1700000000 }],
  }));
const file = (name, names) => ({
  name,
  text: JSON.stringify(
    name.includes("following")
      ? { relationships_following: list(names) }
      : list(names),
  ),
});
const dataset = (followers, following) =>
  makeSnapshot([
    file("followers_1.json", followers),
    file("following.json", following),
  ]);
test("correct set differences, exact case-insensitive matching and deduplication", () => {
  const a = analyze(
    dataset(["Alice", "ALICE", "charlie"], ["alice", "Bob", "BOB"]),
  );
  assert.deepEqual(
    a.mutual.map((x) => x.username),
    ["alice"],
  );
  assert.deepEqual(
    a.notBack.map((x) => x.username),
    ["bob"],
  );
  assert.deepEqual(
    a.fans.map((x) => x.username),
    ["charlie"],
  );
  assert.equal(a.following.length, 2);
});
test("combines split followers files", () =>
  assert.equal(
    makeSnapshot([
      file("followers_2.json", ["b"]),
      file("followers_1.json", ["a"]),
      file("following.json", ["b"]),
    ]).followers.length,
    2,
  ));
test("rejects missing groups, numbered gap and duplicates", () => {
  assert.throws(
    () => makeSnapshot([file("following.json", [])]),
    /Missing followers/,
  );
  assert.throws(
    () =>
      makeSnapshot([file("followers_2.json", []), file("following.json", [])]),
    /Incomplete/,
  );
  assert.throws(
    () =>
      makeSnapshot([
        file("followers_1.json", []),
        file("followers_1.json", []),
        file("following.json", []),
      ]),
    /Duplicate/,
  );
});
test("accepts empty complete export and title-based export", () => {
  assert.equal(analyze(dataset([], [])).notBack.length, 0);
  assert.equal(
    parseRelationship(
      JSON.stringify({
        relationships_following: [
          {
            title: "Example",
            string_list_data: [
              { href: "https://www.instagram.com/_u/Example" },
            ],
          },
        ],
      }),
      "following",
    )[0].username,
    "example",
  );
});
test("supports canonical URL fallback and rejects malicious or malformed payloads", () => {
  assert.equal(
    parseRelationship(
      JSON.stringify([
        { string_list_data: [{ href: "https://www.instagram.com/_u/friend" }] },
      ]),
      "followers",
    )[0].username,
    "friend",
  );
  assert.throws(
    () =>
      parseRelationship(
        JSON.stringify([
          { string_list_data: [{ href: "https://evil.example/fake" }] },
        ]),
        "followers",
      ),
    /Invalid username/,
  );
  assert.throws(
    () => parseRelationship("not json", "followers"),
    /Invalid JSON/,
  );
  assert.throws(() => parseRelationship("{}", "followers"), /expected/);
  assert.throws(
    () =>
      parseRelationship(
        JSON.stringify([{ string_list_data: [{ value: "=evil" }] }]),
        "followers",
      ),
    /Invalid username/,
  );
});
test("compares snapshots without inferring motive", () => {
  const c = compare(dataset(["a", "b"], []), dataset(["b", "c"], []));
  assert.deepEqual(
    c.newFollowers.map((x) => x.username),
    ["c"],
  );
  assert.deepEqual(
    c.lostFollowers.map((x) => x.username),
    ["a"],
  );
});
test("CSV export has safe values and ISO dates", () => {
  assert.match(
    toCsv([{ username: "friend", timestamp: 1700000000 }]),
    /friend,https:\/\/www.instagram.com\/friend\/,2023-11-14/,
  );
  assert.throws(
    () => toCsv([{ username: "=1+1", timestamp: null }]),
    /Invalid/,
  );
});
test("validates expected export file names", () => {
  assert.equal(
    classifyFile("connections/followers_and_following/followers_10.json"),
    "followers",
  );
  assert.equal(classifyFile("following_hashtags.json"), null);
});
test("large dataset regression", () => {
  const n = 60000;
  const names = Array.from({ length: n }, (_, i) => "user_" + i);
  const a = analyze(dataset(names, names.slice(n / 2).concat(["outside"])));
  assert.equal(a.mutual.length, n / 2);
  assert.equal(a.notBack.length, 1);
  assert.equal(a.fans.length, n / 2);
});
