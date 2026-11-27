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
    await getActiveLotteries();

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
    assert.deepEqual(await getActiveLotteries(), []);
  });

  test("sets lotteryID from the document id", async () => {
    installFakeDb({lotteries: [
      {id: "doc-a", data: {status: "OPEN"}},
      {id: "doc-b", data: {status: "OPEN", lotteryID: "stale"}},
    ]});
    const result = await getActiveLotteries();
    assert.deepEqual(result.map((l) => l.lotteryID), ["doc-a", "doc-b"]);
  });

  test("keeps a multi-owner ownerID array intact", async () => {
    installFakeDb({lotteries: [
      {id: "doc-a", data: {ownerID: ["owner-1", "owner-2"]}},
    ]});
    const [lottery] = await getActiveLotteries();
    assert.deepEqual(lottery.ownerID, ["owner-1", "owner-2"]);
  });

  test("normalizes a legacy single-string ownerID into an array",
    async () => {
      installFakeDb({lotteries: [{id: "old", data: {ownerID: "owner-1"}}]});
      const [lottery] = await getActiveLotteries();
      assert.deepEqual(lottery.ownerID, ["owner-1"]);
    });

  test("uses an empty owner list when ownerID is missing", async () => {
    installFakeDb({lotteries: [{id: "none", data: {status: "OPEN"}}]});
    const [lottery] = await getActiveLotteries();
    assert.deepEqual(lottery.ownerID, []);
  });
});
