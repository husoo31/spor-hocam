import { nutritionCoverage } from './nutrition.js';

// Health Canada dietary reference tables, ages 1–8 then ages 9–13 through 71+ for each sex.
// https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables.html
const DRI = {
  vitA: {RDA: [300, 400, 600, 900, 900, 900, 900, 900, 600, 700, 700, 700, 700, 700], UL: [600, 900, 1700, 2800, 3000, 3000, 3000, 3000, 1700, 2800, 3000, 3000, 3000, 3000]},
  vitD: {RDA: [15, 15, 15, 15, 15, 15, 15, 20, 15, 15, 15, 15, 15, 20], UL: [63, 75, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]},
  vitE: {RDA: [6, 7, 11, 15, 15, 15, 15, 15, 11, 15, 15, 15, 15, 15], UL: [200, 300, 600, 800, 1000, 1000, 1000, 1000, 600, 800, 1000, 1000, 1000, 1000]},
  vitK: {AI: [30, 55, 60, 75, 120, 120, 120, 120, 60, 75, 90, 90, 90, 90]},
  vitC: {RDA: [15, 25, 45, 75, 90, 90, 90, 90, 45, 65, 75, 75, 75, 75], UL: [400, 650, 1200, 1800, 2000, 2000, 2000, 2000, 1200, 1800, 2000, 2000, 2000, 2000]},
  b1: {RDA: [0.5, 0.6, 0.9, 1.2, 1.2, 1.2, 1.2, 1.2, 0.9, 1, 1.1, 1.1, 1.1, 1.1]},
  b2: {RDA: [0.5, 0.6, 0.9, 1.3, 1.3, 1.3, 1.3, 1.3, 0.9, 1, 1.1, 1.1, 1.1, 1.1]},
  niacinEquivalent: {RDA: [6, 8, 12, 16, 16, 16, 16, 16, 12, 14, 14, 14, 14, 14], UL: [10, 15, 20, 30, 35, 35, 35, 35, 20, 30, 35, 35, 35, 35]},
  b6: {RDA: [0.5, 0.6, 1, 1.3, 1.3, 1.3, 1.7, 1.7, 1, 1.2, 1.3, 1.3, 1.5, 1.5], UL: [30, 40, 60, 80, 100, 100, 100, 100, 60, 80, 100, 100, 100, 100]},
  folate: {RDA: [150, 200, 300, 400, 400, 400, 400, 400, 300, 400, 400, 400, 400, 400], UL: [300, 400, 600, 800, 1000, 1000, 1000, 1000, 600, 800, 1000, 1000, 1000, 1000]},
  b12: {RDA: [0.9, 1.2, 1.8, 2.4, 2.4, 2.4, 2.4, 2.4, 1.8, 2.4, 2.4, 2.4, 2.4, 2.4]},
  b5: {AI: [2, 3, 4, 5, 5, 5, 5, 5, 4, 5, 5, 5, 5, 5]},
  b7: {AI: [8, 12, 20, 25, 30, 30, 30, 30, 20, 25, 30, 30, 30, 30]},
  choline: {AI: [200, 250, 375, 550, 550, 550, 550, 550, 375, 400, 425, 425, 425, 425], UL: [1000, 1000, 2000, 3000, 3500, 3500, 3500, 3500, 2000, 3000, 3500, 3500, 3500, 3500]},
  calcium: {RDA: [700, 1000, 1300, 1300, 1000, 1000, 1000, 1200, 1300, 1300, 1000, 1000, 1200, 1200], UL: [2500, 2500, 3000, 3000, 2500, 2500, 2000, 2000, 3000, 3000, 2500, 2500, 2000, 2000]},
  chromium: {AI: [11, 15, 25, 35, 35, 35, 30, 30, 21, 24, 25, 25, 20, 20]},
  copper: {RDA: [0.34, 0.44, 0.7, 0.89, 0.9, 0.9, 0.9, 0.9, 0.7, 0.89, 0.9, 0.9, 0.9, 0.9], UL: [1, 3, 5, 8, 10, 10, 10, 10, 5, 8, 10, 10, 10, 10]},
  iodine: {RDA: [90, 90, 120, 150, 150, 150, 150, 150, 120, 150, 150, 150, 150, 150], UL: [200, 300, 600, 900, 1100, 1100, 1100, 1100, 600, 900, 1100, 1100, 1100, 1100]},
  fluoride: {AI: [0.7, 1, 2, 3, 4, 4, 4, 4, 2, 3, 3, 3, 3, 3], UL: [1.3, 2.2, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]},
  chloride: {AI: [1500, 1900, 2300, 2300, 2300, 2300, 2000, 1800, 2300, 2300, 2300, 2300, 2000, 1800], UL: [2300, 2900, 3400, 3600, 3600, 3600, 3600, 3600, 3400, 3600, 3600, 3600, 3600, 3600]},
  iron: {RDA: [7, 10, 8, 11, 8, 8, 8, 8, 8, 15, 18, 18, 8, 8], UL: [40, 40, 40, 45, 45, 45, 45, 45, 40, 45, 45, 45, 45, 45]},
  magnesium: {RDA: [80, 130, 240, 410, 400, 420, 420, 420, 240, 360, 310, 320, 320, 320], UL: [65, 110, 350, 350, 350, 350, 350, 350, 350, 350, 350, 350, 350, 350]},
  manganese: {AI: [1.2, 1.5, 1.9, 2.2, 2.3, 2.3, 2.3, 2.3, 1.6, 1.6, 1.8, 1.8, 1.8, 1.8], UL: [2, 3, 6, 9, 11, 11, 11, 11, 6, 9, 11, 11, 11, 11]},
  molybdenum: {RDA: [17, 22, 34, 43, 45, 45, 45, 45, 34, 43, 45, 45, 45, 45], UL: [300, 600, 1100, 1700, 2000, 2000, 2000, 2000, 1100, 1700, 2000, 2000, 2000, 2000]},
  phosphorus: {RDA: [460, 500, 1250, 1250, 700, 700, 700, 700, 1250, 1250, 700, 700, 700, 700], UL: [3000, 3000, 4000, 4000, 4000, 4000, 4000, 3000, 4000, 4000, 4000, 4000, 4000, 3000]},
  selenium: {RDA: [20, 30, 40, 55, 55, 55, 55, 55, 40, 55, 55, 55, 55, 55], UL: [90, 150, 280, 400, 400, 400, 400, 400, 280, 400, 400, 400, 400, 400]},
  zinc: {RDA: [3, 5, 8, 11, 11, 11, 11, 11, 8, 9, 8, 8, 8, 8], UL: [7, 12, 23, 34, 40, 40, 40, 40, 23, 34, 40, 40, 40, 40]},
  potassium: {AI: [2000, 2300, 2500, 3000, 3400, 3400, 3400, 3400, 2300, 2300, 2600, 2600, 2600, 2600]},
  sodium: {AI: [800, 1000, 1200, 1500, 1500, 1500, 1500, 1500, 1200, 1500, 1500, 1500, 1500, 1500], CDRR: [1200, 1500, 1800, 2300, 2300, 2300, 2300, 2300, 1800, 2300, 2300, 2300, 2300, 2300]},
  la: {AI: [7, 10, 12, 16, 17, 17, 14, 14, 10, 11, 12, 12, 11, 11]},
  ala: {AI: [0.7, 0.9, 1.2, 1.6, 1.6, 1.6, 1.6, 1.6, 1, 1.1, 1.1, 1.1, 1.1, 1.1]},
  fiber: {AI: [19, 25, 31, 38, 38, 38, 30, 30, 26, 26, 25, 25, 21, 21]},
};

const LIMITED_FORMS = {
  vitA: {key:'retinol', note:'önceden oluşmuş A vitamini'},
  magnesium: {key:'magnesium', supplementsOnly:true, note:'takviye ve ilaç kaynaklı magnezyum'},
  folate: {key:'folicAcid', note:'eklenmiş folik asit'},
  niacinEquivalent: {key:'addedNiacin', note:'eklenmiş niasin'},
  vitE: {key:'syntheticVitE', note:'sentetik E vitamini'},
};

export function intakeReferences({age, sex} = {}) {
  const years = Number(age);
  if (!Number.isInteger(years) || years < 1 || years > 130 || (years >= 9 && !['m','f'].includes(sex))) return {};
  const group = [3,8,13,18,30,50,70,130].findIndex(max => years <= max);
  const column = group + (group >= 2 && sex === 'f' ? 6 : 0);
  return Object.fromEntries(Object.entries(DRI).map(([key, values]) => [
    key, Object.fromEntries(Object.entries(values).map(([kind, value]) => [kind, Array.isArray(value) ? value[column] : value])),
  ]));
}

export function intakeUpperLimits(references, meals, supplements) {
  const limits = Object.entries(references).filter(([, reference]) => reference.UL);
  const keys = limits.map(([key]) => LIMITED_FORMS[key]?.key || key);
  const all = nutritionCoverage([...meals, ...supplements], keys);
  const fromSupplements = nutritionCoverage(supplements, ['magnesium']);
  return Object.fromEntries(limits.map(([key, reference]) => {
    const form = LIMITED_FORMS[key];
    const measured = form?.supplementsOnly ? fromSupplements.magnesium : all[form?.key || key];
    return [key, {...measured, limit:reference.UL, note:form?.note, exceeded:measured.amount !== null && measured.amount > reference.UL}];
  }));
}
