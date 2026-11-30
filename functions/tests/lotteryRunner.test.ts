import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {firestore} from "firebase-admin";
import {runLottery} from "../src/lotteryRunner";
import {makeLottery} from "./helpers";
import Timestamp = firestore.Timestamp;

afterEach(() => mock.restoreAll());

describe("runLottery", () => {
  test("returns an empty list when there are no lotteries", () => {
    assert.deepEqual(runLottery([]), []);
  });

  test("returns one result per lottery, in order", () => {
    const results = runLottery([
      makeLottery({campsiteIds: ["a"]}),
      makeLottery({campsiteIds: ["b"]}),
    ]);
    assert.equal(results.length, 2);
    assert.deepEqual(results.map((r) => r.wonSite), [["a"], ["b"]]);
  });

  test("passes every collaborating owner through to the winners", () => {
    const [result] = runLottery([makeLottery({
      ownerIds: ["owner-1", "owner-2", "owner-3"],
      campsiteIds: ["site-1", "site-2", "site-3"],
    })]);
    assert.deepEqual(result.ownersOfCampsite,
      ["owner-1", "owner-2", "owner-3"]);
    assert.deepEqual(result.wonSite, ["site-1", "site-2", "site-3"]);
  });

  test("works with a single owner", () => {
    const [result] = runLottery([makeLottery({ownerIds: ["solo"]})]);
    assert.deepEqual(result.ownersOfCampsite, ["solo"]);
  });

  test("stamps every result with the same Timestamp win date", () => {
    const results = runLottery([makeLottery(), makeLottery()]);
    assert.ok(results[0].winDate instanceof Timestamp);
    assert.equal(results[0].winDate, results[1].winDate);
  });

  test("picks exactly numberOfWinners unique winners from the entries", () => {
    const entryIds = Array.from({length: 50}, (_, i) => `user-${i}`);
    for (let run = 0; run < 20; run++) {
      const [result] = runLottery([makeLottery({entryIds,
        numberOfWinners: 10})]);
      assert.equal(result.winners.length, 10);
      assert.equal(new Set(result.winners).size, 10, "duplicate winner");
      for (const w of result.winners) assert.ok(entryIds.includes(w));
    }
  });

  test("uses Math.random to choose winners", () => {
    // Always picking index 0 means winners are taken in entry order.
    mock.method(Math, "random", () => 0);
    const [result] = runLottery([makeLottery({
      entryIds: ["a", "b", "c", "d"], numberOfWinners: 2,
    })]);
    assert.deepEqual(result.winners, ["a", "b"]);
  });

  test("everyone wins when entries <= numberOfWinners", () => {
    const [fewer] = runLottery([makeLottery({
      entryIds: ["a", "b"], numberOfWinners: 5,
    })]);
    assert.deepEqual(fewer.winners, ["a", "b"]);

    const [equal] = runLottery([makeLottery({
      entryIds: ["a", "b"], numberOfWinners: 2,
    })]);
    assert.deepEqual(equal.winners, ["a", "b"]);
  });

  test("returns no winners when there are no entries", () => {
    const [result] = runLottery([makeLottery({entryIds: []})]);
    assert.deepEqual(result.winners, []);
  });

  test("returns no winners when numberOfWinners is 0", () => {
    const [result] = runLottery([makeLottery({numberOfWinners: 0})]);
    assert.deepEqual(result.winners, []);
  });

  test("does not mutate the lottery's entry list", () => {
    const entryIds = ["a", "b", "c", "d"];
    runLottery([makeLottery({entryIds, numberOfWinners: 2})]);
    assert.deepEqual(entryIds, ["a", "b", "c", "d"]);
  });
});
