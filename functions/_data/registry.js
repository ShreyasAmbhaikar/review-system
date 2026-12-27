import drVarun from "./dr-varun.js";
import drGayatri from "./dr-gayatri.js";
import drPoonam from "./dr-poonam.js";
import a1ChineseAbk from "./a1-chinese-abk.js";
import drSneha from "./dr-sneha.js";
import drChintan from "./dr-chintan.js";
import drChintanKharadi from "./dr-chintan-kharadi.js";
import suvarnasandhya from "./suvarnasandhya.js";
import drDeepika from "./dr-deepika.js";

const CLINICS = {
  "dr-varun-dental-clinic": drVarun,
  "dr-gayatri-family-dental-clinic": drGayatri,
  "dr-poonams-womens-clinic": drPoonam,
  "a1-chinese-abk": a1ChineseAbk,
  "dr-sneha-dentist": drSneha,
  "dr-chintan-gujarathi-ruby-hall-clinic": drChintan,
  "dr-chintan-gujarathi-manipal-hospital-kharadi": drChintanKharadi,
  "suvarnasandhya-clinic-dr-pushkraj-deshmukh": suvarnasandhya,
  "dr-deepika-lalwani-nagwani": drDeepika
};

const DAILY_CAP_CONFIG = {
  "dr-varun-dental-clinic": { min: 10, max: 10 },
  "a1-chinese-abk": { min: 10, max: 10 },
  "dr-poonams-womens-clinic": { min: 10, max: 10 },
  "dr-gayatri-family-dental-clinic": { min: 7, max: 13 },
  "dr-sneha-dentist": { min: 15, max: 15 },
  "dr-chintan-gujarathi-ruby-hall-clinic": { min: 15, max: 15 },
  "dr-chintan-gujarathi-manipal-hospital-kharadi": { min: 15, max: 15 },
  "suvarnasandhya-clinic-dr-pushkraj-deshmukh": { min: 15, max: 15 },
  "dr-deepika-lalwani-nagwani": { min: 15, max: 15 }
};

export function getClinic(slug) {
  return CLINICS[slug] || null;
}

export function getDailyCapConfig(slug) {
  return DAILY_CAP_CONFIG[slug] || { min: 7, max: 13 };
}

export function rollDailyCap(slug) {
  const { min, max } = getDailyCapConfig(slug);
  if (min === max) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
