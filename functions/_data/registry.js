import drVarun from "./dr-varun.js";
import drGayatri from "./dr-gayatri.js";
import drPoonam from "./dr-poonam.js";
import a1ChineseAbk from "./a1-chinese-abk.js";

const CLINICS = {
  "dr-varun-dental-clinic": drVarun,
  "dr-gayatri-family-dental-clinic": drGayatri,
  "dr-poonams-womens-clinic": drPoonam,
  "a1-chinese-abk": a1ChineseAbk
};

export function getClinic(slug) {
  return CLINICS[slug] || null;
}
