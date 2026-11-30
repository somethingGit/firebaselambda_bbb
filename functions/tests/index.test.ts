import {afterEach, describe, mock, test} from "node:test";
import assert from "node:assert/strict";
import {CallableRequest, HttpsError} from "firebase-functions/https";
import {manuallyRunLottery} from "../src";
import {installFakeDb} from "./helpers";

afterEach(() => mock.restoreAll());

const call = (deviceId?: string) => manuallyRunLottery.run({
  data: deviceId ? {deviceId} : {},
} as unknown as CallableRequest);

const isPermissionDenied = (err: unknown) =>
  err instanceof HttpsError && err.code === "permission-denied";

describe("manuallyRunLottery", () => {
  test("rejects callers without a deviceId", async () => {
    const fake = installFakeDb();
    await assert.rejects(call(), isPermissionDenied);
    assert.equal(fake.batches.length, 0);
  });

  test("rejects users with no user document", async () => {
    const fake = installFakeDb({users: {}});
    await assert.rejects(call("ghost"), isPermissionDenied);
    assert.equal(fake.batches.length, 0);
  });

  test("rejects users who are not ADMIN", async () => {
    const fake = installFakeDb({
      users: {u1: {role: "OWNER"}},
      lotteries: [{id: "L1", data: {entryIds: [], ownerIds: ["o"]}}],
    });
    await assert.rejects(call("u1"), isPermissionDenied);
    assert.equal(fake.batches.length, 0);
  });

  test("runs the lottery for ADMIN users", async () => {
    const fake = installFakeDb({
      users: {admin: {role: "ADMIN"}},
      lotteries: [{id: "L1", data: {
        campsiteIds: ["s"], entryIds: ["u"], numberOfWinners: 1,
        ownerIds: ["o1", "o2"],
      }}],
    });
    assert.deepEqual(await call("admin"), {success: true});
    assert.equal(fake.batches.length, 1);
    assert.deepEqual(fake.batches[0].sets[0].data.ownersOfCampsite,
      ["o1", "o2"]);
  });
});
