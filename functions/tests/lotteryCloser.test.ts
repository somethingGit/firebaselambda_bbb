import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {firestore} from "firebase-admin";
import {closeAndSaveWinners} from "../src/lotteryCloser";
import {WinnersInterface} from "../src/winnersInterface";
import {installFakeDb, makeLottery} from "./helpers";
import Timestamp = firestore.Timestamp;

afterEach(() => mock.restoreAll());

const makeWinners = (owners: string[]): WinnersInterface => ({
  winners: ["user-1"],
  wonSite: ["site-1"],
  ownersOfCampsite: owners,
  winDate: Timestamp.now(),
});

describe("closeAndSaveWinners", () => {
  test("does nothing for an empty list", async () => {
    const fake = installFakeDb();
    await closeAndSaveWinners([], []);
    assert.equal(fake.batches.length, 0);
  });

  test("closes the lottery and saves winners in one batch", async () => {
    const fake = installFakeDb();
    const winners = makeWinners(["owner-1", "owner-2"]);
    await closeAndSaveWinners([makeLottery({lotteryID: "L1"})], [winners]);

    assert.equal(fake.batches.length, 1);
    const [batch] = fake.batches;
    assert.ok(batch.committed);
    assert.deepEqual(batch.updates,
      [{path: "lotteries/L1", data: {status: "CLOSED"}}]);
    assert.equal(batch.sets.length, 1);
    assert.match(batch.sets[0].path, /^winners\//);
    assert.equal(batch.sets[0].data, winners);
  });

  test("uses a separate batch per lottery, pairing by index", async () => {
    const fake = installFakeDb();
    const w1 = makeWinners(["owner-1"]);
    const w2 = makeWinners(["owner-2", "owner-3"]);
    await closeAndSaveWinners(
      [makeLottery({lotteryID: "L1"}), makeLottery({lotteryID: "L2"})],
      [w1, w2]);

    assert.equal(fake.batches.length, 2);
    assert.ok(fake.batches.every((b) => b.committed));
    assert.equal(fake.batches[0].updates[0].path, "lotteries/L1");
    assert.equal(fake.batches[0].sets[0].data, w1);
    assert.equal(fake.batches[1].updates[0].path, "lotteries/L2");
    assert.equal(fake.batches[1].sets[0].data, w2);
  });

  test("writes each winners record to a new auto-id document", async () => {
    const fake = installFakeDb();
    await closeAndSaveWinners(
      [makeLottery({lotteryID: "L1"}), makeLottery({lotteryID: "L2"})],
      [makeWinners(["a"]), makeWinners(["b"])]);
    const paths = fake.batches.map((b) => b.sets[0].path);
    assert.notEqual(paths[0], paths[1]);
  });
});
