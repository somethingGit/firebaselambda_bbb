import {Lotteries} from "./lotteryInterface";
import {getActiveLotteries} from "./getLotteries";
import {logger} from "firebase-functions";
import {runLottery} from "./lotteryRunner";
import {WinnersInterface} from "./winnersInterface";
import {closeAndSaveWinners} from "./lotteryCloser";

/**
 * Processes all active lotteries.
 */
export async function processLottery() {
  // Fetch all lotteries that have ended.
  const lotteriesEnded: Lotteries[] = await getActiveLotteries();

  const lotteryWinners: WinnersInterface[] = runLottery(lotteriesEnded);

  await closeAndSaveWinners(lotteriesEnded, lotteryWinners);

  logger.log("Lotteries Completed");
}
