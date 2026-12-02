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
    const entry = (lotteryId: string, user: string) => ({
      id: `${lotteryId}_${user}`,
      data: {lotteryId, entrantId: user, status: "IN_WAITLIST"},
    });
    const fake = installFakeDb({
      lotteries: [
        {id: "solo", data: {
          campsiteIds: ["site-1"],
          numberOfWinners: 2,
          ownerIds: ["owner-1"],
          status: "OPEN",
        }},
        {id: "shared", data: {
          campsiteIds: ["site-2", "site-3"],
          numberOfWinners: 3,
          ownerIds: ["owner-2", "owner-3"],
          status: "OPEN",
        }},
      ],
      waitlistEntries: [entry("solo", "u1"), entry("solo", "u2"),
        entry("solo", "u3"), entry("shared", "u4")],
    });

    await processLottery();

    assert.equal(fake.batches.length, 2);
    assert.ok(fake.batches.every((b) => b.committed));

    const [solo, shared] = fake.batches;
    assert.deepEqual(solo.updates[0],
      {path: "lotteries/solo", data: {status: "CLOSED"}});
    const soloStatuses = solo.updates.slice(1).map((u) => u.data.status);
    assert.equal(soloStatuses.filter((s) => s === "WON").length, 2);
    assert.equal(soloStatuses.filter((s) => s === "LOST").length, 1);
    assert.deepEqual(solo.sets[0].data.ownersOfCampsite, ["owner-1"]);
    assert.deepEqual(solo.sets[0].data.wonSite, ["site-1"]);
    assert.equal((solo.sets[0].data.winners as string[]).length, 2);

    assert.deepEqual(shared.updates, [
      {path: "lotteries/shared", data: {status: "CLOSED"}},
      {path: "waitlistEntries/shared_u4", data: {status: "WON"}},
    ]);
    assert.deepEqual(shared.sets[0].data.ownersOfCampsite,
      ["owner-2", "owner-3"]);
    assert.deepEqual(shared.sets[0].data.wonSite, ["site-2", "site-3"]);
    assert.deepEqual(shared.sets[0].data.winners, ["shared_u4"]);
  });
});
