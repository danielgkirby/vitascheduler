import type { Identity } from './schema.ts';

const nutrients = [
  ['Vitamin D', 'VitaminD', 'vitamin d'], ['Vitamin C', 'VitaminC', 'vitamin c'],
  ['Vitamin B12', 'VitaminB12', 'vitamin b12'], ['Calcium', 'Calcium', 'calcium'],
  ['Iron', 'Iron', 'iron'], ['Magnesium', 'Magnesium', 'magnesium'], ['Zinc', 'Zinc', 'zinc'],
  ['Folate', 'Folate', 'folate'], ['Vitamin K', 'VitaminK', 'vitamin k'],
  ['Omega-3 fatty acids', 'Omega3FattyAcids', 'omega-3 fatty acids'],
  ['Multivitamin/mineral', 'MVMS', 'multivitamin'], ['Potassium', 'Potassium', 'potassium'],
] as const;
export const SUPPLEMENTS: Identity[] = nutrients.map(([name, ods, ingredient]) => ({
  key: `ods:${ods}`, name, kind: 'supplement', ods, ingredients: ods === 'MVMS' ? [] : [ingredient], classes: [],
}));
export const MVP_PRELOAD = [
  ...SUPPLEMENTS.filter((i) => ['VitaminD', 'Calcium', 'Iron', 'Magnesium'].includes(i.ods ?? '')),
  { key: 'rx:966221', rxcui: '966221', setId: 'c22af2e0-fb36-4645-a911-3d293af5bd88', name: 'Levothyroxine sodium 0.05 MG Oral Tablet', kind: 'medication' as const, ingredients: [], classes: [] },
  { key: 'rx:861007', rxcui: '861007', setId: '30658e19-8e6e-49aa-a007-e414224797c5', name: 'Metformin hydrochloride 500 MG Oral Tablet', kind: 'medication' as const, ingredients: [], classes: [] },
];
