import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {firestore} from "firebase-admin";
import {getActiveLotteries} from "../src/getLotteries";
import {installFakeDb} from "./helpers";
import Timestamp = firestore.Timestamp;

afterEach(() => mock.restoreAll());

describe("getActiveLotteries", () => {
  test("queries OPEN lotteries whose registration has ended", async () => {
    const fake = installFakeDb();
    await getActiveLotteries(false);

    assert.equal(fake.whereCalls.length, 2);
    const [end, status] = fake.whereCalls;
    assert.equal(end.collection, "lotteries");
    assert.equal(end.field, "registrationEnd");
    assert.equal(end.op, "<=");
    assert.ok(end.value instanceof Timestamp);
    assert.deepEqual(status,
      {collection: "lotteries", field: "status", op: "==", value: "OPEN"});
  });

  test("returns an empty list when nothing matches", async () => {
    installFakeDb({lotteries: []});
    assert.deepEqual(await getActiveLotteries(false), []);
  });

  test("sets lotteryId from the document id", async () => {
    installFakeDb({lotteries: [
      {id: "doc-a", data: {status: "OPEN"}},
      {id: "doc-b", data: {status: "OPEN", lotteryId: "stale"}},
    ]});
    const result = await getActiveLotteries(false);
    assert.deepEqual(result.map((l) => l.lotteryId), ["doc-a", "doc-b"]);
  });

  test("keeps a multi-owner ownerIds array intact", async () => {
    installFakeDb({lotteries: [
      {id: "doc-a", data: {ownerIds: ["owner-1", "owner-2"]}},
    ]});
    const [lottery] = await getActiveLotteries(false);
    assert.deepEqual(lottery.ownerIds, ["owner-1", "owner-2"]);
  });

  test("reads the field names the app actually stores", async () => {
    installFakeDb({lotteries: [{id: "real", data: {
      ownerIds: ["owner-1"], campsiteIds: ["s1"],
    }}]});
    const [lottery] = await getActiveLotteries(false);
    assert.deepEqual(lottery.ownerIds, ["owner-1"]);
    assert.deepEqual(lottery.campsiteIds, ["s1"]);
  });

  test("builds entryIds from IN_WAITLIST entries, not the lottery's list",
    async () => {
      installFakeDb({
        lotteries: [{id: "L1", data: {entryIds: []}}], // wiped by an edit
        waitlistEntries: [
          {id: "L1_u1", data: {lotteryId: "L1", status: "IN_WAITLIST"}},
          {id: "L1_u2", data: {lotteryId: "L1", status: "IN_WAITLIST"}},
          {id: "L1_u3", data: {lotteryId: "L1", status: "DECLINED"}},
          {id: "L2_u1", data: {lotteryId: "L2", status: "IN_WAITLIST"}},
        ],
      });
      const [lottery] = await getActiveLotteries(false);
      assert.deepEqual(lottery.entryIds, ["L1_u1", "L1_u2"]);
    });

  test("defaults missing entry, campsite and owner lists to empty", async () => {
    installFakeDb({lotteries: [{id: "bare", data: {status: "OPEN"}}]});
    const [lottery] = await getActiveLotteries(false);
    assert.deepEqual(lottery.entryIds, []);
    assert.deepEqual(lottery.campsiteIds, []);
    assert.deepEqual(lottery.ownerIds, []);
  });
});
