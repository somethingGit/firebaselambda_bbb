import {mock} from "node:test";
import {firestore} from "firebase-admin";
import {db} from "../src";
import {Lotteries} from "../src/lotteryInterface";
import Timestamp = firestore.Timestamp;

type Data = Record<string, unknown>;

export interface FakeDoc {
  id: string
  data: Data
}

export interface FakeBatch {
  updates: {path: string, data: Data}[]
  sets: {path: string, data: Data}[]
  committed: boolean
}

export interface FakeDb {
  whereCalls: {collection: string, field: string, op: string,
    value: unknown}[]
  batches: FakeBatch[]
}

/**
 * Replaces the shared Firestore instance with an in-memory fake so tests
 * never touch a real database. Call mock.restoreAll() afterwards.
 *
 * @param {object} seed Docs to return from collection queries / doc gets.
 * @return {FakeDb} A record of every query and batch write made.
 */
export function installFakeDb(seed: {
  lotteries?: FakeDoc[]
  waitlistEntries?: FakeDoc[]
  users?: Record<string, Data>
} = {}): FakeDb {
  const fake: FakeDb = {whereCalls: [], batches: []};
  let autoId = 0;

  const docRef = (collection: string, id: string) => ({
    id,
    path: `${collection}/${id}`,
    get: async () => {
      const data = collection === "users" ? seed.users?.[id] : undefined;
      return {exists: data !== undefined, data: () => data};
    },
  });

  const collectionRef = (name: string) => {
    const equals: {field: string, value: unknown}[] = [];
    const query = {
      where: (field: string, op: string, value: unknown) => {
        fake.whereCalls.push({collection: name, field, op, value});
        if (op === "==") equals.push({field, value});
        return query;
      },
      get: async () => {
        let docs: FakeDoc[] = [];
        if (name === "lotteries") docs = seed.lotteries ?? [];
        if (name === "waitlistEntries") {
          // Apply == filters so tests can check entries from other
          // lotteries are left alone.
          docs = (seed.waitlistEntries ?? []).filter((d) =>
            equals.every((e) => d.data[e.field] === e.value));
        }
        const snapshots = docs.map((d) => ({
          id: d.id,
          data: () => ({...d.data}),
          get: (field: string) => d.data[field],
          ref: docRef(name, d.id),
        }));
        return {
          docs: snapshots,
          forEach: (cb: (doc: typeof snapshots[number]) => void) =>
            snapshots.forEach(cb),
        };
      },
      doc: (id?: string) => docRef(name, id ?? `auto-${++autoId}`),
    };
    return query;
  };

  const batch = () => {
    const record: FakeBatch = {updates: [], sets: [], committed: false};
    fake.batches.push(record);
    return {
      update: (ref: {path: string}, data: Data) => {
        record.updates.push({path: ref.path, data});
      },
      set: (ref: {path: string}, data: Data) => {
        record.sets.push({path: ref.path, data});
      },
      commit: async () => {
        record.committed = true;
      },
    };
  };

  mock.method(db, "collection",
    collectionRef as unknown as typeof db.collection);
  mock.method(db, "batch", batch as unknown as typeof db.batch);
  return fake;
}

/**
 * Builds a lottery with sensible defaults for tests.
 *
 * @param {Partial<Lotteries>} overrides Fields to override.
 * @return {Lotteries} A lottery.
 */
export function makeLottery(overrides: Partial<Lotteries> = {}): Lotteries {
  const now = Timestamp.now();
  return {
    bookingEnd: now,
    bookingStart: now,
    campsiteIds: ["site-1"],
    entryIds: ["user-1", "user-2", "user-3"],
    lotteryId: "lottery-1",
    numberOfWinners: 1,
    ownerIds: ["owner-1"],
    registrationEnd: now,
    registrationStart: now,
    status: "OPEN",
    waitlistCapacity: 0,
    ...overrides,
  };
}
