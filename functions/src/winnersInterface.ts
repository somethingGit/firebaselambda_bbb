import {firestore} from "firebase-admin";
import Timestamp = firestore.Timestamp;

export interface WinnersInterface {
    winners: string[] // User IDs
    wonSite: string[] // Campsite IDs
    ownersOfCampsite: string[] // Owner ID's
    // Day of which the lottery got run and winners got picked
    winDate: Timestamp
}
