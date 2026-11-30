import {Lotteries} from "./lotteryInterface";
import {WinnersInterface} from "./winnersInterface";
import {firestore} from "firebase-admin";
import Timestamp = firestore.Timestamp;

/**
 * A random number generator that just makes random numbers.
 *
 * @param {number} max The max number for our random number generator
 * @return {number} The random number generated.
 */
function getRandomNumber(max: number): number {
  return Math.floor(Math.random() * max);
}

/**
 * Returns a randomized winner list.
 *
 * @param {string[]} entranceIDs A list of entranceID's
 * @param {number} totalWinners Total possible winners for this lottery.
 *
 * @return {string[]} Returns the winner of a lottery
 */
function randomizeLottery(entranceIDs: string[], totalWinners: number):
    string[] {
  if (entranceIDs.length <= totalWinners) return entranceIDs;

  // Make a copy so we don't change the original list
  const entries: string[] = entranceIDs.slice();
  const campsiteWinners: string[] = [];
  for (let i: number = 0; i < totalWinners; i++) {
    const winner = getRandomNumber(entries.length);
    campsiteWinners.push(entries[winner]);
    // Take them out so they can't win twice
    entries.splice(winner, 1);
  }
  return campsiteWinners;
}

/**
 * The helper function that runs all the lotteries by calling this
 * functions and providing a list of lotteries to run.
 *
 * @param {Lotteries[]} lotteriesList List of lotteries to process.
 * @return {WinnersInterface[]} Generated winners.
 * */
export function runLottery(lotteriesList: Lotteries[]): WinnersInterface[] {
  const winnersList: WinnersInterface[] = [];
  const winDate = Timestamp.fromDate(new Date());
  for (let i = 0; i < lotteriesList.length; i++) {
    const wonSite: string[] = lotteriesList[i].campsiteIds;
    const ownersOfCampsite: string[] = lotteriesList[i].ownerIds;
    const winners: string[] = randomizeLottery(lotteriesList[i].entryIds,
      lotteriesList[i].numberOfWinners);
    winnersList.push({winners, wonSite, winDate, ownersOfCampsite});
  }
  return winnersList;
}
