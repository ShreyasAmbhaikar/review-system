import drVarun from "./dr-varun.js";
import drGayatri from "./dr-gayatri.js";

const CLINICS = {
  "dr-varun": drVarun,
  "dr-varun-dental-clinic": drVarun,
  "dr-gayatri": drGayatri,
  "dr-gayatri-dental-clinic": drGayatri
};

export function getClinic(slug) {
  return CLINICS[slug] || null;
}
