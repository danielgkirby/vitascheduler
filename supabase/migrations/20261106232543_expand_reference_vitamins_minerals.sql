/*
# Expand reference catalog with more vitamins, minerals, and supplements

Plain-English summary: adds about 75 more vitamin, mineral, and supplement entries to the Identify reference list so visitors can look up a wider range of products.

1. Modified Tables
- `reference_items`: new rows added. No existing rows are changed.

2. Security
- No change to access. Visitors can still only read the catalog.

3. Notes
- Rows use fixed ids so the migration produces the same content on every rebuild.
- Rows whose names already exist are skipped.
- Entries are general information only, not medical advice.
*/

INSERT INTO reference_items (id, name, category, common_use, typical_form, notes) VALUES
  ('a0000000-0000-4000-8000-000000000026', 'Vitamin A (Retinyl Palmitate)', 'vitamin', 'Supports vision, immune function, and skin health', 'Softgel or tablet', 'Too much preformed vitamin A can be harmful in pregnancy. Ask a clinician first if pregnant.'),
  ('a0000000-0000-4000-8000-000000000027', 'Vitamin B1 (Thiamine)', 'vitamin', 'Supports energy metabolism and nerve function', 'Tablet or capsule', 'Generally well tolerated.'),
  ('a0000000-0000-4000-8000-000000000028', 'Vitamin B2 (Riboflavin)', 'vitamin', 'Supports energy production and healthy skin and eyes', 'Tablet or capsule', 'Turns urine bright yellow. This is harmless.'),
  ('a0000000-0000-4000-8000-000000000029', 'Vitamin B3 (Niacin)', 'vitamin', 'Supports energy metabolism and cholesterol balance', 'Tablet or extended-release tablet', 'Can cause flushing. High doses need clinician supervision.'),
  ('a0000000-0000-4000-8000-000000000030', 'Vitamin B5 (Pantothenic Acid)', 'vitamin', 'Supports fatty acid and energy metabolism', 'Capsule or tablet', 'Usually found in B-complex blends.'),
  ('a0000000-0000-4000-8000-000000000031', 'Vitamin B6 (Pyridoxine)', 'vitamin', 'Supports nerve function and red blood cell formation', 'Tablet or capsule', 'Long-term high doses can cause nerve symptoms. Stay within label limits.'),
  ('a0000000-0000-4000-8000-000000000032', 'Biotin (Vitamin B7)', 'vitamin', 'Supports hair, skin, nail health, and metabolism', 'Capsule, softgel, or gummy', 'High doses can interfere with some lab tests, including thyroid tests.'),
  ('a0000000-0000-4000-8000-000000000033', 'L-Methylfolate (Active Folate)', 'vitamin', 'Active form of folate for people who convert folic acid poorly', 'Tablet or capsule', 'Ask a clinician if you take seizure or methotrexate medicines.'),
  ('a0000000-0000-4000-8000-000000000034', 'Methylcobalamin (Active B12)', 'vitamin', 'Active form of vitamin B12 for nerve and blood health', 'Sublingual tablet or liquid', 'Can be taken alongside other B vitamins.'),
  ('a0000000-0000-4000-8000-000000000035', 'Vitamin D2 (Ergocalciferol)', 'vitamin', 'Raises vitamin D levels and supports bones', 'Capsule', 'Dose is usually set by blood test results.'),
  ('a0000000-0000-4000-8000-000000000036', 'Vitamin E (d-Alpha Tocopherol)', 'vitamin', 'Antioxidant that supports skin and immune function', 'Softgel', 'High doses may increase bleeding risk with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000037', 'Vitamin K1 (Phytonadione)', 'vitamin', 'Needed for normal blood clotting', 'Tablet or injection', 'Keep vitamin K intake consistent if you take warfarin.'),
  ('a0000000-0000-4000-8000-000000000038', 'Choline', 'vitamin', 'Supports liver function and brain development', 'Capsule or powder', 'High doses can cause body odor and low blood pressure.'),
  ('a0000000-0000-4000-8000-000000000039', 'Prenatal Multivitamin', 'supplement', 'Covers added nutritional needs during pregnancy and breastfeeding', 'Tablet or capsule', 'Usually includes folate and iron. Confirm with your prenatal provider.'),
  ('a0000000-0000-4000-8000-000000000040', 'B-Complex with Vitamin C', 'vitamin', 'Combined B vitamins and vitamin C for daily energy support', 'Tablet or capsule', 'Check labels to avoid doubling B vitamins with other products.'),
  ('a0000000-0000-4000-8000-000000000041', 'Calcium Citrate', 'mineral', 'Supports bone health, especially with low stomach acid', 'Tablet or chewable', 'Absorbs well with or without food. Separate from iron by two hours.'),
  ('a0000000-0000-4000-8000-000000000042', 'Magnesium Oxide', 'mineral', 'Relieves occasional constipation and heartburn', 'Tablet or capsule', 'Can loosen stools. Absorbs less than other magnesium forms.'),
  ('a0000000-0000-4000-8000-000000000043', 'Magnesium Citrate', 'mineral', 'Supports muscle and nerve function and gentle regularity', 'Tablet, capsule, or powder', 'Can cause loose stools at higher doses.'),
  ('a0000000-0000-4000-8000-000000000044', 'Magnesium L-Threonate', 'mineral', 'Form studied for memory and sleep support', 'Capsule', 'Limited long-term human data. Discuss with a clinician.'),
  ('a0000000-0000-4000-8000-000000000045', 'Magnesium Malate', 'mineral', 'Supports energy and muscle comfort', 'Tablet', 'Use caution with kidney disease.'),
  ('a0000000-0000-4000-8000-000000000046', 'Chromium Picolinate', 'mineral', 'Supports insulin action and blood sugar metabolism', 'Capsule or tablet', 'May affect blood sugar. Monitor if taking diabetes medicines.'),
  ('a0000000-0000-4000-8000-000000000047', 'Copper Gluconate', 'mineral', 'Supports iron use and nerve and immune function', 'Tablet or capsule', 'Take separately from zinc to avoid competition.'),
  ('a0000000-0000-4000-8000-000000000048', 'Potassium Iodide (Iodine)', 'mineral', 'Supports thyroid hormone production', 'Tablet or drops', 'Use only if a clinician recommends it, especially with thyroid conditions.'),
  ('a0000000-0000-4000-8000-000000000049', 'Iron Bisglycinate', 'mineral', 'Gentler iron form for people with sensitive stomachs', 'Capsule or tablet', 'Keep away from calcium and antacids at the same time.'),
  ('a0000000-0000-4000-8000-000000000050', 'Iron Polysaccharide Complex', 'mineral', 'Iron form that may cause less stomach upset', 'Capsule', 'Iron is dangerous to young children in excess. Store out of reach.'),
  ('a0000000-0000-4000-8000-000000000051', 'Manganese', 'mineral', 'Supports bone formation and antioxidant enzymes', 'Tablet', 'Avoid excess intake.'),
  ('a0000000-0000-4000-8000-000000000052', 'Molybdenum', 'mineral', 'Trace mineral for enzyme function', 'Tablet', 'Needed only in trace amounts.'),
  ('a0000000-0000-4000-8000-000000000053', 'Selenium (Selenomethionine)', 'mineral', 'Antioxidant that supports thyroid and immune function', 'Tablet or capsule', 'Too much selenium is toxic. Stay within label limits.'),
  ('a0000000-0000-4000-8000-000000000054', 'Zinc Picolinate', 'mineral', 'Zinc form with good absorption for immune support', 'Capsule or tablet', 'Long-term high doses can lower copper levels.'),
  ('a0000000-0000-4000-8000-000000000055', 'Boron', 'mineral', 'Supports bone and joint health', 'Capsule', 'Limited evidence. Avoid excess intake.'),
  ('a0000000-0000-4000-8000-000000000056', 'Potassium Citrate', 'mineral', 'Helps prevent certain kidney stones by raising urine citrate', 'Extended-release tablet', 'Can raise potassium. Use caution with potassium-sparing medicines.'),
  ('a0000000-0000-4000-8000-000000000057', 'Collagen Peptides', 'supplement', 'Supports skin, joints, and connective tissue', 'Powder or capsule', 'Generally well tolerated.'),
  ('a0000000-0000-4000-8000-000000000058', 'Glucosamine Sulfate', 'supplement', 'Often used for joint comfort', 'Capsule or tablet', 'Can affect blood sugar in some people. Shellfish-derived products are not suitable for shellfish allergy.'),
  ('a0000000-0000-4000-8000-000000000059', 'Chondroitin Sulfate', 'supplement', 'Often used with glucosamine for joint comfort', 'Capsule', 'May increase bleeding risk with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000060', 'Curcumin (Turmeric Extract)', 'supplement', 'Often used for inflammation and joint comfort', 'Capsule or softgel', 'May increase bleeding risk and affect gallbladder conditions.'),
  ('a0000000-0000-4000-8000-000000000061', 'Melatonin', 'supplement', 'Supports sleep onset and timing of the sleep cycle', 'Tablet, gummy, or capsule', 'Can cause morning grogginess. Check with a clinician before combining with other medicines.'),
  ('a0000000-0000-4000-8000-000000000062', 'Ashwagandha', 'supplement', 'Herb used for stress and sleep support', 'Capsule or powder', 'Avoid during pregnancy. Can affect thyroid and liver in rare cases.'),
  ('a0000000-0000-4000-8000-000000000063', 'Saccharomyces boulardii', 'supplement', 'Probiotic yeast used around antibiotic use and travel diarrhea', 'Capsule', 'Not suitable for people with weakened immune systems or central venous catheters.'),
  ('a0000000-0000-4000-8000-000000000064', 'Psyllium Husk', 'supplement', 'Soluble fiber for regularity and cholesterol support', 'Powder or capsule', 'Take with plenty of water. Separate from other medicines by two hours.'),
  ('a0000000-0000-4000-8000-000000000065', 'L-Theanine', 'supplement', 'Amino acid used for calm focus and relaxation', 'Capsule or powder', 'Can add to the effects of sedating medicines.'),
  ('a0000000-0000-4000-8000-000000000066', 'L-Carnitine', 'supplement', 'Supports fatty acid transport and exercise recovery', 'Capsule or liquid', 'Can cause body odor and stomach upset.'),
  ('a0000000-0000-4000-8000-000000000067', 'Creatine Monohydrate', 'supplement', 'Supports strength, power, and muscle energy', 'Powder or capsule', 'Drink plenty of water. Ask a clinician if you have kidney disease.'),
  ('a0000000-0000-4000-8000-000000000068', 'Ginkgo Biloba', 'supplement', 'Herb used for memory and circulation support', 'Capsule or tablet', 'Increases bleeding risk. Stop before surgery and check interactions.'),
  ('a0000000-0000-4000-8000-000000000069', 'Saw Palmetto', 'supplement', 'Herb used for urinary symptoms related to an enlarged prostate', 'Capsule or softgel', 'Can affect hormone-related medicines. Discuss with a clinician.'),
  ('a0000000-0000-4000-8000-000000000070', 'Garlic Extract', 'supplement', 'Used to support healthy cholesterol and blood pressure', 'Capsule or tablet', 'Increases bleeding risk with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000071', 'Ginger Root', 'supplement', 'Used for nausea and digestive comfort', 'Capsule or chew', 'May add to bleeding risk with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000072', 'Echinacea', 'supplement', 'Herb used for cold and immune support', 'Capsule, tincture, or tea', 'Ask a clinician first if you have an autoimmune condition.'),
  ('a0000000-0000-4000-8000-000000000073', 'Elderberry', 'supplement', 'Used for seasonal immune support', 'Syrup, gummy, or capsule', 'Use only commercial preparations. Raw elderberries are not safe.'),
  ('a0000000-0000-4000-8000-000000000074', 'Green Tea Extract (EGCG)', 'supplement', 'Antioxidant often used for metabolism and heart support', 'Capsule', 'High doses can affect the liver. Avoid taking on an empty stomach.'),
  ('a0000000-0000-4000-8000-000000000075', 'Saint John''s Wort', 'supplement', 'Herb used for mild low mood', 'Capsule or tablet', 'Interacts with many prescription medicines, including birth control, antidepressants, and blood thinners. Ask a clinician first.'),
  ('a0000000-0000-4000-8000-000000000076', 'Valerian Root', 'supplement', 'Herb used for sleep and relaxation', 'Capsule or tea', 'Can cause drowsiness. Avoid combining with other sedatives.'),
  ('a0000000-0000-4000-8000-000000000077', 'Milk Thistle (Silymarin)', 'supplement', 'Used to support liver health', 'Capsule or tablet', 'Can interact with some medicines processed by the liver.'),
  ('a0000000-0000-4000-8000-000000000078', 'Lutein', 'supplement', 'Carotenoid for eye and macular health', 'Softgel or tablet', 'Take with a meal that contains fat for better absorption.'),
  ('a0000000-0000-4000-8000-000000000079', 'Zeaxanthin', 'supplement', 'Carotenoid that supports eye health alongside lutein', 'Softgel', 'Often paired with lutein.'),
  ('a0000000-0000-4000-8000-000000000080', 'Lycopene', 'supplement', 'Antioxidant found in tomatoes, often used for heart and prostate health', 'Softgel or capsule', 'Take with food for better absorption.'),
  ('a0000000-0000-4000-8000-000000000081', 'Astaxanthin', 'supplement', 'Antioxidant used for skin and exercise recovery', 'Softgel', 'Generally well tolerated. Follow label dosing.'),
  ('a0000000-0000-4000-8000-000000000082', 'Resveratrol', 'supplement', 'Antioxidant from grape skin used for heart and metabolic support', 'Capsule', 'May affect blood thinners and some liver-processed medicines.'),
  ('a0000000-0000-4000-8000-000000000083', 'Alpha-Lipoic Acid', 'supplement', 'Antioxidant used for nerve comfort and blood sugar support', 'Capsule', 'Can lower blood sugar. Monitor if taking diabetes medicines.'),
  ('a0000000-0000-4000-8000-000000000084', 'N-Acetyl Cysteine (NAC)', 'supplement', 'Used to support antioxidant and respiratory function', 'Capsule or effervescent tablet', 'Can cause stomach upset. Ask a clinician if you have asthma.'),
  ('a0000000-0000-4000-8000-000000000085', 'Hyaluronic Acid', 'supplement', 'Used to support skin hydration and joint lubrication', 'Capsule or tablet', 'Generally well tolerated.'),
  ('a0000000-0000-4000-8000-000000000086', 'Berberine', 'supplement', 'Plant compound studied for blood sugar and cholesterol support', 'Capsule', 'Can interact with diabetes and blood pressure medicines. Ask a clinician first.'),
  ('a0000000-0000-4000-8000-000000000087', 'Rhodiola Rosea', 'supplement', 'Adaptogenic herb used for fatigue and stress', 'Capsule', 'Can affect blood pressure and interact with antidepressants.'),
  ('a0000000-0000-4000-8000-000000000088', 'Fenugreek', 'supplement', 'Seed used to support blood sugar and milk supply', 'Capsule or powder', 'Can lower blood sugar. May cause digestive upset.'),
  ('a0000000-0000-4000-8000-000000000089', 'Cranberry Extract', 'supplement', 'Used to support urinary tract health', 'Capsule or tablet', 'May interact with warfarin. Not a treatment for an active infection.'),
  ('a0000000-0000-4000-8000-000000000090', 'Digestive Enzymes', 'supplement', 'Helps break down food for people with digestive discomfort', 'Capsule', 'Take with meals. Ask a clinician if you have a pancreas condition.'),
  ('a0000000-0000-4000-8000-000000000091', 'Lactase Enzyme', 'supplement', 'Helps digest lactose in dairy', 'Tablet or chewable', 'Take right before eating dairy.'),
  ('a0000000-0000-4000-8000-000000000092', 'Inositol', 'supplement', 'Used for mood, insulin sensitivity, and ovarian health', 'Powder or capsule', 'Ask a clinician first if pregnant or managing diabetes.'),
  ('a0000000-0000-4000-8000-000000000093', 'Ubiquinol', 'supplement', 'Active form of CoQ10 for energy and heart support', 'Softgel', 'May lower blood pressure slightly.'),
  ('a0000000-0000-4000-8000-000000000094', 'Beta-Alanine', 'supplement', 'Used to support exercise endurance', 'Powder or capsule', 'Can cause harmless tingling of the skin.'),
  ('a0000000-0000-4000-8000-000000000095', 'Maca Root', 'supplement', 'Root used for energy and general wellness', 'Powder or capsule', 'Ask a clinician if you have a hormone-sensitive condition.'),
  ('a0000000-0000-4000-8000-000000000096', 'Black Cohosh', 'supplement', 'Herb used for menopause symptoms', 'Capsule or tablet', 'Rare liver concerns have been reported. Discuss with a clinician, especially with liver disease.'),
  ('a0000000-0000-4000-8000-000000000097', 'Red Yeast Rice', 'supplement', 'Traditional supplement used for cholesterol', 'Capsule', 'Contains a compound similar to statin medicine. Do not combine with statins without advice.'),
  ('a0000000-0000-4000-8000-000000000098', 'Dong Quai', 'supplement', 'Herb used in traditional medicine for menstrual and circulation support', 'Capsule or tea', 'Increases bleeding risk. Avoid with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000099', 'Feverfew', 'supplement', 'Herb used for migraine prevention', 'Capsule or tablet', 'Can increase bleeding risk. Avoid during pregnancy.'),
  ('a0000000-0000-4000-8000-000000000100', 'Quercetin', 'supplement', 'Plant flavonoid used for antioxidant and allergy support', 'Capsule or tablet', 'Can interact with some antibiotics and blood thinners. Ask a clinician if unsure.'),
  ('a0000000-0000-4000-8000-000000000101', 'Bromelain', 'supplement', 'Enzyme from pineapple used for digestion and swelling support', 'Capsule or tablet', 'May increase bleeding risk. Avoid with blood thinners.')
ON CONFLICT DO NOTHING;
