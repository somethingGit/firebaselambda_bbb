import {Lotteries} from "./lotteryInterface";
import {WinnersInterface} from "./winnersInterface";
import {db} from "./index";

/**
 * Closes each lottery and saves its winners. Both happen together, so a
 * lottery can't end up closed without its winners.
 *
 * @param {Lotteries[]} lotteriesList A list of Lotteries
 * @param {WinnersInterface[]} winners The winners for each lottery
 */
export async function closeAndSaveWinners(lotteriesList: Lotteries[],
  winners: WinnersInterface[]) {
  for (let i = 0; i < lotteriesList.length; i++) {
    const batch = db.batch();

    const lotteryRef = db.collection("lotteries")
      .doc(lotteriesList[i].lotteryID);
    batch.update(lotteryRef, {status: "CLOSED"});

    const winnersRef = db.collection("winners").doc();
    batch.set(winnersRef, winners[i]);

    await batch.commit();
  }
}
