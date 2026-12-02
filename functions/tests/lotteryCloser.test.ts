import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {firestore} from "firebase-admin";
import {closeAndSaveWinners} from "../src/lotteryCloser";
import {WinnersInterface} from "../src/winnersInterface";
import {installFakeDb, makeLottery} from "./helpers";
import Timestamp = firestore.Timestamp;

afterEach(() => mock.restoreAll());

const makeWinners = (owners: string[]): WinnersInterface => ({
  winners: ["L1_user-1"], // Waitlist entry IDs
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
    await closeAndSaveWinners([makeLottery({lotteryId: "L1"})], [winners]);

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
      [makeLottery({lotteryId: "L1"}), makeLottery({lotteryId: "L2"})],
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
      [makeLottery({lotteryId: "L1"}), makeLottery({lotteryId: "L2"})],
      [makeWinners(["a"]), makeWinners(["b"])]);
    const paths = fake.batches.map((b) => b.sets[0].path);
    assert.notEqual(paths[0], paths[1]);
  });

  test("marks winners WON and losers LOST in the same batch", async () => {
    const fake = installFakeDb({waitlistEntries: [
      {id: "L1_user-1", data: {entrantId: "user-1", lotteryId: "L1",
        status: "IN_WAITLIST"}},
      {id: "L1_user-2", data: {entrantId: "user-2", lotteryId: "L1",
        status: "IN_WAITLIST"}},
    ]});
    await closeAndSaveWinners([makeLottery({lotteryId: "L1"})],
      [makeWinners(["owner-1"])]);

    const [batch] = fake.batches;
    assert.ok(batch.committed);
    assert.deepEqual(batch.updates, [
      {path: "lotteries/L1", data: {status: "CLOSED"}},
      {path: "waitlistEntries/L1_user-1", data: {status: "WON"}},
      {path: "waitlistEntries/L1_user-2", data: {status: "LOST"}},
    ]);
  });

  test("leaves entries that are no longer IN_WAITLIST alone", async () => {
    const fake = installFakeDb({waitlistEntries: [
      {id: "L1_user-1", data: {entrantId: "user-1", lotteryId: "L1",
        status: "DECLINED"}},
      {id: "L1_user-2", data: {entrantId: "user-2", lotteryId: "L1",
        status: "ACCEPTED"}},
    ]});
    await closeAndSaveWinners([makeLottery({lotteryId: "L1"})],
      [makeWinners(["owner-1"])]);

    assert.deepEqual(fake.batches[0].updates,
      [{path: "lotteries/L1", data: {status: "CLOSED"}}]);
  });

  test("only marks the entry for the lottery the user won", async () => {
    const fake = installFakeDb({waitlistEntries: [
      {id: "L1_user-1", data: {entrantId: "user-1", lotteryId: "L1",
        status: "IN_WAITLIST"}},
      {id: "L2_user-1", data: {entrantId: "user-1", lotteryId: "L2",
        status: "IN_WAITLIST"}},
    ]});
    await closeAndSaveWinners([makeLottery({lotteryId: "L1"})],
      [makeWinners(["owner-1"])]);

    const wonPaths = fake.batches[0].updates
      .filter((u) => u.data.status === "WON").map((u) => u.path);
    assert.deepEqual(wonPaths, ["waitlistEntries/L1_user-1"]);
  });
});
