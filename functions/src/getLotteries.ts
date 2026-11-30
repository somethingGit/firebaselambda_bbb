import {Lotteries} from "./lotteryInterface";
import {firestore} from "firebase-admin";
import Timestamp = firestore.Timestamp;
import {db} from "./index";

/**
 * Grabs all lotteries that have ended for the day and are also still showing
 * up as OPEN when run automatically. Provides functionality for when it is
 * manually run where it omits the date.
 *
 * @param {boolean} manual Tells if it was a manual run
 */
export async function getActiveLotteries(manual: boolean):
    Promise<Lotteries[]> {
  // Grabs all lotteries that should have ended but are listed as OPEN.
  let snapshot;
  if (manual) {
    snapshot = await db.collection("lotteries")
      .where("status", "==", "OPEN").get();
  } else {
    snapshot = await db.collection("lotteries")
      .where("registrationEnd", "<=", Timestamp.now())
      .where("status", "==", "OPEN").get();
  }

  // Converts the lotteries over to a js class
  const lotteries: Lotteries[] = [];
  snapshot.forEach((doc) => {
    const lottery = doc.data() as Lotteries;
    lottery.lotteryId = doc.id;
    if (!Array.isArray(lottery.entryIds)) lottery.entryIds = [];
    if (!Array.isArray(lottery.campsiteIds)) lottery.campsiteIds = [];
    if (!Array.isArray(lottery.ownerIds)) lottery.ownerIds = [];
    lotteries.push(lottery);
  });

  return lotteries;
}
