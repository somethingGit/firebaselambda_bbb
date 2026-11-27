import {Lotteries} from "./lotteryInterface";
import {firestore} from "firebase-admin";
import Timestamp = firestore.Timestamp;
import {db} from "./index";

/**
 * Grabs all lotteries that have ended for the day and are also still showing
 * up as OPEN.
 */
export async function getActiveLotteries(): Promise<Lotteries[]> {
  // Grabs all lotteries that should have ended but are listed as OPEN.
  const snapshot = await db.collection("lotteries")
    .where("registrationEnd", "<=", Timestamp.now())
    .where("status", "==", "OPEN").get();

  // Converts the lotteries over to a js class
  const lotteries: Lotteries[] = [];
  snapshot.forEach((doc) => {
    const lottery = doc.data() as Lotteries;
    lottery.lotteryID = doc.id;
    // Lotteries saved before multi-owner support store a single owner
    // string; convert them so every lottery has an array of owners.
    const ownerID: unknown = lottery.ownerID;
    if (typeof ownerID === "string") {
      lottery.ownerID = [ownerID];
    } else if (!Array.isArray(ownerID)) {
      lottery.ownerID = [];
    }
    lotteries.push(lottery);
  });

  return lotteries;
}
