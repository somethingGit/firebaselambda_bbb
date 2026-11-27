/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {onSchedule} from "firebase-functions/scheduler";
import {processLottery} from "./lotteryProcessor";
import {HttpsError, onCall} from "firebase-functions/https";
import * as admin from "firebase-admin";

admin.initializeApp();
setGlobalOptions({maxInstances: 10});

export const db = admin.firestore();

// Only admins can run the lottery manually
export const manuallyRunLottery = onCall(
  async (request) => {
    const deviceId = request.data?.deviceId;
    if (typeof deviceId !== "string" || deviceId.length === 0) {
      throw new HttpsError("permission-denied", "Invalid Permission.");
    }

    // Look up the user to check if they have the ADMIN role
    const user = await db.collection("users").doc(deviceId).get();
    if (!user.exists || user.data()?.role !== "ADMIN") {
      throw new HttpsError("permission-denied", "Invalid Permission.");
    }
    await processLottery(true);
    return {success: true};
  }
);

exports.runLottery = onSchedule({
  schedule: "every day 00:00",
  timeZone: "America/Edmonton",
}, async () => {
  await processLottery(false);
});
