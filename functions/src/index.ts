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
import {onDocumentCreated, onDocumentUpdated} from "firebase-functions/firestore";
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


// notification stuff

/**
 * Sends a push notification to a user's device.
 * @param {string} userId The user's device ID.
 * @param {string} title The notification title.
 * @param {string} body The notification text.
 */
async function pushTo(userId: string, title: string, body: string) {
  const tokenDoc = await db.collection("fcmTokens").doc(userId).get();
  const token = tokenDoc.get("token");
  if (!token) return;

  const user = await db.collection("users").doc(userId).get();
  if (user.get("notificationsEnabled") === false) return;

  await admin.messaging().send({
    token,
    notification: {title, body},
    android: {notification: {channelId: "APP_NOTIFICATIONS"}},
  });
}

export const notifyWaitlistStatus = onDocumentUpdated(
  "waitlistEntries/{id}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status) return;

    if (after.status === "WON") {
      await pushTo(
        after.entrantId,
        "Lottery Won!",
        "Congratulations! You have won the lottery."
      );
    } else if (after.status === "LOST") {
      await pushTo(
        after.entrantId,
        "Lottery Lost!",
        "Sorry! You did not win the lottery."
      );
    }
  }
);

export const notifyReservationStatus = onDocumentUpdated(
  "reservations/{id}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status) return;

    if (after.status === "CONFIRMED") {
      await pushTo(
        after.entrantId,
        "Reservation Confirmed!",
        "Your campsite reservation has been confirmed."
      );
    } else if (after.status === "CANCELLED") {
      await pushTo(
        after.entrantId,
        "Reservation Cancelled!",
        "Your campsite reservation has been cancelled."
      );
    }
  }
);

/**
 * Confirms a new reservation to its entrant. Reservations are created already
 * CONFIRMED, so notifyReservationStatus (updates only) never sees them.
 */
export const notifyReservationCreated = onDocumentCreated(
    "reservations/{id}",
    async (event) => {
        const reservation = event.data?.data();
        if (reservation?.status !== "CONFIRMED") return;
        await pushTo(
            reservation.entrantId,
            "Reservation Confirmed!",
            "Your campsite reservation has been confirmed."
        );
    }
);