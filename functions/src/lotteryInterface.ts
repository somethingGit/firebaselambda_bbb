import {firestore} from "firebase-admin";
import Timestamp = firestore.Timestamp;

/**
 * An interface for Lotteries which we use to convert over from the
 * Firebase way of storing things to be more easily used.
 */
export interface Lotteries {
    bookingEnd: Timestamp
    bookingStart: Timestamp
    campsiteIds: string[]
    entryIds: string[]
    lotteryId: string
    numberOfWinners: number
    ownerIds: string[]
    registrationEnd: Timestamp
    registrationStart: Timestamp
    status: string
    waitlistCapacity: number
}
