import { palazzoBaroccoBuildingAsset } from './palazzoBarocco.building';
import { palazzoUmbertinoBuildingAsset } from './palazzoUmbertino.building';
import { palazzoResidenzialeBuildingAsset } from './palazzoResidenziale.building';
import { palazzoCommercialeBuildingAsset } from './palazzoCommerciale.building';
import { casaStoricaPopolareBuildingAsset } from './casaStoricaPopolare.building';
import { edificioIndustrialeBuildingAsset } from './edificioIndustriale.building';
import { chioscoCataneseBuildingAsset } from './chioscoCatanese.building';

export {
  palazzoBaroccoBuildingAsset,
  palazzoUmbertinoBuildingAsset,
  palazzoResidenzialeBuildingAsset,
  palazzoCommercialeBuildingAsset,
  casaStoricaPopolareBuildingAsset,
  edificioIndustrialeBuildingAsset,
  chioscoCataneseBuildingAsset,
};

export const BUILDING_ASSETS = [
  palazzoBaroccoBuildingAsset,
  palazzoUmbertinoBuildingAsset,
  palazzoResidenzialeBuildingAsset,
  palazzoCommercialeBuildingAsset,
  casaStoricaPopolareBuildingAsset,
  edificioIndustrialeBuildingAsset,
  chioscoCataneseBuildingAsset,
] as const;
