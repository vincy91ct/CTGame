import { playerPersonAsset } from './player.person';
import { civilianPersonAsset } from './civilian.person';
import { policeOfficerPersonAsset } from './policeOfficer.person';
import { paramedic118PersonAsset } from './paramedic118.person';
import { gangMemberPersonAsset } from './gangMember.person';
import { footballPlayerPersonAsset } from './footballPlayer.person';
import { motoRiderPersonAsset } from './motoRider.person';

export {
  playerPersonAsset,
  civilianPersonAsset,
  policeOfficerPersonAsset,
  paramedic118PersonAsset,
  gangMemberPersonAsset,
  footballPlayerPersonAsset,
  motoRiderPersonAsset,
};

export const PEOPLE_ASSETS = [
  playerPersonAsset,
  civilianPersonAsset,
  policeOfficerPersonAsset,
  paramedic118PersonAsset,
  gangMemberPersonAsset,
  footballPlayerPersonAsset,
  motoRiderPersonAsset,
] as const;
