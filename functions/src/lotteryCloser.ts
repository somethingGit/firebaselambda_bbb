import {Lotteries} from "./lotteryInterface";
import {WinnersInterface} from "./winnersInterface";
import {db} from "./index";

/**
 * Closes each lottery, saves its winners and marks its waitlist entries as
 * WON or LOST. All happen together, so a lottery can't end up closed
 * without its winners.
 *
 * @param {Lotteries[]} lotteriesList A list of Lotteries
 * @param {WinnersInterface[]} winners The winners for each lottery
 */
export async function closeAndSaveWinners(lotteriesList: Lotteries[],
  winners: WinnersInterface[]) {
  for (let i = 0; i < lotteriesList.length; i++) {
    const batch = db.batch();

    const lotteryRef = db.collection("lotteries")
      .doc(lotteriesList[i].lotteryId);
    batch.update(lotteryRef, {status: "CLOSED"});

    // Mark this lottery's waitlist entries as WON or LOST. Only entries
    // still IN_WAITLIST are changed, so no other status gets overwritten.
    const winnerIds = new Set(winners[i].winners);
    const entries = await db.collection("waitlistEntries")
      .where("lotteryId", "==", lotteriesList[i].lotteryId).get();
    entries.forEach((entry) => {
      if (entry.get("status") !== "IN_WAITLIST") return;
      // Winners are waitlist entry IDs ("lotteryId_entrantId"), so compare
      // against the entry's document ID, not its entrantId.
      const status = winnerIds.has(entry.id) ? "WON" : "LOST";
      batch.update(entry.ref, {status});
    });

    const winnersRef = db.collection("winners").doc();
    batch.set(winnersRef, winners[i]);

    await batch.commit();
  }
}
