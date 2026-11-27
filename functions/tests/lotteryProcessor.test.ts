import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {processLottery} from "../src/lotteryProcessor";
import {installFakeDb} from "./helpers";

afterEach(() => mock.restoreAll());

describe("processLottery", () => {
  test("does no writes when no lotteries have ended", async () => {
    const fake = installFakeDb({lotteries: []});
    await processLottery();
    assert.equal(fake.batches.length, 0);
  });

  test("runs, closes and saves winners for every ended lottery", async () => {
    const fake = installFakeDb({lotteries: [
      {id: "solo", data: {
        campsiteIDs: ["site-1"],
        entryIDs: ["u1", "u2", "u3"],
        numberOfWinners: 2,
        ownerID: ["owner-1"],
        status: "OPEN",
      }},
      {id: "shared", data: {
        campsiteIDs: ["site-2", "site-3"],
        entryIDs: ["u4"],
        numberOfWinners: 3,
        ownerID: ["owner-2", "owner-3"],
        status: "OPEN",
      }},
    ]});

    await processLottery();

    assert.equal(fake.batches.length, 2);
    assert.ok(fake.batches.every((b) => b.committed));

    const [solo, shared] = fake.batches;
    assert.deepEqual(solo.updates,
      [{path: "lotteries/solo", data: {status: "CLOSED"}}]);
    assert.deepEqual(solo.sets[0].data.ownersOfCampsite, ["owner-1"]);
    assert.deepEqual(solo.sets[0].data.wonSite, ["site-1"]);
    assert.equal((solo.sets[0].data.winners as string[]).length, 2);

    assert.deepEqual(shared.updates,
      [{path: "lotteries/shared", data: {status: "CLOSED"}}]);
    assert.deepEqual(shared.sets[0].data.ownersOfCampsite,
      ["owner-2", "owner-3"]);
    assert.deepEqual(shared.sets[0].data.wonSite, ["site-2", "site-3"]);
    assert.deepEqual(shared.sets[0].data.winners, ["u4"]);
  });

  test("saves legacy single-owner lotteries with an owner array",
    async () => {
      const fake = installFakeDb({lotteries: [{id: "legacy", data: {
        campsiteIDs: ["site-1"], entryIDs: ["u1"], numberOfWinners: 1,
        ownerID: "owner-1", status: "OPEN",
      }}]});
      await processLottery();
      assert.deepEqual(fake.batches[0].sets[0].data.ownersOfCampsite,
        ["owner-1"]);
    });
});
