---
name: neofeed-clinical-rules
description: Use before changing, reviewing or explaining a NeoFeed calculation (a limit, target band, unit, conversion or rounding in calculator.jsx or data.js, or a figure on the printed TPN order). Every rule the calculator enforces as coded, where the code enforces it, its clinical source, and the synthetic orders the test suite runs.
---

# NeoFeed clinical rules

Pp owns this file. It lists every limit, unit and rounding rule the calculator enforces, as the code
does it on `main` after PR #171 (`CONSTANTS_VERSION` 2026-10-27.2), with Pp's answers of 2026-10-28 to
Q1–Q3, the nutrition-meeting change of 2026-10-28 (`CONSTANTS_VERSION` 2026-10-28.1), and her answers
of 2026-11-18 to Q6, Q8–Q11, Q17 and Q22 (`CONSTANTS_VERSION` 2026-11-18.1), and her answers of 2026-11-20
to Q5, Q7, Q12–Q15 and Q18 (`CONSTANTS_VERSION` 2026-11-20.1), and her decision of 2026-12-18 that an
amber alert that asks for no action and leaves no trace is removed, not logged ([Amber alerts](#amber-alerts-2026-12-18)). Each rule has a stable ID (`CR-…`)
that other work cites: NF-12 shows the breast-milk assumption from `CR-U-BREASTMILK`, NF-28 checks the
reference tables against these values (`test/verify-reference-tabs.cjs`): a cell a rule codes must hold
that value, and every value coded here needs its unit in `tools/reference-tabs.json`.

The clinical numbers are Pp's. An agent documents and tests what the code does; where the code and its
source disagree, or no source exists, the rule names a question under [Questions for Pp](#questions-for-pp)
and the code stays as it is until she answers. How sources are cited, and their PMIDs:
[Sources](#sources).

## Before you change calculation code

1. Find every rule your change touches: search this file for the constant, function or alert title.
2. Change the rule's block in the same commit as the code: its `coded` value, its `where` anchor, its
   cases. A change that moves a printed figure also needs the change protocol in
   `docs/CLINICAL_CONSTANTS.md` (source citation, register row, `CONSTANTS_VERSION` bump, CHANGELOG).
   A new `stop` rule's ID also goes into `submitStops` in `calculator.jsx`, the list each save sends
   and `gas-backend.gs` checks; the harness fails until the list and the stop rules match.
3. Run `node test/verify-clinical-rules.cjs`. Red means the code and this file disagree: find which one is
   wrong. A case is edited to match the code only when Pp has agreed the new behaviour.

## Adding a case

Copy a case line inside the rule's ```` ```rule ```` block, change the numbers and the expectation, and
run the harness. `node test/verify-clinical-rules.cjs --show CR-GIR-MAX` prints what each case of one
rule produced (its alerts and Submit state), which is the quickest way to find the boundary.

- **The first line** of a block is the rule: `kind`, `coded` (each key a path in `data.js`, each value
  what it must be) and `where` (`file`, `line`, `has`: the code that enforces it must contain `has`).
  When lines move, `--fix-lines` rewrites the numbers.
- **A case** is either `fn` (a `data.js` function and its `args`, with the `want`ed result) or an order
  typed into the real Calculator: `infant` `{g, bw, dol}` (bw defaults to g, DOL to 10, the bed is
  NICU, so dead space starts at 30 mL), `route` (`"Central"`, `"Peripheral"`, or left out for none),
  `fluid` (target, default 150 mL/kg/d; `null` keeps the Calculator's own default plan), `feed` (an `EN_DB` key; breast milk if left out), `order`
  (on-screen field label → value), `tick` (checkbox label → true/false; on an order ticked "No TPN", Step 2's
  "เช็กนมแล้ว" is ticked for you unless the case names it, `CR-NO-TPN-MILK-CHECK`), `then` (fields typed after
  the ticks, the same labels as `order`), `hours` (lipid infused over),
  and for a second feed `feed2` (its `EN_DB` key) and `order2` (its fields, the same labels as feed 1's).
- **`expect`**: `alert` (a title, with `level` crit, warn or info), `no_alert`, `submit` (`blocked`,
  `asks_reason` or `no_reason`), `shows` / `hides` (text on the Calculator), `prints` (text on the
  order form after Submit).
- **`side`**: every limit has at least one case `inside` and one `outside` it, as close to the edge as the
  inputs allow.

Synthetic infants only: this repo is public.

## What each kind does

| kind | on the Calculator | Submit and Print |
|---|---|---|
| `stop` | red line in the save panel | refused; a draft may still be kept (weight out of range: no draft either). The backend refuses a submitted row that carries it (`calcInput.stops`) |
| `critical` | red alert | Submit asks for a clinical reason; it prints on the order. Print waits for a tick on it, unless the line is `noPrintAck` (nine of them since 2026-12-01, thirteen since 2026-12-18, twelve since 2026-12-25: a reason only) |
| `red` | red alert | no reason asked, no tick before Print, nothing printed for it (Pp, 2026-12-01) |
| `caution` | blue info line; no amber alert line since 2026-12-18 | unaffected |
| `cap` | a ceiling that changes the dose itself | unaffected |
| `target` | the band a tile is graded against: outside it the tile turns amber, with no alert line since 2026-12-18 | unaffected |
| `unit`, `round` | conventions every figure follows | — |

A critical alert is one `alerts.push({ level: "crit" … })`; Submit collects every one that is not
`noReason` and asks once (`calculator.jsx`, `const critical = …`). The Print button, the ward's Print list and the
sheet itself wait until every red alert that takes a reason is ticked on screen or confirmed in the print
list's pop-up (`printReady`, 2026-11-12); a `noReason` one asks for no tick since 2026-12-01 (Pp: "ไม่ต้องติ๊กก่อนพิมพ์"); a `noPrintAck` one takes its reason at Submit and asks for no tick either (Pp, 2026-12-01: GIR critically high, Protein, Lipid and Potassium critically out of range, Magnesium below 1 mg/kg/d, Ca:P with no P, No TPN feeds low, Zinc above 5 mg/day; and since 2026-12-18 Amino acid not ordered, MEN ticked above trophic volume, No TPN feeds well below the fluid plan and Heparin above the usual dose; Osmolarity, K⁺ concentration too high, Lipid rate, TPN calc. weight far from automatic and Glycophos in the other unit keep their tick); the count prints in the red box beside the doctor's signature, and
the ticks are asked again after every save. Each limit is graded on the figure the
order prints wherever the code says so; the rule says which.

---

## Stops

### CR-WT-RANGE · TPN calc. weight 200–8,000 g

Outside 200–8,000 g the order cannot be saved, draft included, and the backend refuses the row too
(`gas-backend.gs` `_checkRange`). Inclusive at both ends.
Source: Pp, 2026-10-08, after an outside review saved a 900 g infant dosed at 8,500 g; the range is the
backend's existing bound on a `Daily_Log` weight. Not a clinical threshold.

```rule
{"rule": "CR-WT-RANGE", "kind": "stop", "coded": {"TPN_WT_RANGE_G": [200, 8000]}, "where": [{"file": "data.js", "line": 1290, "has": "const TPN_WT_RANGE_G = [200, 8000];"}, {"file": "calculator.jsx", "line": 2775, "has": "const tpnWtOutOfRange = wtG > 0 && (wtG < tpnWtLo || wtG > tpnWtHi);"}, {"file": "gas-backend.gs", "line": 3089, "has": "_checkRange(ci.tpnWtG, 200, 8000, \"TPN calc. weight (g)\");"}]}
{"case": "8,000 g saves", "side": "inside", "infant": {"g": 8000}, "fluid": 100, "order": {"Volume(mL/feed)": 80, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "TPN calc. weight out of range", "submit": "no_reason"}}
{"case": "8,001 g is refused", "side": "outside", "infant": {"g": 8001}, "expect": {"alert": "TPN calc. weight out of range", "level": "crit", "submit": "blocked"}}
{"case": "200 g saves", "side": "inside", "infant": {"g": 200}, "expect": {"no_alert": "TPN calc. weight out of range"}}
{"case": "199 g is refused", "side": "outside", "infant": {"g": 199}, "expect": {"alert": "TPN calc. weight out of range", "submit": "blocked"}}
```

### CR-ROUTE-REQUIRED · a bag needs a route

A day with a bag (volume or any bag ingredient) cannot be submitted until Peripheral or Central is
pressed; a draft can. Until then the bag is graded as peripheral, the stricter route (`CR-OSM-PERIPH`,
`CR-K-BAG-MAX`). A feeds-only day needs no route; it needs "No TPN" ticked instead (`CR-NO-TPN-TICK`), and its milk looked at (`CR-NO-TPN-MILK-CHECK`).
Source: Pp, 2026-10-21. Not a clinical threshold.

```rule
{"rule": "CR-ROUTE-REQUIRED", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2760, "has": "const routeMissing = route == null && !noTpnOn && (bagOrdered || !!centerPoint);"}]}
{"case": "a bag with no route is refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"submit": "blocked", "shows": "ยังไม่ได้เลือก route ของ TPN"}}
{"case": "feeds only, ticked No TPN, need no route", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 20, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"submit": "no_reason"}}
```

### CR-BAG-NO-VOLUME · bag ingredients with no bag volume

TPN volume 0 with any amino acid, dextrose or additive left in: refused, because every total would count
the ingredients while the form asks pharmacy for a bag of "—" mL. Happens when TPN is stopped on an order
prefilled from yesterday (all but its Current weight, which starts empty since 2026-12-24).
Source: calculator review 2026-09-17 (UP-C3). Not a clinical threshold.

```rule
{"rule": "CR-BAG-NO-VOLUME", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2667, "has": "const zeroVolumeBag = bagIngredientsWithoutVolume.length > 0;"}]}
{"case": "amino acid with TPN volume 0 is refused", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"10% Amino acid": 3}, "expect": {"submit": "blocked", "shows": "ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง: Amino acid — ลบส่วนประกอบ หรือใส่ปริมาตร หรือถ้าวันนี้ไม่มี TPN ติ๊ก \"No TPN\" ที่ Step 3"}}
{"case": "an empty bag of 0 mL saves (No TPN, feeds 10 mL × 8)", "side": "inside", "infant": {"g": 1000}, "route": "Central", "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"submit": "no_reason"}}
```

### CR-K-BAG-MAX · K⁺ in the bag, hard maximum

K⁺ mEq/L of the prepared bag above the route's maximum cannot be ordered: peripheral 60, central 200.
No route yet counts as peripheral. The concentration is `bag K mEq ÷ prepared L`; the dead space cancels,
so it equals K mEq/kg/d × kg × 1,000 ÷ TPN mL. Graded with float noise stripped (`toPrecision(12)`), so a
bag that is 60 on paper is not refused as 60.00000000000001 (1 kg, 50 mL, KCl 3 is that case).
Source: KCMH TPN team meeting 2026-09-28 and Pp ("max 200 ทั้งสองสาย", then peripheral 60 on
2026-10-08). Fanaroff ch Therapeutic Agents p. 8 (KCl): "typical maximum concentrations are 40 mEq/L for
peripheral and 120 mEq/L for central"; ANMF 2020 gives peripheral ≤ 40, central ≤ 80; IWK Health NICU
peripheral 60, central 120. All are for KCl or maintenance fluid, none for a PN bag. **Central 200 is
above every source found**: Q1, which Pp answered on 2026-10-28: keep as is for now.

```rule
{"rule": "CR-K-BAG-MAX", "kind": "stop", "coded": {"K_BAG_MEQ_PER_L.peripheral.hardMax": 60, "K_BAG_MEQ_PER_L.central.hardMax": 200}, "where": [{"file": "data.js", "line": 1238, "has": "peripheral: { warn: 40, red: 60,  hardMax: 60 },"}, {"file": "data.js", "line": 1239, "has": "central:    { warn: 60, red: 120, hardMax: 200 },"}, {"file": "calculator.jsx", "line": 2328, "has": "const kMeqPerL  = preparedVol > 0 ? bag.k_mEq / (preparedVol / 1000) : 0;"}, {"file": "calculator.jsx", "line": 2579, "has": "const kGrade = (v) => isFinite(v) ? Number(v.toPrecision(12)) : v;"}, {"file": "calculator.jsx", "line": 2672, "has": "const kOverMax = kLim.hardMax != null && kMeqPerLGraded > kLim.hardMax;"}]}
{"case": "peripheral 60 mEq/L (1 kg, 50 mL, KCl 3) is the maximum, not over it", "side": "inside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3}, "expect": {"no_alert": ["K⁺ above the maximum", "K⁺ concentration too high", "K⁺ concentration high"]}}
{"case": "peripheral 61 mEq/L is refused", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3.05}, "expect": {"alert": "K⁺ above the maximum", "level": "crit", "submit": "blocked"}}
{"case": "central 200 mEq/L (1 kg, 20 mL, KCl 4) is critical, not refused", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 20, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 4}, "expect": {"no_alert": "K⁺ above the maximum", "alert": "K⁺ concentration too high", "level": "crit"}}
{"case": "central 201 mEq/L is refused", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 20, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 4.02}, "expect": {"alert": "K⁺ above the maximum", "submit": "blocked"}}
```

### CR-BOTTLE-MAX · the 1,250 mL bottle

A prepared volume (delivered + dead space, rounded up to the next 10 mL since 2026-11-16, `CR-U-FACTOR`)
above 1,250 mL cannot be ordered; 1,250 itself can. Graded on the prepared volume as printed (1 decimal),
so with no dead space 1,250.04 mL passes and 1,250.05 does not. With the ward's 30 mL of dead space a
delivered volume under 1,220 mL fits (1,210 + 30 = 1,240 → 1,250); 1,220 + 30 = 1,250 goes up to 1,260. On screen it is one stop with
`CR-BAG-OVERFULL`, "Bag cannot be made (ใส่ถุงไม่ได้)", which names whichever limit holds, each with its own
fix, or, when both hold, both steps (a lower dose, and the bag down to 1,250 mL); the two rules and their IDs are unchanged.
Source: KCMH TPN team, 2026-10-25 (the TPN room's largest bottle); Pp, 2026-10-27: "ห้ามสั่ง". One stop on
screen: Pp, 2026-11-01: "ใส่ถุงไม่ได้ คือรวม Bag over the 1,250 mL bottle, WFI negative"; she chose the title.

```rule
{"rule": "CR-BOTTLE-MAX", "kind": "stop", "coded": {"TPN_BOTTLE_MAX_ML": 1250}, "where": [{"file": "data.js", "line": 1215, "has": "const TPN_BOTTLE_MAX_ML = 1250;"}, {"file": "calculator.jsx", "line": 2678, "has": "const bagOverBottle = calc.totalTPN_mL > 0 && Number(D.displayNum(calc.preparedVol, 1)) > D.TPN_BOTTLE_MAX_ML;"}]}
{"case": "1,210 + 30 = 1,240 → 1,250 mL, the bottle itself, saves", "side": "inside", "infant": {"g": 7500}, "route": "Central", "fluid": 160, "order": {"Volume(mL/day)": 1210, "Dextrose final": 10, "10% Amino acid": 2.5}, "expect": {"no_alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "submit": "no_reason", "shows": "Prepared (เตรียมจริง)1250 mL/day"}}
{"case": "no dead space: 1,250.04 mL prints 1,250 and saves", "side": "inside", "infant": {"g": 7500}, "route": "Central", "fluid": 170, "order": {"Volume(mL/day)": 1250.04, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 2.5}, "expect": {"no_alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "submit": "no_reason"}}
{"case": "1,220 + 30 = 1,250 → 1,260 mL is refused", "side": "outside", "infant": {"g": 7500}, "route": "Central", "fluid": 160, "order": {"Volume(mL/day)": 1220, "Dextrose final": 10, "10% Amino acid": 2.5}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "level": "crit", "submit": "blocked", "shows": "ใส่ถุงไม่ได้: ถุง TPN ต้องเตรียม 1260 mL เกินขวดใหญ่สุด 1250 mL ของห้อง TPN — ลดปริมาตรหรือ dead space — บันทึก/พิมพ์ไม่ได้", "hides": "ส่วนประกอบรวม"}}
{"case": "no dead space: 1,250.05 mL prints 1,250.1 and is refused", "side": "outside", "infant": {"g": 7500}, "route": "Central", "fluid": 170, "order": {"Volume(mL/day)": 1250.05, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 2.5}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "level": "crit", "submit": "blocked", "shows": "ใส่ถุงไม่ได้: ถุง TPN ต้องเตรียม 1250.1 mL เกินขวดใหญ่สุด 1250 mL ของห้อง TPN"}}
{"case": "1,221 + 30 → 1,260 mL of D45 with amino acid 3.5: over the bottle and over-full, one stop naming both, and both steps", "side": "outside", "infant": {"g": 7500}, "route": "Central", "fluid": 160, "order": {"Volume(mL/day)": 1221, "Dextrose final": 45, "10% Amino acid": 3.5}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "level": "crit", "submit": "blocked", "shows": ["ใส่ถุงไม่ได้: ถุง TPN ต้องเตรียม 1260 mL เกินขวดใหญ่สุด 1250 mL และส่วนประกอบรวม", "เกินถุงไป", "mL — ลดขนาดยา และลด dead space หรือปริมาตรให้ไม่เกิน 1250 mL — บันทึก/พิมพ์ไม่ได้", "Lower a dose, and lower the dead space or the volume until the bag is 1250 mL or less. This order cannot be submitted."], "hides": ["เพิ่มปริมาตร TPN", "Raise the volume"]}}
```

### CR-STOCK-ZERO · an ordered stock that rounds to 0 mL

When a stock the order holds rounds to 0 mL as it prints (under 0.05 mL at one decimal, or under 0.5 mL
for a stock printed in whole mL: the amino acid, and D50W on a bag with dead space; `CR-R-STOCK-ML`), the order cannot be submitted; a draft can. Soluvit, Peditrace and the lipid syringe
cannot get there (1 mL/kg at 200 g is 0.2 mL).
Source: Pp, 2026-10-27 (PR #171): the back sheet must never ask for 0 mL of a drug the order holds.

```rule
{"rule": "CR-STOCK-ZERO", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2726, "has": "const stockAtZeroMl = stocksAtZeroMl.length > 0;"}]}
{"case": "700 g, no dead space: ZnSO₄ 0.0715 mg/kg is 0.05 mL, prints 0.1 and saves", "side": "inside", "infant": {"g": 700}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.0715}, "expect": {"no_alert": "Stock rounds to 0 mL", "submit": "no_reason", "prints": "ZnSO₄ (Zn 1 mg/mL)0.05 mg Zn0.1"}}
{"case": "ZnSO₄ 0.071 mg/kg is 0.0497 mL: refused", "side": "outside", "infant": {"g": 700}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.071}, "expect": {"alert": "Stock rounds to 0 mL", "level": "crit", "submit": "blocked", "shows": "ZnSO₄ ปัดแล้วเหลือ 0 mL"}}
```

### CR-BAG-OVERFULL · components larger than the bag

When the stock volumes add up to more than the prepared volume as printed (WFI below 0), the order
cannot be submitted or printed, on Center Point too, and no reason clears it; a draft can be
kept. A row saved before 2026-10-28 with a reason for it is held the same way. Center Point refuses to
save, confirm or print such a packet, a revision confirmed before then included (`tpnBagOverfull`). WFI is graded as printed
(`CR-R-BAG-SUM`), so a bag its components fill exactly (WFI 0) can be ordered. A shortfall is never
rounded: since the WFI went whole mL (2026-11-16), a bag 0.3 mL over is still refused. On screen it is one stop
with `CR-BOTTLE-MAX`, "Bag cannot be made (ใส่ถุงไม่ได้)" (Pp, 2026-11-01); its alert was titled "Bag cannot be
compounded" until then, the title a reason saved before 2026-10-28 names, and such a row is held all the
same.
Source: Pp, 2026-10-28, answering Q2: "ถ้า WFI ติดลบ ให้ ไม่สามารถสั่งได้". The WFI q.s. is the KCMH
worksheet's I53 (prepared − Σ components). Until 2026-10-28 it was a critical alert that a reason cleared,
so pharmacy could receive a form with a negative WFI.

```rule
{"rule": "CR-BAG-OVERFULL", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2738, "has": "const bagOverfull = bagOrdered && calc.wfiVol < 0;"}, {"file": "calculator.jsx", "line": 2745, "has": "const bagCannotBeMade = bagOverBottle || bagOverfull;"}, {"file": "center-point/tpn-document.mjs", "line": 152, "has": "export function tpnBagOverfull(value) { return Number(value.values.wfi) < 0; }"}]}
{"case": "2 kg, 130.45 mL: 130.5 mL of stock fills the bag (WFI 0) and saves", "side": "inside", "infant": {"g": 2000}, "route": "Central", "fluid": 120, "order": {"Volume(mL/day)": 130.45, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 20, "10% Amino acid": 3.5, "20% NaCl": 2, "KCl": 1, "Glycophos": 1.3, "Heparin": 0.6}, "expect": {"no_alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "submit": "no_reason"}}
{"case": "KCl 1.1 adds 0.1 mL: WFI −0.1 is refused", "side": "outside", "infant": {"g": 2000}, "route": "Central", "fluid": 120, "order": {"Volume(mL/day)": 130.45, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 20, "10% Amino acid": 3.5, "20% NaCl": 2, "KCl": 1.1, "Glycophos": 1.3, "Heparin": 0.6}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "level": "crit", "submit": "blocked", "shows": "ใส่ถุงไม่ได้: ส่วนประกอบรวม 130.6 mL เกินถุง 130.5 mL ไป 0.1 mL", "hides": "เกินขวดใหญ่สุด"}}
{"case": "10 mL of D25 with amino acid 3 and no dead space: refused", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 10, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 25, "10% Amino acid": 3}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "submit": "blocked"}}
{"case": "1 kg, 20 + 30 → 60 mL of D12.5 %, amino acid 1.5, heparin 0.5, no vitamins: 60.3 mL of stock, WFI −0.3 is refused, not rounded to 0", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 20, "Dextrose final": 12.5, "10% Amino acid": 1.5, "Heparin": 0.5}, "tick": {"Soluvit N": false, "Peditrace": false}, "expect": {"alert": "Bag cannot be made (ใส่ถุงไม่ได้)", "level": "crit", "submit": "blocked", "shows": "ใส่ถุงไม่ได้: ส่วนประกอบรวม 60.3 mL เกินถุง 60 mL ไป 0.3 mL", "hides": "เกินขวดใหญ่สุด"}}
```

### CR-EN-FEEDS-MAX · at most 8 feeds a day, one feed or two

The feeds given, one or two, above 8 a day cannot be submitted; a draft can. Two feeds share one
schedule: q3h is 8, q4h is 6, and Step 2 shows their total and its interval. A feed with no volume is not
given and not counted, so feed 1 empty beside feed 2 is a day of one feed. One feed alone above 8 (q2h is
12) is refused too since 2026-11-20 (Q18); until then it was not checked. The rule holds on Center Point
as well: its one feed is held to 8.
Source: Pp, 2026-10-28: "Feed 1+2 รวมกันมากสุดจะได้แค่ 8 มื้อ หรือถ้ากินทุก 4 ชม ก็จะได้ 6 มื้อ"; one
feed: Pp, 2026-11-20, Q18: "ยังไม่มีนโยบายกินทุก 2 ชม.", and of the options she chose "สั่งไม่ได้". Not a
clinical threshold.

```rule
{"rule": "CR-EN-FEEDS-MAX", "kind": "stop", "coded": {"EN_FEEDS_PER_DAY_MAX": 8}, "where": [{"file": "data.js", "line": 671, "has": "const EN_FEEDS_PER_DAY_MAX = 8;"}, {"file": "calculator.jsx", "line": 2685, "has": "const feedsPerDay = (feed1Given ? enFreq : 0) + (hasFeed2 ? enFreq2 : 0);"}, {"file": "calculator.jsx", "line": 2686, "has": "const feedsOverMax = feedsPerDay > D.EN_FEEDS_PER_DAY_MAX;"}]}
{"case": "4 + 4 = 8 feeds a day (q3h): saves", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 4}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 10, "Frequency": 4}, "tick": {"No TPN": true}, "expect": {"no_alert": "Feeds above 8 a day", "submit": "no_reason", "shows": "Feed 1 + 2 = 8 feeds/d · q3h"}}
{"case": "6 + 6 = 12 feeds a day (q2h): refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 10, "Frequency": 6}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 10, "Frequency": 6}, "expect": {"alert": "Feeds above 8 a day", "level": "crit", "no_alert": "Two feeds off a regular schedule", "submit": "blocked", "shows": "Feed 1 + Feed 2 รวม 12 มื้อ/วัน เกิน 8 มื้อ"}}
{"case": "3 + 3 = 6 feeds a day (q4h): saves", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 3}, "feed2": "BM_PFP_24", "order2": {"Volume(mL/feed)": 15, "Frequency": 3}, "expect": {"no_alert": "Feeds above 8 a day", "shows": "Feed 1 + 2 = 6 feeds/d · q4h"}}
{"case": "feed 1 with no volume is not given: 8 + 8 saves", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Frequency": 8}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Feeds above 8 a day", "submit": "no_reason"}}
{"case": "feed 2 alone at 12 a day (q2h), feed 1 empty: refused since 2026-11-20 (Q18)", "side": "outside", "infant": {"g": 1000}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 8, "Frequency": 12}, "tick": {"No TPN": true}, "expect": {"alert": "Feeds above 8 a day", "level": "crit", "submit": "blocked", "shows": "Feed 2 12 มื้อ/วัน เกิน 8 มื้อ"}}
{"case": "one feed at 12 a day (q2h): refused since 2026-11-20 (Q18)", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 8, "Frequency": 12}, "tick": {"No TPN": true}, "expect": {"alert": "Feeds above 8 a day", "level": "crit", "submit": "blocked", "shows": ["Feed 1 12 มื้อ/วัน เกิน 8 มื้อ (q3h; ยังไม่มีนโยบายกินทุก 2 ชม.)", "the ward has no q2h policy"], "hides": "Feed 1 + Feed 2 รวม"}}
{"case": "one feed at 9 a day: refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 11, "Frequency": 9}, "tick": {"No TPN": true}, "expect": {"alert": "Feeds above 8 a day", "submit": "blocked"}}
{"case": "one feed at 8 a day (q3h): saves", "side": "inside", "infant": {"g": 1000}, "fluid": 110, "order": {"Volume(mL/feed)": 12, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Feeds above 8 a day", "submit": "no_reason"}}
{"case": "feed 1 at 12 a day with no volume, feed 2 at 8: feed 1 is not given, saves", "side": "inside", "infant": {"g": 1000}, "fluid": 110, "order": {"Frequency": 12}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 12, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Feeds above 8 a day", "submit": "no_reason"}}
```

### CR-EN-FEED-UNKNOWN · a feed EN_DB does not hold

A feed given (mL/day above 0) whose key is not an `EN_DB` row, such as a row removed since the order was
saved or one written by a newer NeoFeed, has no composition: the order cannot be submitted or printed
until another milk is picked, and it is never costed as the other feed. Before two feeds such a key
stopped the Calculator with an error.
Source: Vera on this change, 2026-10-28. Not a clinical threshold.

```rule
{"rule": "CR-EN-FEED-UNKNOWN", "kind": "stop", "where": [{"file": "data.js", "line": 694, "has": "function enFeedsUnknown(feeds) {"}, {"file": "calculator.jsx", "line": 2711, "has": "const feedUnknown = feedsUnknown.length > 0;"}]}
{"case": "feed 2 given from a key EN_DB lacks: refused", "side": "outside", "fn": "enFeedsUnknown", "args": [[{"key": "BM_20", "mlPerDay": 80}, {"key": "NOT_A_FEED", "mlPerDay": 80}]], "want": ["NOT_A_FEED"]}
{"case": "…and it is not costed as the other feed", "side": "outside", "fn": "enMixPer100mL", "args": [[{"key": "BM_20", "mlPerDay": 80}, {"key": "NOT_A_FEED", "mlPerDay": 80}]], "want": null}
{"case": "the same key with no volume: nothing is fed from it", "side": "inside", "fn": "enFeedsUnknown", "args": [[{"key": "BM_20", "mlPerDay": 80}, {"key": "NOT_A_FEED", "mlPerDay": 0}]], "want": []}
```

### CR-EN-FEEDS-SCHEDULE · two feeds on one regular schedule

With two feeds given, Feed 1's and Feed 2's feeds a day together must fill a regular schedule: 24 h
divided by their total is whole hours. 3 + 4 = 7 has no interval to give them on and cannot be submitted
(a draft can); 6 + 2, 5 + 3 and 4 + 4 make 8 (q3h), 4 + 2 and 3 + 3 make 6 (q4h). With
`CR-EN-FEEDS-MAX` the totals left are 8, 6, 4, 3 and 2. Each feed's feeds a day must be a whole
number (4.8 + 3.2 is refused), and beside the other each feed's hint shows its share of the one schedule
("6 of 8 feeds · q3h"), not an interval of its own. One feed given alone has no schedule to share; it is
held only to `CR-EN-FEEDS-MAX`'s 8 a day.
Source: Pp, 2026-10-28: "ถ้าอันนึงกด 3 feed อันนึงกด 4 feed จะทำไม่ได้", then "ไม่ต้อง reject 6+2 ให้ทำได้"
(between the two the rule was that both feeds be given equally often, `CR-EN-FEEDS-EQUAL`). Asked
whether that means any regular schedule (totals 8, 6, 4, 3, 2, any whole split, 7 + 1 and 5 + 3
included) or only totals of 8 or 6, Pp chose any regular schedule (2026-10-28). Whole feeds and the
shared hint: Vera on that change. Not a clinical threshold.

```rule
{"rule": "CR-EN-FEEDS-SCHEDULE", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2697, "has": "const feedsNotWhole = twoFeeds && (!Number.isInteger(enFreq) || !Number.isInteger(enFreq2));"}]}
{"case": "3 + 4 = 7 a day: refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 3}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 4}, "expect": {"alert": "Two feeds off a regular schedule", "level": "crit", "submit": "blocked", "shows": "Feed 1 + Feed 2 รวม 7 มื้อ/วัน ไม่ลงตัวกับทุก ชม. เท่ากัน"}}
{"case": "6 + 2 = 8 a day (q3h): saves, each feed shown as its share of q3h", "side": "inside", "infant": {"g": 1000}, "fluid": 130, "order": {"Volume(mL/feed)": 15, "Frequency": 6}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 2}, "tick": {"No TPN": true}, "expect": {"no_alert": "Two feeds off a regular schedule", "submit": "no_reason", "shows": ["Feed 1 + 2 = 8 feeds/d · q3h", "6 of 8 feeds · q3h", "2 of 8 feeds · q3h"], "hides": "q12h"}}
{"case": "4.8 + 3.2 = 8 a day: refused, not whole feeds", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 4.8}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 3.2}, "expect": {"alert": "Two feeds off a regular schedule", "submit": "blocked", "shows": "จำนวนมื้อต้องเป็นจำนวนเต็ม", "hides": "is not whole hours"}}
{"case": "7.5 + 0.5 = 8 a day: refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 7.5}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 0.5}, "expect": {"alert": "Two feeds off a regular schedule", "submit": "blocked"}}
{"case": "4 + 2 = 6 a day (q4h): saves", "side": "inside", "infant": {"g": 1000}, "fluid": 110, "order": {"Volume(mL/feed)": 15, "Frequency": 4}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 2}, "tick": {"No TPN": true}, "expect": {"no_alert": "Two feeds off a regular schedule", "submit": "no_reason", "shows": "Feed 1 + 2 = 6 feeds/d · q4h"}}
{"case": "3 + 2 = 5 a day: refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 3}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 15, "Frequency": 2}, "expect": {"alert": "Two feeds off a regular schedule", "submit": "blocked"}}
{"case": "feed 1 with no volume beside feed 2 at 4: one feed, not checked", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Frequency": 3}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 20, "Frequency": 4}, "tick": {"No TPN": true}, "expect": {"no_alert": "Two feeds off a regular schedule", "submit": "no_reason"}}
```

### CR-GROWTH-WEEKLY · Monday's length and head circumference

On a Monday in Bangkok (`GROWTH_WEEKDAY` = 1; Sunday until 2026-11-29), the order dated that Monday cannot
be submitted or printed while the infant has no length, or no head circumference, measured in the last 6 days
(`GROWTH_FRESH_DAYS`: DOL today − 6 to today, both included; `D.weeklyGrowthMissing`, from either store,
`patient.lengths` / `patient.hcs` or a growth-page weights row carrying `l` / `hc`). Each of the two is
judged on its own latest value. A value measured on any day of the week before, Sunday's after the round
included, carries the infant to the next Monday; last Monday's, 7 days old, does not. The growth page's
weekly prompt (`weeklyGrowthDue`, 2026-11-16) reads the same day and window. A doctor who cannot
measure the infant gives a reason instead, in the box above Submit (or `window.prompt`); it is saved with the order
as `calcInput.growthSkip` `{reason, dol, at}`, is not printed, and unlocks Submit and Print for that DOL, or for the day it was given on (a DOB corrected later that day moves the
DOL; Vera, 2026-11-22). A reason given on another DOL and another day does not count. A draft can be kept, and carries the stop. An order of
another date (Sunday's, reprinted on Monday) is not held; nor is a discharged infant, a test patient, a
record with no bed, a child on another rule set (`isNewbornUnit`, `ruleSetFor`; Fenton is a preterm chart),
Center Point or the quick calc. A nurse's save is I/O only and is not held (her
account cannot change the order's reason, `IO_FREE_CALC_KEYS`); her Print is. Submit stays enabled on a
locked, unchanged order while the stop holds, since Submit is how the reason is given; the save is then a
revision with the same figures, the stored critical-value reason stands (nothing is asked again), and the
save panel says to phone the TPN room (Pp, after Vera: "ฉบับใหม่ + บอกให้โทร"). The ward print list and Print ทั้งหมด hold the order with the same line.
Source: Pp, 2026-11-22: "แก้ไขให้หมอยังต้องไปกรอก HC and length weekly ด้วย ยังไงก็ได้ ถ้าไม่กรอก
submit และพิมพ์ ไม่ได้"; asked the same day, the growth-page prompt's day only (then Sunday, 2026-11-16), a
reason-based skip so an order is never stuck past the 14:00 cut-off, the app and this stop ID with no
backend check of its own, the reason kept with the order and not printed, and only the order dated that
day. The 6 days: Pp, the same day, "ให้วัดทุกวันอาทิตย์ ที่ HC and length ล่าสุดมากกว่า 6 วัน คืออาทิตย์ต่อไป".
Monday: Pp, 2026-11-29, "ให้ปรับเป็นบังคับลงวันจันทร์แทน", after a ward photo showed the Sunday order held at
the 09:50 round, before the ward measures length and HC that afternoon.
Not a clinical threshold.

```rule
{"rule": "CR-GROWTH-WEEKLY", "kind": "stop", "coded": {"GROWTH_FRESH_DAYS": 6, "GROWTH_WEEKDAY": 1}, "where": [{"file": "data.js", "line": 4321, "has": "const GROWTH_WEEKDAY = 1;"}, {"file": "data.js", "line": 4353, "has": "const GROWTH_FRESH_DAYS = 6;"}, {"file": "data.js", "line": 4368, "has": "const have = growthSince(p, dol - GROWTH_FRESH_DAYS, dol);"}, {"file": "data.js", "line": 4384, "has": "function growthDayHolds(p, orderDate, skip, now) {"}, {"file": "calculator.jsx", "line": 2792, "has": "const growthStop = growthHeldForPrint && !growthSkipShown && !(nurseAccount && !ordersReadOnly);"}, {"file": "calculator.jsx", "line": 3140, "has": "const printReady = printable && unackedRed.length === 0 && !testOrder && !releaseHoldsPrint && !openOrderGone && !growthHeldForPrint;"}]}
{"case": "Monday, the order dated today, nothing recorded: held", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", null, 1794798000000], "want": true}
{"case": "both on today's DOL 12: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 12, "v": 40}], "hcs": [{"dol": 12, "v": 28}]}, "2026-11-16", null, 1794798000000], "want": false}
{"case": "both on DOL 6, 6 days ago: not held, next Monday asks", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 6, "v": 40}], "hcs": [{"dol": 6, "v": 28}]}, "2026-11-16", null, 1794798000000], "want": false}
{"case": "both on DOL 5, last Monday (7 days ago): held", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 5, "v": 40}], "hcs": [{"dol": 5, "v": 28}]}, "2026-11-16", null, 1794798000000], "want": true}
{"case": "both measured yesterday, Sunday after the round (DOL 11): not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 11, "v": 40}], "hcs": [{"dol": 11, "v": 28}]}, "2026-11-16", null, 1794798000000], "want": false}
{"case": "Sunday, the order dated that Sunday, nothing recorded: not held (Monday asks)", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-15", null, 1794711600000], "want": false}
{"case": "a growth-page row carrying l and hc on DOL 9: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 9, "w": 1150, "l": 40, "hc": 28}, {"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", null, 1794798000000], "want": false}
{"case": "length on DOL 10, HC last on DOL 5: held for the HC", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 10, "v": 40}], "hcs": [{"dol": 5, "v": 28}]}, "2026-11-16", null, 1794798000000], "want": true}
{"case": "only the length in: held", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 12, "v": 40}], "hcs": []}, "2026-11-16", null, 1794798000000], "want": true}
{"case": "what is missing: the HC alone", "side": "outside", "fn": "weeklyGrowthMissing", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [{"dol": 10, "v": 40}], "hcs": [{"dol": 5, "v": 28}]}, 1794798000000], "want": {"dol": 12, "missing": ["HC"]}}
{"case": "a reason for DOL 12 saved with the order: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", {"reason": "on HFOV", "dol": 12}, 1794798000000], "want": false}
{"case": "a reason given for another DOL: held", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", {"reason": "on HFOV", "dol": 5}, 1794798000000], "want": true}
{"case": "a blank reason: held", "side": "outside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", {"reason": "  ", "dol": 12}, 1794798000000], "want": true}
{"case": "Tuesday: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-17", null, 1794884400000], "want": false}
{"case": "Sunday's order reprinted on Monday: not held (only the Monday's order is)", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-15", null, 1794798000000], "want": false}
{"case": "a discharged infant: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "NF-1", "status": "Discharged", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", null, 1794798000000], "want": false}
{"case": "a test patient: not held", "side": "inside", "fn": "growthDayHolds", "args": [{"sessionId": "TEST-NF-1", "status": "Active", "currentBed": "NICU 1", "weights": [{"dol": 12, "w": 1200}], "lengths": [], "hcs": []}, "2026-11-16", null, 1794798000000], "want": false}
```

## Critical: Submit asks for a reason

### CR-GIR-MAX · GIR ceiling

Critical above 12 mg/kg/min, amber outside 2.5–12, graded only when the bag has volume. A GIR just past
12 prints with enough decimals to read differently from the limit (12.01, not 12). The ward Alerts page
grades a saved GIR with the same `girStatus`. The dextrose ceiling (`CR-DEX-MAX`) is the same limit in
g/kg/d and raises this same line, which names both figures (one red line, Pp, 2026-11-14).
Source: ESPGHAN 2018, Mesotten R 5.4: at most 12 mg/kg/min (17.3 g/kg/d); preterm day 1 4–8, then
target 8–10, minimum 4; term day 1 2.5–5, minimum 2.5. Avery ch 60 p. 4: "a reasonable maximum glucose
infusion rate of 12 mg/kg/min"; Fanaroff ch 90 p. 22: 4–8 on day 1, 8–10 over 2–3 days. The TPN team chose
this source on 2026-10-25; until 2026-10-27 GIR turned red above 13. The amber floor is 2.5 for every
infant, preterm included (Pp, 2026-11-18, Q9: "ใช้ 2.5 ทั้งหมด"). Until then it was 4, R 5.4's preterm
minimum, so a preterm infant at 2.5–4 no longer shows amber. Outside 2.5–12 the GIR is graded amber
(`girStatus`, which the ward pages read too) but raises no alert line since 2026-12-18; the line "GIR off
target" is gone ([Amber alerts](#amber-alerts-2026-12-18)).
The target in the line under the meter, the meter's green zone and the trend graph's band follow birth status and
day (`TARGETS.girTarget`; Pp, 2026-12-25, Q36 and Q40): preterm 3.5–5.5 on DOL 1, 8–10 from DOL 2; term (`_bornTerm`, as Ca and P)
3–5, then 5–10. DOL 1 is the early acute column of Moltu 2021 Table 2 (p. 283; `EARLY_ACUTE`); from DOL 2 Thai CPG 2565
Table 4.1 (p. 22, PDF p. 42), the figures of R 5.4, whose own day 1 is 4–8 and 2.5–5. The sources reach the
target by steps over 2–3 days, so DOL 2 below it is not an error: the Calculator's colours do not read it, and the trend graph's
latest figure outside it is amber, red only past `GIR_HARD_HI`. Until then it was
8–10 for every infant on every day.

```rule
{"rule": "CR-GIR-MAX", "kind": "critical", "coded": {"GIR_HARD_HI": 12}, "where": [{"file": "data.js", "line": 1613, "has": "const GIR_HARD_HI = 12;"}, {"file": "data.js", "line": 1064, "has": "gir: () => [2.5, 12],"}, {"file": "data.js", "line": 1071, "has": "if (!dol || dol <= 1) return _earlyAcute(wtG, bwG, ga).gir;"}, {"file": "calculator.jsx", "line": 2820, "has": "if (calc.totalTPN_mL > 0 && (sGir === \"crit\" || dexOverMax)) alerts.push"}]}
{"case": "target, GA 30, DOL 1: 3.5–5.5", "side": "inside", "fn": "TARGETS.girTarget", "args": [1, 1200, 1200, 30], "want": [3.5, 5.5]}
{"case": "target, GA 30, DOL 2: 8–10", "side": "outside", "fn": "TARGETS.girTarget", "args": [2, 1200, 1200, 30], "want": [8, 10]}
{"case": "target, GA 38, DOL 1: 3–5", "side": "inside", "fn": "TARGETS.girTarget", "args": [1, 3000, 3000, 38], "want": [3, 5]}
{"case": "target, GA 38, DOL 2: 5–10", "side": "outside", "fn": "TARGETS.girTarget", "args": [2, 3000, 3000, 38], "want": [5, 10]}
{"case": "target, GA 30 grown to 3 kg, DOL 60: preterm by birth, 8–10", "fn": "TARGETS.girTarget", "args": [60, 3000, 1200, 30], "want": [8, 10]}
{"case": "target, no day known: day 1's", "fn": "TARGETS.girTarget", "args": [null, 1200, 1200, 30], "want": [3.5, 5.5]}
{"case": "GA 38, 3 kg, DOL 2: the Calculator's line reads 5–10", "infant": {"g": 3000, "dol": 2, "ga": 38}, "route": "Central", "order": {"Volume(mL/day)": 200, "Dextrose final": 10, "10% Amino acid": 2}, "expect": {"shows": "target 5–10 · max 12"}}
{"case": "GIR 11.94 (1.2 kg, 172 mL of D12) is not critical", "side": "inside", "infant": {"g": 1200}, "route": "Central", "order": {"Volume(mL/day)": 172, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"no_alert": "GIR critically high", "submit": "no_reason"}}
{"case": "GIR 12.01 (173 mL) is critical and reads 12.01", "side": "outside", "infant": {"g": 1200}, "route": "Central", "order": {"Volume(mL/day)": 173, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"alert": "GIR critically high", "level": "crit", "submit": "asks_reason", "shows": "12.01 mg/kg/min — above 12"}}
{"case": "2.5 is the bottom of the band", "side": "inside", "fn": "girStatus", "args": [2.5], "want": "ok"}
{"case": "2.49 is amber", "side": "outside", "fn": "girStatus", "args": [2.49], "want": "warn"}
{"case": "3.99, amber until 2026-11-18, is in the band", "side": "inside", "fn": "girStatus", "args": [3.99], "want": "ok"}
{"case": "GIR 3.47 (1 kg, 100 mL of D5): no GIR line", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 5, "10% Amino acid": 3}, "expect": {"no_alert": "GIR off target"}}
{"case": "GIR 2.43 (1 kg, 100 mL of D3.5): graded amber, no line since 2026-12-18", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 3.5, "10% Amino acid": 3}, "expect": {"no_alert": ["GIR off target", "GIR critically high"]}}
{"case": "12 is still in the band", "side": "inside", "fn": "girStatus", "args": [12], "want": "ok"}
{"case": "12.01 is critical", "side": "outside", "fn": "girStatus", "args": [12.01], "want": "crit"}
{"case": "GIR exactly 12 on paper (1.2 kg, 172.8 mL of D12, the rate box's 7.2 mL/hr) is not critical (review, 2026-11-19)", "side": "inside", "infant": {"g": 1200}, "route": "Central", "order": {"Volume(mL/day)": 172.8, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"no_alert": "GIR critically high", "submit": "no_reason"}}
{"case": "GIR exactly 12 on paper (600 g, 86.4 mL of D12) is not critical", "side": "inside", "infant": {"g": 600}, "route": "Central", "order": {"Volume(mL/day)": 86.4, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"no_alert": "GIR critically high", "submit": "no_reason"}}
{"case": "float noise over 12 is still 12", "side": "inside", "fn": "girStatus", "args": [12.000000000000002], "want": "ok"}
```

### CR-DEX-MAX · dextrose ceiling

Critical above 17.3 g/kg/d of dextrose delivered, on the `CR-GIR-MAX` line: "GIR critically high", whose
text names the dextrose g/kg/d and this max. 17.3 g/kg/d is GIR 12.01, so every order over it is already
GIR-critical; until 2026-11-14 it raised a second red line, "Dextrose over KCMH max", on the same orders,
and Pp merged the two (one figure in two units). The ceiling still raises the GIR line by itself should
the two constants part. A reason saved under the old title still prints: print checks only for current
titles missing from it.
Source: Mesotten R 5.4 (12 mg/kg/min = 17.3 g/kg/d); Thai CPG Table 4.1 (PDF p. 50) repeats it. TPN team,
2026-10-25. Until 2026-10-27 it was the KCMH sheet's 18 (cell F9).

```rule
{"rule": "CR-DEX-MAX", "kind": "critical", "coded": {"MAX_DEXTROSE_G_KG": 17.3}, "where": [{"file": "data.js", "line": 1211, "has": "const MAX_DEXTROSE_G_KG = 17.3;"}, {"file": "calculator.jsx", "line": 2819, "has": "const dexOverMax = calc.dexGPerKg > D.MAX_DEXTROSE_G_KG;"}]}
{"case": "17.3 g/kg/d (1 kg, 100 mL of D17.3) is not over", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 17.3, "10% Amino acid": 3}, "expect": {"no_alert": "Dextrose over KCMH max", "alert": "GIR critically high", "shows": "max 17.3 g/kg/d"}}
{"case": "17.29 g/kg/d (GIR 12.01) reads apart from the 17.3 max", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 17.29, "10% Amino acid": 3}, "expect": {"alert": "GIR critically high", "level": "crit", "shows": "dextrose 17.29 g/kg/d, max 17.3 g/kg/d"}}
{"case": "17.4 g/kg/d is critical, on the GIR line alone", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 17.4, "10% Amino acid": 3}, "expect": {"alert": "GIR critically high", "level": "crit", "no_alert": "Dextrose over KCMH max", "submit": "asks_reason", "shows": "dextrose 17.4 g/kg/d, max 17.3 g/kg/d"}}
```

### CR-OSM-PERIPH · peripheral-line osmolarity

On a peripheral line, or with no route yet, critical at 900 mOsm/L and above, graded on the whole
number that prints: an estimate of 899.6 prints 900 and is critical, 899.4 prints 899 and is not.
Central: no upper limit. The estimate is `CR-U-OSM`.
Source: ESPGHAN 2018, Hartman R 14.22: peripheral PN osmolarity "should be kept less than 900"; the KCMH
TPN form, "Peripheral (<900 mOsm/L)"; Pp, 2026-10-27: 900 itself is over. Thai CPG PDF p. 77 says "not
exceeding" 900, which would allow 900. No guideline sets a central limit (Kolaček, venous access). Avery
and Fanaroff give no mOsm figure, only dextrose above 12.5 % on a central line (Avery ch 60 p. 8, Fanaroff
ch 42 p. 10). The 850 caution and the central 1,800 warning had no source and are gone. Dextrose above
12.5 % on a peripheral line, or with no route yet, adds a "Central only!" flag under the dextrose field
(`DEX_PERIPHERAL_MAX_PCT`, 2026-11-10); it is not an alert and changes nothing at Submit. The printed form's
route line prints `OSM_PERIPHERAL_MAX`, not the paper form's fixed "<900" (Pp, 2026-11-10, PR #240). On the Total Volume line, in small type, the front sheet prints the bag's own estimate, "Bag osm N mOsm/L", rounded as the
Osmolarity tile shows and this rule grades it, so the sheet, the tile, the alert and the grade read one number. No bag volume, or a
bag whose estimate is 0 (no dextrose, amino acid or electrolyte), prints no figure (Pp, 2026-11-15).

```rule
{"rule": "CR-OSM-PERIPH", "kind": "critical", "coded": {"OSM_PERIPHERAL_MAX": 900, "DEX_PERIPHERAL_MAX_PCT": 12.5}, "where": [{"file": "calculator.jsx", "line": 4558, "has": "route!==\"central\" && dexPct > D.DEX_PERIPHERAL_MAX_PCT && ("}, {"file": "data.js", "line": 1652, "has": "const OSM_PERIPHERAL_MAX = 900;"}, {"file": "calculator.jsx", "line": 2596, "has": "? (Number(D.displayNum(v, 0)) >= D.OSM_PERIPHERAL_MAX ? \"crit\" : \"ok\")"}, {"file": "calculator.jsx", "line": 2946, "has": "if (bagOrdered && sOsm === \"crit\") alerts.push"}]}
{"case": "peripheral, prints 899: no alert", "side": "inside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.49}, "expect": {"no_alert": "Osmolarity > peripheral limit", "shows": "Osm 899 mOsm/L"}}
{"case": "peripheral, 899.6 prints 900: critical", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.496}, "expect": {"alert": "Osmolarity > peripheral limit", "level": "crit", "submit": "asks_reason"}}
{"case": "peripheral, 899.5 on paper (899.4999999999999 in JS, 80 mL of D9.04 with AA 3.58): critical, and its line and chip read 900", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 80, "Dextrose final": 9.04, "10% Amino acid": 3.58}, "expect": {"alert": "Osmolarity > peripheral limit", "level": "crit", "shows": ["900 mOsm/L — a peripheral line takes under 900 mOsm/L", "Osm 900 mOsm/L"], "hides": "899 mOsm/L"}}
{"case": "peripheral D12.5: no Central only! flag", "side": "inside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 12.5, "10% Amino acid": 2}, "expect": {"hides": "Central only!"}}
{"case": "peripheral D12.6: Central only!", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 12.6, "10% Amino acid": 2}, "expect": {"shows": "Central only!"}}
{"case": "central D12.6: no flag", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12.6, "10% Amino acid": 2}, "expect": {"hides": "Central only!"}}
{"case": "the same bag on a central line: no limit", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.496}, "expect": {"no_alert": "Osmolarity > peripheral limit"}}
{"case": "no route yet is graded as peripheral", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.496}, "expect": {"alert": "Osmolarity > peripheral limit", "level": "crit"}}
{"case": "the front sheet prints the bag's 899", "side": "inside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.49}, "expect": {"prints": "Bag osm 899 mOsm/L"}}
{"case": "899.6 prints 900 on the sheet, as the alert grades it", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 100, "Dextrose final": 15, "10% Amino acid": 1.496}, "expect": {"submit": "asks_reason", "prints": "Bag osm 900 mOsm/L"}}
{"case": "a central bag prints its osmolarity too", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Bag osm 800 mOsm/L"}}
```

### CR-K-BAG-RED · K⁺ in the bag, amber and red

Below the maximum (`CR-K-BAG-MAX`): critical above 120 central. Above 40 mEq/L peripheral and 60 central the
K⁺ in bag tile turns amber (its range is `0–warn`); the line "K⁺ concentration high" that went with it was
removed on 2026-12-18 ([Amber alerts](#amber-alerts-2026-12-18)). On a peripheral line red equals the maximum,
so there is no confirm-with-a-reason tier there.
Same concentration and float-noise grading as the maximum.
Source: TPN team 2026-09-28 and Pp ("K ทาง central เริ่มสีเหลืองที่ 60", "ลดเป็น 120 ให้ขึ้นแดง"). Central
red 120 matches Fanaroff ch Therapeutic Agents p. 8 and IWK; peripheral amber 40 matches Fanaroff's and
ANMF's peripheral maximum, so a peripheral bag of 40–60 is orderable where those call 40 the most (Q1).
Central amber 60 has no source. ESPGHAN 2018 sets no K⁺ concentration limit (Hartman R 14.13 asks only for
the supplier's stability data).

```rule
{"rule": "CR-K-BAG-RED", "kind": "critical", "coded": {"K_BAG_MEQ_PER_L.peripheral.warn": 40, "K_BAG_MEQ_PER_L.peripheral.red": 60, "K_BAG_MEQ_PER_L.central.warn": 60, "K_BAG_MEQ_PER_L.central.red": 120}, "where": [{"file": "calculator.jsx", "line": 2974, "has": "else if (kMeqPerLGraded > kLim.red) alerts.push"}, {"file": "calculator.jsx", "line": 4887, "has": "<Tile label=\"K⁺ in bag\" value={calc.kMeqPerL} unit=\" mEq/L\" target={[0, kLim.warn]}"}]}
{"case": "peripheral 40 mEq/L: no caution", "side": "inside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 2}, "expect": {"no_alert": "K⁺ concentration high"}}
{"case": "peripheral 41 mEq/L: the tile is amber, no line since 2026-12-18", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 2.05}, "expect": {"no_alert": ["K⁺ concentration high", "K⁺ concentration too high"], "shows": "K⁺ in bagHigh41 mEq/L"}}
{"case": "central 60 mEq/L: no caution", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3}, "expect": {"no_alert": "K⁺ concentration high"}}
{"case": "central 61 mEq/L: the tile is amber, no line", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3.05}, "expect": {"no_alert": ["K⁺ concentration high", "K⁺ concentration too high"], "shows": "K⁺ in bagHigh61 mEq/L"}}
{"case": "central 120 mEq/L (25 mL, KCl 3): amber, not red", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 25, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3}, "expect": {"no_alert": ["K⁺ concentration too high", "K⁺ concentration high"]}}
{"case": "central 121 mEq/L: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 25, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3.025}, "expect": {"alert": "K⁺ concentration too high", "level": "crit", "submit": "asks_reason"}}
{"case": "central 120.4 mEq/L (KCl 3.01): critical, and the front prints 120.4, not 120 beside confirm > 120 (Vera, 2026-11-19)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 25, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 3.01}, "expect": {"alert": "K⁺ concentration too high", "level": "crit", "submit": "asks_reason", "prints": "K⁺ in bag 120.4 mEq/L (KCl + K₂HPO₄)"}}
```

### CR-PROTEIN-MAX · protein ceiling

Critical above 4.5 g/kg/d of protein, TPN amino acid and counted feed together, so feeds alone can
cross it. The tile's amber band is `CR-TGT-PROTEIN`.
Source: TPN team, 2026-10-25 (it was 4.8, unsourced, from the first commit); ESPGHAN 2022, Embleton R1
(p. 252): up to 4.5 g/kg/d where growth is slow; Fanaroff ch 42 p. 2: VLBW total 3.5–4.5, "with a maximum
of 3.5 g/kg parenterally". Pp chose the TPN + feed total on 2026-10-27, after Vera. ESPGHAN 2018 R 3.3
keeps PN amino acid above 3.5 to trials. Pp, 2026-11-18, Q10: "PN amino acid เกิน 3.5 ขึ้น amber ไม่ใช่
critical (เส้น critical 4.5 รวมนมคงเดิม)": parenteral amino acid above 3.5 is amber, and 4.5 on TPN + feed
stays the only critical line. No code changed: on the parenteral band the tile's amber starts above 3.5
(since 2026-12-18 the tile alone: the "Protein off target" line is gone)
(`CR-TGT-PROTEIN`; on DOL 1 above 2.0, term above 1.0), and the enteral band tops out at 4.0, so amino acid above 3.5 plus
any counted feed at the switch (`CR-U-SWITCH`) is above 4.0 and amber. Donor milk at 120 mL/kg/d adds only
0.96 g/kg/d, so AA 3.5 with it is 4.46, amber and not critical (Vera, 2026-11-24).

```rule
{"rule": "CR-PROTEIN-MAX", "kind": "critical", "coded": {"PROTEIN_HARD_HI": 4.5}, "where": [{"file": "data.js", "line": 1634, "has": "const PROTEIN_HARD_HI = 4.5;"}, {"file": "calculator.jsx", "line": 2519, "has": "const PRO_HARD = { hardHi: D.PROTEIN_HARD_HI };"}]}
{"case": "AA 4.5 at 960 g is 4.5 on paper: not critical (review, 2026-11-19)", "side": "inside", "infant": {"g": 960}, "route": "Central", "order": {"Volume(mL/day)": 130, "Dextrose final": 12, "10% Amino acid": 4.5, "20% lipid": 3}, "expect": {"no_alert": "Protein critically out of range"}}
{"case": "amino acid 4.5 g/kg/d: amber, not critical", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 4.5, "20% lipid": 3}, "expect": {"no_alert": ["Protein critically out of range", "Protein off target"], "shows": "ProteinHigh4.5 g/kg/d"}}
{"case": "amino acid 3.5 g/kg/d: no protein line", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3.5, "20% lipid": 3}, "expect": {"no_alert": ["Protein off target", "Protein critically out of range"]}}
{"case": "amino acid 3.6 g/kg/d: amber, no reason asked (Q10)", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3.6, "20% lipid": 3}, "expect": {"no_alert": ["Protein critically out of range", "Protein off target"], "shows": "ProteinHigh3.6 g/kg/d", "submit": "no_reason"}}
{"case": "amino acid 4.51 g/kg/d: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 4.51, "20% lipid": 3}, "expect": {"alert": "Protein critically out of range", "level": "crit", "submit": "asks_reason"}}
{"case": "AA 3.5 with donor milk 15 mL × 8 (120 mL/kg/d, 0.96 g): 4.46, amber, not critical (Vera, 2026-11-24)", "side": "inside", "infant": {"g": 1000}, "route": "Central", "feed": "DONOR_BM", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3.5, "Volume(mL/feed)": 15, "Frequency": 8}, "expect": {"no_alert": ["Protein critically out of range", "Protein off target"], "shows": "ProteinHigh4.5 g/kg/d"}}
{"case": "AA 3.6 with the same donor milk: 4.56, critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "feed": "DONOR_BM", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3.6, "Volume(mL/feed)": 15, "Frequency": 8}, "expect": {"alert": "Protein critically out of range", "level": "crit", "submit": "asks_reason"}}
{"case": "feeds alone: Hi-Q LBW 24 at 176 mL/kg/d (about 4.6)", "side": "outside", "infant": {"g": 1000}, "fluid": 180, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 22, "Frequency": 8}, "expect": {"alert": "Protein critically out of range", "level": "crit"}}
```

### CR-LIPID-IV-MAX · IV lipid ceiling

Critical above 4.0 g/kg/d of IV lipid (the syringe only; feed fat is not counted). The tile shows the
total against `CR-TGT-LIPID`.
Source: TPN team, 2026-10-25 (it was 4.5, unsourced); ESPGHAN 2018, Lapillonne R 4.3: at most 4 g/kg/d
in preterm and term infants; Thai CPG Table 3.2 (PDF p. 42–43) the same; Fanaroff ch 42 p. 10: not above
3–4 g/kg/d. The IV-only basis is Pp's, 2026-09-17 (UP-C4): on full feeds the total sat inside the enteral
band and fired on every infant.
When the rate is critical too (`CR-LIPID-RATE`), one line says both, "Lipid dose and rate above the limit",
in place of this line and the rate line (Pp, 2026-12-18, to cut alert fatigue: "รวม Lipid"). Its own title is
Pp's choice ("ตั้งชื่อใหม่รวมสองค่า"), so the red box on the order names both limits; an order saved before
with both values is held at Print until it is saved again.

```rule
{"rule": "CR-LIPID-IV-MAX", "kind": "critical", "coded": {"LIPID_IV_HARD_HI": 4}, "where": [{"file": "data.js", "line": 1647, "has": "const LIPID_IV_HARD_HI = 4.0;"}, {"file": "calculator.jsx", "line": 2633, "has": "const hardLip = D.rangeStatus(ivLipidKg, tLip, { hardHi: D.LIPID_IV_HARD_HI }) === \"crit\";"}]}
{"case": "4.0 g/kg/d: not critical", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 4}, "expect": {"no_alert": "Lipid critically out of range"}}
{"case": "4.1 g/kg/d: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 4.1}, "expect": {"alert": "Lipid critically out of range", "level": "crit", "submit": "asks_reason"}}
{"case": "4.1 g/kg/d over 20 h: the rate line carries the dose too, one line (Pp, 2026-12-18)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "hours": 20, "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 4.1}, "expect": {"alert": "Lipid dose and rate above the limit", "level": "crit", "no_alert": ["Lipid critically out of range", "Lipid rate above the ceiling"], "submit": "asks_reason", "shows": "Also Lipid IV 4.1 g/kg/d > 4 g/kg/d hard limit", "prints": "Lipid dose and rate above the limit"}}
{"case": "4.5 g/kg/d over the default 24 h: rate critical too, one line (Vera, 2026-12-18)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 4.5}, "expect": {"alert": "Lipid dose and rate above the limit", "level": "crit", "no_alert": ["Lipid critically out of range", "Lipid rate above the ceiling"], "shows": "Also Lipid IV 4.5 g/kg/d > 4 g/kg/d hard limit"}}
```

### CR-LIPID-RATE · lipid infusion rate

g/kg/h = IV lipid g/kg/d ÷ the hours the lipid pump actually runs, rounded to 2 decimals as the pump card
shows it, then graded against the ceiling of 0.17. The hours are the lipid bag (20 % lipid +
Vitalipid) ÷ its rate at 0.1 mL/hr (`CR-R-PUMP-RATE`), not the 16, 20 or 24 typed: rounding the rate up
shortens the run, so a dose can grade higher than over the hours typed (1 kg over 24 h: 3.05 g/kg/d is
0.9 mL/hr for 21.4 h, 0.14; over the 24 h typed it was 0.13). Under 24 h typed the nearest 0.1 can round
the rate down and lengthen the run, so a dose can grade lower too (1 kg over 16 h: 2.85 g/kg/d is 1.1 mL/hr
for 16.6 h, 0.17, amber; over the 16 h typed it was 0.18, critical; Vera on this change).
Critical needs the dose above 0.17 over the hours ordered as well (dose ÷ the hours typed, 2 decimals). Where
only the pump's hours are above it, because the rate rounded up, the line stays amber and says so (940 g, 4 g/kg/d
over 24 h: 21.8 mL at 1 mL/hr runs 21.8 h, 0.18; 0.17 as ordered). Pp, 2026-11-09, after the release comparison:
4 g/kg/d over 24 h had become critical at 52 of 351 weights from 500 to 4,000 g, 30 of the 50 under 1 kg.
Above 0.20 at the pump it is critical whatever the hours ordered (Vera: 200 g on 4 g/kg/d over 24 h runs 0.3
mL/hr for 16.7 h, 0.24; Pp, 2026-11-10, 0.20). The lipid syringe stops at the volume ordered (Pp, 2026-11-10).
Amber is a figure above 0.17 that is not critical: above it at the pump only (the rate rounded up), or over
the hours ordered only (the rate rounded down and the run grew longer). Amber shows only as the lipid card's
g/kg/h in amber since 2026-12-18; its line, "Lipid rate near the ceiling", is gone. Until 2026-11-18 the line also
turned amber above 0.13; Pp dropped that for infants (Q11: "ปรับตามนั้น"), since 0.13 is the Thai CPG's
ceiling for children over 1 year and fired from about 3.05 g/kg/d over 24 h, a dose Lapillonne R 4.3 allows.
Source: TPN team 2026-09-28, Pp: "lipid เพดาน 0.13-0.17 g/kg/h". Koletzko 2005 (p. S20): infants at most
3–4 g/kg/d "(0.13–0.17 g/kg per hour)". ESPGHAN 2018 gives no hourly limit and advises lipid over 24 h in
newborns (Lapillonne R 4.10). Thai CPG Table 3.2: 0.17 for preterm, term and infants, 0.13 only over
1 year, which is why the 0.13 amber went (Q11).
The actual hours: Pp, 2026-11-06, asked with the rate rounding ("Actual hours"); until then the hours typed.

```rule
{"rule": "CR-LIPID-RATE", "kind": "critical", "coded": {"LIPID_GKGH": {"max": 0.17, "pumpMax": 0.2}}, "where": [{"file": "data.js", "line": 1248, "has": "const LIPID_GKGH = { max: 0.17, pumpMax: 0.2 };"}, {"file": "data.js", "line": 1677, "has": "function lipidGkghAt(lipidPerKg, bagMl, hours) {"}, {"file": "data.js", "line": 1691, "has": "function lipidRateGrade(lipidPerKg, bagMl, hours) {"}, {"file": "calculator.jsx", "line": 2606, "has": "const lipidGrade = D.lipidRateGrade(lipidPerKg, calc.lipidBagVol, lipidDripHours);"}]}
{"case": "3.0 g over 24 h: 19 mL at 0.8 mL/hr runs 23.75 h = 0.13: no caution", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3}, "expect": {"no_alert": "Lipid rate near the ceiling"}}
{"case": "3.05 g over 24 h: 19.25 mL at 0.9 mL/hr runs 21.4 h = 0.14: no caution since 2026-11-18 (Q11)", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3.05}, "expect": {"no_alert": ["Lipid rate near the ceiling", "Lipid rate above the ceiling"], "shows": "เพดาน 0.17"}}
{"case": "0.14 at the pump, 0.13 as ordered: ok", "side": "inside", "fn": "lipidRateGrade", "args": [3.05, 19.25, 24], "want": {"status": "ok", "gkgh": 0.14, "gkghOrdered": 0.13, "overByRounding": false}}
{"case": "3.35 g over 20 h: 20.75 mL at 1 mL/hr runs 20.75 h = 0.16: no line", "side": "inside", "infant": {"g": 1000}, "route": "Central", "hours": 20, "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3.35}, "expect": {"no_alert": ["Lipid rate above the ceiling", "Lipid rate near the ceiling"]}}
{"case": "3.4 g over 20 h: 21 mL at 1.1 mL/hr runs 19.1 h = 0.18, but 0.17 over the 20 h ordered: amber on the card, no line, no reason asked", "side": "inside", "infant": {"g": 1000}, "route": "Central", "hours": 20, "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3.4}, "expect": {"no_alert": ["Lipid rate near the ceiling", "Lipid rate above the ceiling"]}}
{"case": "3.5 g over 20 h: 21.5 mL at 1.1 mL/hr runs 19.5 h = 0.18, and 0.18 over the 20 h ordered: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "hours": 20, "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3.5}, "expect": {"alert": "Lipid rate above the ceiling", "level": "crit", "submit": "asks_reason"}}
{"case": "940 g, 4 g over 24 h: 21.8 mL at 1 mL/hr runs 21.8 h = 0.18, 0.17 over the 24 h ordered: amber", "side": "inside", "infant": {"g": 940}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 4}, "expect": {"no_alert": ["Lipid rate near the ceiling", "Lipid rate above the ceiling"]}}
{"case": "over the ceiling only because the rate rounded up: amber", "side": "inside", "fn": "lipidRateGrade", "args": [4, 21.8, 24], "want": {"status": "warn", "gkgh": 0.18, "gkghOrdered": 0.17, "overByRounding": true}}
{"case": "over the ceiling on both counts: critical", "side": "outside", "fn": "lipidRateGrade", "args": [3.5, 21.5, 20], "want": {"status": "crit", "gkgh": 0.18, "gkghOrdered": 0.18, "overByRounding": false}}
{"case": "200 g, 4 g over 24 h: 5 mL at 0.3 mL/hr runs 16.7 h = 0.24, above 0.20 at the pump: critical", "side": "outside", "fn": "lipidRateGrade", "args": [4, 5, 24], "want": {"status": "crit", "gkgh": 0.24, "gkghOrdered": 0.17, "overByRounding": false}}
{"case": "0.20 at the pump is not above 0.20: amber", "side": "inside", "fn": "lipidRateGrade", "args": [4, 6, 24], "want": {"status": "warn", "gkgh": 0.2, "gkghOrdered": 0.17, "overByRounding": true}}
{"case": "over 0.17 as ordered, 0.17 as the pump runs: amber", "side": "inside", "fn": "lipidRateGrade", "args": [2.85, 18.25, 16], "want": {"status": "warn", "gkgh": 0.17, "gkghOrdered": 0.18, "overByRounding": false}}
{"case": "0.17 is not above the ceiling", "side": "inside", "fn": "lipidGkghAt", "args": [4, 24, 24], "want": 0.17}
{"case": "2.85 g over 16 h: 18.25 mL at 1.1 mL/hr runs 16.6 h = 0.17: amber, not critical", "side": "inside", "infant": {"g": 1000}, "route": "Central", "hours": 16, "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2.85}, "expect": {"no_alert": ["Lipid rate near the ceiling", "Lipid rate above the ceiling"]}}
```

### CR-K-IV-MAX · IV potassium ceiling

Critical above 5.0 mEq/kg/d of K⁺ in the bag (KCl + K₂HPO₄), at every weight and day. Feed K⁺ is not
counted; the tile shows the total against `CR-TGT-K`.
Source: TPN team, 2026-10-25 (it was 3.5, unsourced); 5 is Jochum Table 3's upper bound for preterm
< 1,500 g in stable growth, applied to every weight by Pp (2026-10-27). No source states a per-kg maximum
(Jochum Tables 1–3; Avery ch 20 p. 12; Fanaroff ch 42 p. 13). Jochum tops out at 3 for term and ≥ 1,500 g
infants, so 3–5 shows amber only there. Pp, 2026-11-20, Q12: "Q12-14 ok", kept as coded.
When the bag's K⁺ concentration is red too (`CR-K-BAG-RED`), one line says both, "K⁺ dose and bag
concentration too high", in place of this line and "K⁺ concentration too high" (Pp, 2026-12-18: "รวม K", and its
own title). Above the bag's maximum (`CR-K-BAG-MAX`) the stop keeps its title and adds this dose.

```rule
{"rule": "CR-K-IV-MAX", "kind": "critical", "coded": {"K_IV_HARD_HI": 5}, "where": [{"file": "data.js", "line": 1648, "has": "const K_IV_HARD_HI = 5.0;"}, {"file": "calculator.jsx", "line": 2634, "has": "const hardK   = D.rangeStatus(ivKKg, tK, { hardHi: D.K_IV_HARD_HI }) === \"crit\";"}]}
{"case": "KCl 5 mEq/kg/d: not critical", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "KCl": 5}, "expect": {"no_alert": "Potassium critically out of range"}}
{"case": "KCl 5.1 mEq/kg/d: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "KCl": 5.1}, "expect": {"alert": "Potassium critically out of range", "level": "crit", "submit": "asks_reason"}}
{"case": "KCl 5.1 in 40 mL central (127.5 mEq/L): the concentration line carries the dose too, one line (Pp, 2026-12-18)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 40, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 5.1}, "expect": {"alert": "K⁺ dose and bag concentration too high", "level": "crit", "no_alert": ["Potassium critically out of range", "K⁺ concentration too high"], "submit": "asks_reason", "shows": "Also K IV 5.1 mEq/kg/d > 5 mEq/kg/d hard limit", "prints": "K⁺ dose and bag concentration too high"}}
{"case": "KCl 5.1 in 50 mL peripheral (102 mEq/L): the stop carries the dose too", "side": "outside", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 50, "Dextrose final": 5, "10% Amino acid": 1, "KCl": 5.1}, "expect": {"alert": "K⁺ above the maximum", "level": "crit", "no_alert": "Potassium critically out of range", "submit": "blocked", "shows": "Also K IV 5.1 mEq/kg/d"}}
```

### CR-ZN-MAX · total zinc

Critical above 5 mg/day of elemental zinc reaching the infant: Peditrace at the mL delivered (1 mL/kg,
capped at 15 mL, × 0.25 mg/mL) plus ZnSO₄ (mg/kg/d × kg).
Source: KCMH TPN team, 2026-09-22: "กำหนด Maximum Zinc 5 mg/day". ESPGHAN 2018, Domellöf R 7.8: preterm
400–500 µg/kg/d, "up to a maximum of 5 mg/d for routine supplementation"; Thai CPG 2565 Table 7.1, p. 35 (PDF p. 55), the same.
Peditrace SmPC §2: 250 µg Zn/mL.

```rule
{"rule": "CR-ZN-MAX", "kind": "critical", "coded": {"MAX_ZN_MG_DAY": 5, "KCMH_STOCK.peditrace.znMgPerMl": 0.25, "KCMH_STOCK.znso4.znMgPerMl": 1}, "where": [{"file": "data.js", "line": 1251, "has": "const MAX_ZN_MG_DAY = 5;"}, {"file": "calculator.jsx", "line": 2264, "has": "const znTotal_mg = znPeditrace_mg + znSO4_mg;"}, {"file": "calculator.jsx", "line": 2980, "has": "if (D.gradeNum(calc.znTotal_mg) > D.MAX_ZN_MG_DAY) alerts.push"}]}
{"case": "5 kg: Peditrace 1.25 + ZnSO₄ 3.75 = 5 mg/day, not over", "side": "inside", "infant": {"g": 5000}, "route": "Central", "fluid": 140, "order": {"Volume(mL/day)": 600, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3, "ZnSO₄": 0.75}, "expect": {"no_alert": "Zinc total above 5 mg/day"}}
{"case": "5 kg: 1.25 + 3.8 = 5.05 mg/day, critical", "side": "outside", "infant": {"g": 5000}, "route": "Central", "fluid": 140, "order": {"Volume(mL/day)": 600, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 3, "ZnSO₄": 0.76}, "expect": {"alert": "Zinc total above 5 mg/day", "level": "crit", "submit": "asks_reason"}}
{"case": "1.6 kg: Peditrace 0.4 + ZnSO₄ 2.875 × 1.6 = 5 mg/day on paper, not over (review, 2026-11-19)", "side": "inside", "infant": {"g": 1600}, "route": "Central", "fluid": 150, "order": {"Volume(mL/day)": 240, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 2.875}, "expect": {"no_alert": "Zinc total above 5 mg/day"}}
```

### CR-TGT-ZN · zinc of an infant born preterm

In mg elemental Zn/kg/d by PN (Peditrace as delivered plus ZnSO₄), for an infant whose GA at birth is below 37 weeks:
0.4–0.5 before PMA 37 weeks, then the term row, 0.25, which Peditrace 1 mL/kg gives by itself. PMA is that of the
order's day (GA at birth + DOL − 1), as for Na and K (`CR-TGT-NA`), but with no weight floor. The term row shows for 91 days from PMA 37
weeks (NeoFeed's reading of "3 months"); after that no target shows, because the next row (100 mcg) is an older infant's. With no GA, today's weight
and birth weight below 2,500 g read 0.4–0.5, and from 2,500 g no target shows. An infant born at term sees no target, whatever the weight.
The 37 weeks is NeoFeed's `PRETERM_GA_WK`; Table 7.1 says "ทารกเกิดก่อนกำหนด" with no number.
Feeds are not counted, and the target is hidden once the enteral targets apply (`CR-U-SWITCH`). Outside the target
the line under the zinc total turns amber, with no alert line; the folded Step 5 says either in a chip, and below it a button offers the ZnSO₄ that
brings the total to 0.45 (0.25 on the term row). Nothing is filled in until it is pressed, and it says first when the bag would pass 10 mg/L.
Above it with ZnSO₄ ordered, the line says ZnSO₄ can come down: yesterday's ZnSO₄ on the day PMA reaches 37 weeks reads so.
With no GA the line names the weight, not a preterm birth.
The grade reads the dose ordered; the stock mL is rounded to 0.1, so at a few hundred grams the bag can hold slightly less.
Above 10 mg/L of zinc in the bag as shown (1 decimal), any GA, an amber line says it may precipitate and to lower ZnSO₄ or raise the volume, and the folded Step 5 says so in a chip.
Source: Thai CPG 2565 Table 7.1, p. 35 (PDF p. 55; "ทารกเกิดก่อนกำหนด" 400–500 mcg/kg/d) and Q11, p. 96 (PDF p. 116; add zinc for the
preterm infant, as the trace-element products fall short; "ไม่เกิน 10 มก./ลิตร"). Q11 also says to consider more zinc for losses such as
severe diarrhoea or large burns, at any age: the prescriber's call, not prompted. ESPGHAN 2018, Domellöf R 7.8,
the same dose, and 250 mcg from term to 3 months. The button's 0.45 is the middle of the band, NeoFeed's own.
The switch at PMA 37 weeks: Pp, 2026-12-30: "ถ้าพ้นจาก P-term ก็ให้เป้ากลับลงมาเป็นแบบเทอม". Neither guideline says when the preterm
dose ends; UC Davis's NICU PN guideline (PDF p. 23) heads its preterm column "from birth to term". The same page's dosing table goes by weight:
a preterm infant of 2.5–3 kg gets 350 mcg/kg from the product and "an additional 50 mcg/kg", 400 in all. The US zinc sulfate label (American Regent) goes by population and estimated weight,
"preterm neonates" below 3 kg 400 and "term neonates" 3 to below 5 kg 250. Neither says which row an infant born preterm takes past PMA 37 weeks while under 3 kg: 400 mcg can be read there, 250 mcg here.
The 91 days: by age since birth instead, an infant of GA 28 would leave the "3 months" row near DOL 92, not DOL 154. No second clinician has seen the switch yet.

```rule
{"rule": "CR-TGT-ZN", "kind": "target", "coded": {"ESPGHAN_TARGETS.pn.micronutrients.zn.preterm.0": 400, "ESPGHAN_TARGETS.pn.micronutrients.zn.preterm.1": 500, "ESPGHAN_TARGETS.pn.micronutrients.zn.term.0": 250, "ESPGHAN_TARGETS.pn.micronutrients.zn.term.1": 250, "ZN_TERM_DAYS": 91, "ZN_BAG_MAX_MG_L": 10}, "where": [{"file": "data.js", "line": 1274, "has": "return pastTerm < 0 ? mg(zn.preterm) : pastTerm < ZN_TERM_DAYS ? mg(zn.term) : null;"}, {"file": "data.js", "line": 1278, "has": "function znTopUp(band, peditracePerKg, totalPerKg) {"}, {"file": "calculator.jsx", "line": 4977, "has": "{znMgPerL > D.ZN_BAG_MAX_MG_L && ("}]}
{"case": "1 kg, 0.25 + 0.15 = 0.4: on target", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.15}, "expect": {"hides": "ยังไม่ถึงเป้า"}}
{"case": "1 kg, Peditrace alone 0.25: below target, offers 0.2, no alert", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "ใส่ ZnSO₄ 0.2 mg Zn/kg/d", "no_alert": "Zinc total above 5 mg/day"}}
{"case": "1 kg, 0.25 + 0.3 = 0.55: above target", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.3}, "expect": {"shows": "เกินเป้า"}}
{"case": "born at 36+6 wk, DOL 1: preterm", "side": "inside", "fn": "znTargetFor", "args": [1, 2000, 2000, 36.6], "want": [0.4, 0.5]}
{"case": "born at 36+6 wk, DOL 2 (PMA 37+0): the term row", "side": "outside", "fn": "znTargetFor", "args": [2, 2000, 2000, 36.6], "want": [0.25, 0.25]}
{"case": "GA 28+0, DOL 63 (PMA 36+6): preterm", "side": "inside", "fn": "znTargetFor", "args": [63, 2300, 1000, 28], "want": [0.4, 0.5]}
{"case": "GA 28+0, DOL 64 (PMA 37+0), 1,400 g: the term row, whatever the weight", "side": "outside", "fn": "znTargetFor", "args": [64, 1400, 1000, 28], "want": [0.25, 0.25]}
{"case": "GA 28+0, DOL 154 (day 91 of the term row)", "side": "inside", "fn": "znTargetFor", "args": [154, 4500, 1000, 28], "want": [0.25, 0.25]}
{"case": "GA 28+0, DOL 155: no target", "side": "outside", "fn": "znTargetFor", "args": [155, 4500, 1000, 28], "want": null}
{"case": "born at 37+0 wk: no target", "side": "outside", "fn": "znTargetFor", "args": [1, 2000, 2000, 37], "want": null}
{"case": "born at 38 wk, 1,400 g: term by GA, whatever the weight", "side": "outside", "fn": "znTargetFor", "args": [1, 1400, 1400, 38], "want": null}
{"case": "no GA, born 2,000 g, today 2,499 g: preterm", "side": "inside", "fn": "znTargetFor", "args": [30, 2499, 2000, 0], "want": [0.4, 0.5]}
{"case": "no GA, born 2,000 g, today 2,500 g: no target", "side": "outside", "fn": "znTargetFor", "args": [30, 2500, 2000, 0], "want": null}
{"case": "GA 30, DOL 50 (PMA 37+0), Peditrace alone 0.25: on the term target", "side": "inside", "infant": {"g": 2200, "bw": 1400, "dol": 50, "ga": 30}, "route": "Central", "order": {"Volume(mL/day)": 220, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "ใช้ของเด็กครบกำหนด เพราะ PMA ครบ 37 wk แล้ว: 0.25 mg/kg/d", "hides": "ยังไม่ถึงเป้า"}}
{"case": "the same with ZnSO₄ 0.2 carried on: above it", "side": "outside", "infant": {"g": 2200, "bw": 1400, "dol": 50, "ga": 30}, "route": "Central", "order": {"Volume(mL/day)": 220, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.2}, "expect": {"shows": "เกินเป้า ลด ZnSO₄ ได้"}}
{"case": "3 kg, no GA: term, no target", "side": "inside", "infant": {"g": 3000}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"hides": "เป้า zinc ทาง PN"}}
{"case": "1 kg, 0.5 mg in 50 mL = 10 mg/L: no line", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 50, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.25}, "expect": {"hides": "เสี่ยงตกตะกอน"}}
{"case": "1 kg, 0.5 mg in 49 mL = 10.2 mg/L: the line shows", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 49, "Dextrose final": 10, "10% Amino acid": 3, "ZnSO₄": 0.25}, "expect": {"shows": "เสี่ยงตกตะกอน"}}
```

### CR-WT-MANUAL · a typed weight far from the automatic one

A TPN calc. weight typed more than 20 % away from the automatic weight (`CR-U-DOSING-WEIGHT`) is
critical; exactly 20 % is not (float noise stripped). Only a typed weight, or one kept by `CR-WT-HOLD`, is judged.
Source: Pp, 2026-10-08: "ต่างเกิน 20%". Not a clinical threshold.

```rule
{"rule": "CR-WT-MANUAL", "kind": "critical", "coded": {"TPN_WT_MANUAL_MAX_DIFF": 0.2}, "where": [{"file": "data.js", "line": 1291, "has": "const TPN_WT_MANUAL_MAX_DIFF = 0.2;"}, {"file": "calculator.jsx", "line": 2779, "has": "const tpnWtFar = !tpnWtOutOfRange && Number(tpnWtDiff.toPrecision(12)) > D.TPN_WT_MANUAL_MAX_DIFF;"}]}
{"case": "1,200 g typed against 1,000 g automatic (20 %): saves", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"TPN calc. weight": 1200, "Volume(mL/feed)": 13, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "TPN calc. weight far from automatic", "submit": "no_reason"}}
{"case": "1,201 g typed: critical", "side": "outside", "infant": {"g": 1000}, "order": {"TPN calc. weight": 1201, "Volume(mL/feed)": 13, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "TPN calc. weight far from automatic", "level": "crit", "submit": "asks_reason"}}
```

### CR-WT-HOLD · the TPN calc. weight stays on the last dosed weight until someone chooses

A new order's TPN calc. weight is the weight the last order was dosed on, and it stays there when Current weight is typed,
at any gap. While the automatic weight (`CR-U-DOSING-WEIGHT`) is another figure, Step 1 names both and one press
takes the automatic one; the doctor can also type any weight in the box. It applies to a new order and to a draft still being
filled in. The press (or the same figure typed) answers for that Current weight only: correcting Current weight after it goes
back to the last order's weight and offers again, so a dose never stands on a reading that was corrected.
More than 15 % away, a dialog asks which of the two to dose on once Current weight has been typed, and Submit waits for
the answer; exactly 15 % does not ask. A draft saves without it. Past 20 % it is critical (`CR-WT-MANUAL`).
A submitted order stays on the weight it was dosed on when its Current weight or the infant's birth weight is corrected,
at any gap and with no dialog, so either correction alone is the same order, not a new version, and Print is not held
(`CR-U-DOSING-WEIGHT`). Step 1 names both weights; past 20 % the red line asks for a reason first (`CR-WT-MANUAL`).
An infant's first order has no earlier dosing weight to keep, so its TPN calc. weight still follows Current weight
(birth weight while below it); so does Quick calc.
Until someone presses, a growing infant is dosed on the older, lower weight, and one who lost weight on the older, higher
one (last 1,400 g, today 1,270 g: 10 % above today's), and every per-kg figure is graded on the kept weight: the line and
its button show from the first gram, the dialog comes past 15 %.
Source: the ward, passed on by Pp, 2026-12-30: "เวลากด current weight จะไม่อยากให้ sync ไป tpn cal weight อัตโนมัติ" (1,300 g
used last, 1,400 g typed). From 2026-12-24 until then today's weight filled the box unless it was more than 10 % away
(Pp, for oedematous infants, hydrops: "ต่างจากที่ใช้เมื่อวาน มากกว่า 10%"); the 15 % dialog is from that day: "ถ้าน้ำหนักต่างเกิน
15% ค่อยให้ pop up". The submitted order: Pp, 2026-12-30: "ใบที่ submit แล้วให้เขาใช้ตาม
น้ำหนัก TPN calculator … submit current weight ใหม่ได้และแก้ไข birth weight หรือ current weight ใหม่ได้โดยที่ไม่ไปรบกวน TPN cal weight
เพื่อให้สูตรคำนวณเป็นเหมือนเดิม". Not from a guideline.

```rule
{"rule": "CR-WT-HOLD", "kind": "unit", "coded": {"TPN_WT_ASK_DIFF": 0.15}, "where": [{"file": "data.js", "line": 1297, "has": "const TPN_WT_ASK_DIFF = 0.15;"}, {"file": "calculator.jsx", "line": 1006, "has": "const prefillWtG = orderWtG || priorWtG || autoWtG;"}]}
{"case": "1,400 g today, 1,300 g used last (7.7 %, the ward's case): stays on 1,300 g (GIR 5.3)", "infant": {"g": 1400, "bw": 900, "prior": 1300}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": ["GIR5.3mg/kg/min", "ใช้น้ำหนัก"]}}
{"case": "…1,400 g typed in TPN calc. weight: doses on 1,400 g (GIR 5)", "infant": {"g": 1400, "bw": 900, "prior": 1300}, "route": "Central", "order": {"TPN calc. weight": 1400, "Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "GIR5mg/kg/min", "hides": "ตอนนี้ยังคิดจาก"}}
{"case": "1,101 g today, 1,000 g used last: stays on 1,000 g (GIR 6.9)", "infant": {"g": 1101, "bw": 900, "prior": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": ["GIR6.9mg/kg/min", "ถ้าไม่ได้บวม"]}}
{"case": "a fall, 1,270 g today, 1,400 g used last (9 %): stays on 1,400 g (GIR 5)", "infant": {"g": 1270, "bw": 900, "prior": 1400}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": ["GIR5mg/kg/min", "น้อยกว่า"]}}
{"case": "the first order, nothing used before: 1,400 g today doses on 1,400 g (GIR 5)", "infant": {"g": 1400, "bw": 900}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "GIR5mg/kg/min"}}
```

### CR-CAP-NO-P · calcium with no phosphate

From DOL 4 (`CAP_NO_P_GRACE_DOL` = 3), calcium ordered with zero phosphate from every source (bag, feed, and oral
supplement when one is ordered) is critical: the ratio is Infinity. On DOL 1–3 it is not: the Ca:P tile is amber and reads
"!!", with no alert line, no reason at Submit and nothing in the printed red box. On DOL 4–7, where the band is graded on the bag alone (`CR-TGT-CAP`), this
critical is still checked on every source first, oral Ca included (Vera on PR #296).
Source: Avery ch 83 p. 14 and Fanaroff ch 91 p. 21: calcium without enough phosphate gives hypercalcaemia
with hypophosphataemia; ESPGHAN 2022 C4 (Embleton p. 255). No source sets the severity tier. DOL 1–3: Pp, 2026-12-25: Na glycophosphate mostly cannot be given on the first day
while calcium must be, "3วันแรกไม่ควรขึ้นแดงดีไหมจะได้ไม่ต้องฟาทีกอะเลิร์ต". Every infant, preterm and term.

```rule
{"rule": "CR-CAP-NO-P", "kind": "critical", "coded": {"CAP_NO_P_GRACE_DOL": 3}, "where": [{"file": "calculator.jsx", "line": 2550, "has": "const caPNoPCrit = caPNoPAnywhere && !(dol >= 1 && dol <= D.CAP_NO_P_GRACE_DOL);"}, {"file": "calculator.jsx", "line": 2906, "has": "if (caPStatus === \"crit\") alerts.push"}, {"file": "data.js", "line": 1594, "has": "if (!isFinite(value)) return value > 0 ? \"crit\" : \"empty\";"}]}
{"case": "Ca 40 mg/kg/d with no phosphate: critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40}, "expect": {"alert": "Ca:P ratio — ไม่มี P", "level": "crit", "submit": "asks_reason"}}
{"case": "Ca 40 with Glycophos: no such alert", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio — ไม่มี P"}}
{"case": "DOL 5, no Ca or P in the bag, oral Ca 20 with no P anywhere: critical (Vera on PR #296)", "side": "outside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "ปริมาณ elem Ca": 20}, "expect": {"alert": "Ca:P ratio (รวม oral supp) — ไม่มี P", "level": "crit", "submit": "asks_reason"}}
{"case": "DOL 4, bag Ca 40 with no P anywhere: critical, the old title", "side": "outside", "infant": {"g": 1000, "dol": 4}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40}, "expect": {"alert": "Ca:P ratio — ไม่มี P", "level": "crit", "submit": "asks_reason"}}
{"case": "DOL 3, bag Ca 40 with no P anywhere: an amber tile, no line and no reason asked", "side": "inside", "infant": {"g": 1000, "dol": 3}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40}, "expect": {"no_alert": ["Ca:P ratio — ไม่มี P", "Ca:P ratio (รวม oral supp) — ไม่มี P"], "submit": "no_reason", "shows": "Ca:P ratio (TPN)High!!"}}
{"case": "DOL 1, the same", "side": "inside", "infant": {"g": 1000, "dol": 1}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40}, "expect": {"no_alert": ["Ca:P ratio — ไม่มี P", "Ca:P ratio (รวม oral supp) — ไม่มี P"], "shows": "Ca:P ratio (TPN)High!!"}}
{"case": "DOL 3, oral Ca 20 with no P anywhere: not critical either", "side": "inside", "infant": {"g": 1000, "dol": 3}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "ปริมาณ elem Ca": 20}, "expect": {"no_alert": ["Ca:P ratio — ไม่มี P", "Ca:P ratio (รวม oral supp) — ไม่มี P"]}}
```

### CR-MG-MEQ-HABIT · a Mg dose typed in mEq

A MgSO₄ dose above 0 and below 1 mg/kg/d is critical, and its title asks whether it was typed in mEq, so
the Submit prompt and the printed critical box ask it too. The box took mEq/kg/d until 2026-10-28, so a
dose typed from habit (0.2–0.6) now reads as mg, a twelfth of what was meant. 1 itself is not critical. Graded on the mg figure the box shows; from 1 up, the band
(`CR-TGT-MG`) grades it as before. Not a clinical threshold: a guard against the unit change.
Source: Pp, 2026-10-29, answering Vera's second review of the nutrition-meeting PR (finding 4).

```rule
{"rule": "CR-MG-MEQ-HABIT", "kind": "critical", "coded": {"MG_MEQ_HABIT_MG": 1}, "where": [{"file": "data.js", "line": 1305, "has": "const MG_MEQ_HABIT_MG = 1;"}, {"file": "calculator.jsx", "line": 2557, "has": "const mgStatusAt = (v) => D.rangeStatus(v, tMg, { hardLo: D.MG_MEQ_HABIT_MG });"}, {"file": "calculator.jsx", "line": 2863, "has": "if (sMg === \"crit\") alerts.push"}]}
{"case": "MgSO₄ 1 mg/kg/d on DOL 10: an amber tile only, no reason asked", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 150, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2, "MgSO₄": 1}, "expect": {"no_alert": ["Magnesium off target", "Magnesium below 1 mg/kg/d: พิมพ์เป็น mEq หรือเปล่า"], "shows": "MagnesiumLow1 mg/kg/d", "submit": "no_reason"}}
{"case": "MgSO₄ 0.99 mg/kg/d: critical, asks whether it was mEq", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 150, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2, "MgSO₄": 0.99}, "expect": {"alert": "Magnesium below 1 mg/kg/d: พิมพ์เป็น mEq หรือเปล่า", "level": "crit", "submit": "asks_reason", "shows": "พิมพ์เป็น mEq หรือเปล่า"}}
{"case": "0.4 typed from mEq habit, 2 kg: critical", "side": "outside", "infant": {"g": 2000}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2, "MgSO₄": 0.4}, "expect": {"alert": "Magnesium below 1 mg/kg/d: พิมพ์เป็น mEq หรือเปล่า", "level": "crit", "submit": "asks_reason"}}
{"case": "no MgSO₄: no Mg line at all", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 150, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"no_alert": "Magnesium below 1 mg/kg/d: พิมพ์เป็น mEq หรือเปล่า"}}
```

### CR-GLYCO-UNIT-HABIT · a Glycophos dose typed in the other unit

The Glycophos box takes mEq Na/kg/d (chips 1–4) or, with its P button, mg P/kg/d (chips 15–60); one unit
is 15.5 times the other (`CR-U-SALTS`), and Na and P have no hard limit. A Glycophos dose of 10 mEq Na/kg/d
or more (P 155 mg/kg/d) is critical in either unit, and its title asks whether it was typed as mg P; 9.99 is
not (float noise stripped). Graded on the dose, not the box, so reopening an order (it opens on Na) never
raises a line the saved reason did not name. With the box on P, a dose above 0 and below 10 mg P/kg/d is
critical too, asking whether it was typed as mEq Na; on Na the same dose (under 0.65 mEq) is not graded.
Not a clinical threshold: a guard against the two units.
Source: Pp, 2026-11-06, answering Vera's review of the Na / P buttons: of 10 / 10, 5 / 15 or no guard, she
chose 10 / 10.

```rule
{"rule": "CR-GLYCO-UNIT-HABIT", "kind": "critical", "coded": {"GLYCO_NA_HABIT_MEQ": 10, "GLYCO_P_HABIT_MG": 10}, "where": [{"file": "data.js", "line": 1312, "has": "const GLYCO_NA_HABIT_MEQ = 10;"}, {"file": "data.js", "line": 1315, "has": "const GLYCO_P_HABIT_MG = 10;"}, {"file": "calculator.jsx", "line": 2874, "has": "if (glycoNaKg >= D.GLYCO_NA_HABIT_MEQ) alerts.push"}, {"file": "calculator.jsx", "line": 2880, "has": "else if (glycophosBy === \"p\" && glycoPMgKg > 0 && glycoPMgKg < D.GLYCO_P_HABIT_MG) alerts.push"}]}
{"case": "1 kg: Glycophos 9.99 mEq Na/kg/d is not critical", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Glycophos": 9.99}, "expect": {"no_alert": "Glycophos 10 mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า"}}
{"case": "30 typed on Na (meant 30 mg P): 30 mEq Na = P 465 mg/kg/d, critical, a reason asked", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Glycophos": 30}, "expect": {"alert": "Glycophos 10 mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า", "level": "crit", "submit": "asks_reason", "shows": "Glycophos 30 mEq Na/kg/d = P 465 mg/kg/d = 15 mL/kg/d"}}
{"case": "10 mEq Na/kg/d itself is critical", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Glycophos": 10}, "expect": {"alert": "Glycophos 10 mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า", "level": "crit"}}
{"case": "0.5 mEq Na/kg/d on Na (P 7.75 mg): the low line is graded only on P", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Glycophos": 0.5}, "expect": {"no_alert": "Glycophos below 10 mg P/kg/d: พิมพ์เป็น mEq Na หรือเปล่า"}}
```

## Red without a reason

### CR-NPE-AA · non-protein energy per gram of amino acid

Two figures. The IV figure, (TPN kcal − 4 × AA g) ÷ AA g: red below 12 with no reason asked. The total
figure (TPN + feed): the NPC : Protein tile turns amber below 24, no upper end. No amino acid in the bag, no
IV figure. Until 2026-12-18 the IV figure also raised an amber line below 20 (`NPE_IV_WARN_LO`, normal while
dextrose and lipid ramp up in week 1) and the total one below 24, "NPE:AA off target"; both lines and the
constant are gone ([Amber alerts](#amber-alerts-2026-12-18)).
Source: 24 kcal/g AA is the classic NPC:N 150:1 ÷ 6.25 g AA per g N (clinical review 2026-08-11), which
neither textbook, no ESPGHAN 2018 chapter, Moltu 2021 nor the Thai CPG states. They give "a minimum of
30–40 Kcal per 1 g amino acids" (van Goudoever, text; Avery ch 60 p. 2; Thai CPG PDF p. 28–29) and
"> 25 kcal/g" parenterally (Moltu p. 279). Red below 12: TPN team, 2026-10-25, the bottom of the Thai
CPG's 12–16 for critical illness; no reason: Pp, 2026-10-27, after Vera. The caution at 20 has no source.
The old > 32 ceiling is gone because 30–40 is a minimum. Q3, which Pp answered on 2026-10-28: keep as is
for now. The 20 was `NPE_IV_WARN_LO` from 2026-11-10 to 2026-12-18.

```rule
{"rule": "CR-NPE-AA", "kind": "red", "coded": {"NPE_IV_CRIT_LO": 12}, "where": [{"file": "data.js", "line": 1649, "has": "const NPE_IV_CRIT_LO = 12;"}, {"file": "data.js", "line": 1149, "has": "npePerGAA: () => [24, Infinity],"}, {"file": "calculator.jsx", "line": 2632, "has": "const ivNpeN    = calc.aaG > 0 ? (calc.tpnKcal - calc.aaG * 4) / calc.aaG : null;"}, {"file": "calculator.jsx", "line": 2647, "has": "const critLowNPE = ivNpeN !== null && ivNpeN < D.NPE_IV_CRIT_LO;"}, {"file": "calculator.jsx", "line": 4738, "has": "<Tile label=\"NPC : Protein\" value={calc.npeN}"}]}
{"case": "IV 11.7 (100 mL of D10, AA 2.9): red, saves with no reason", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 2.9}, "expect": {"alert": "NPE:AA critically low", "level": "crit", "submit": "no_reason"}}
{"case": "IV 12.1 (AA 2.8): not red, and no amber line since 2026-12-18", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 2.8}, "expect": {"no_alert": ["NPE:AA critically low", "NPE:AA off target"], "hides": "kcal/g AA < 20"}}
{"case": "23.9 (AA 1.42): the tile is amber, no line", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 1.42}, "expect": {"no_alert": "NPE:AA off target", "shows": "NPC : ProteinLow24 kcal/g AA"}}
{"case": "24.3 (AA 1.4): in range", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 1.4}, "expect": {"no_alert": "NPE:AA off target"}}
```

## Cautions (red with a reason since 2026-12-18 where the rule says so)

### CR-HEPARIN · heparin above the usual dose

Critical above 1 U/mL of the aqueous bag: Submit asks a reason, which is saved and prints; no tick before
Print (`noPrintAck`). Amber until 2026-12-18, when Pp made it red with a reason rather than remove it
([Amber alerts](#amber-alerts-2026-12-18)). Above 1 U/mL (usual 0.5–1, KCMH default 1), so a tenfold 10 U/mL is seen. No
bag, no caution. The front sheet's heparin line prints the U/mL, then the mL of 100 U/mL stock the prepared bag
takes, the back sheet's figure (ward, 2026-11-16: until then the mL was on the back only, which
does not print).
Source: KCMH TPN team, 2026-10-25. ESPGHAN 2018, Kolaček: 0.5–1.0 U/mL is unlikely to destabilise the
lipid emulsion; Fanaroff ch Therapeutic Agents p. 8: 0.5–1 unit/mL for central-line patency.

```rule
{"rule": "CR-HEPARIN", "kind": "critical", "coded": {"HEPARIN_USUAL_MAX_U_ML": 1, "KCMH_STOCK.heparin.unitsPerMl": 100}, "where": [{"file": "data.js", "line": 1222, "has": "const HEPARIN_USUAL_MAX_U_ML = 1;"}, {"file": "calculator.jsx", "line": 3002, "has": "if (calc.totalTPN_mL > 0 && heparinUmL > D.HEPARIN_USUAL_MAX_U_ML) alerts.push"}]}
{"case": "1 U/mL: no caution; the front sheet prints 1.9 mL for the 190 mL prepared (150 + 30, up to the next 10)", "side": "inside", "infant": {"g": 1500}, "route": "Central", "order": {"Volume(mL/day)": 150, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1, "Heparin": 1}, "expect": {"no_alert": "Heparin above the usual dose", "prints": "7. Heparin (100 unit/mL)1 unit/mL1.9 mL"}}
{"case": "1.5 U/mL: critical, a reason asked", "side": "outside", "infant": {"g": 1500}, "route": "Central", "order": {"Volume(mL/day)": 150, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1, "Heparin": 1.5}, "expect": {"alert": "Heparin above the usual dose", "level": "crit", "submit": "asks_reason"}}
```

### CR-MEN-MAX · MEN still ticked above trophic volume

A feed ticked MEN counts toward nothing (`CR-U-MEN`), and orders prefill from yesterday, so MEN ticked on
a feed above 24 mL/kg/d is critical: the feed was probably advanced and the tick left on. Submit asks a
reason, saved and printed, with no tick before Print (`noPrintAck`). Amber until 2026-12-18 (Pp: red with a
reason, [Amber alerts](#amber-alerts-2026-12-18)).
Source: the app's own Feeding Advancement card, "MEF (trophic) 12–24 mL/kg/day"; Pp, 2026-09-18.
ESPGHAN 2022 (Embleton p. 257): minimal enteral feeding "typically 12–24 mL/kg/d"; Fanaroff ch 42 p. 7:
≤ 25 mL/kg/d.

```rule
{"rule": "CR-MEN-MAX", "kind": "critical", "coded": {"MEN_MAX_ML_KG": 24}, "where": [{"file": "data.js", "line": 1321, "has": "const MEN_MAX_ML_KG = 24;"}, {"file": "calculator.jsx", "line": 2914, "has": "if (isMEN && calc.enVolPerKg > D.MEN_MAX_ML_KG) alerts.push"}]}
{"case": "MEN 3 mL × 8 = 24 mL/kg/d: no caution", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 3, "Frequency": 8}, "tick": {"MEN (trophic)": true}, "expect": {"no_alert": "MEN ticked above trophic volume"}}
{"case": "MEN 3.1 mL × 8 = 24.8 mL/kg/d beside a bag: critical, a reason asked", "side": "outside", "infant": {"g": 1000}, "route": "Central", "fluid": 130, "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Volume(mL/feed)": 3.1, "Frequency": 8}, "tick": {"MEN (trophic)": true}, "expect": {"alert": "MEN ticked above trophic volume", "level": "crit", "submit": "asks_reason"}}
```

### CR-AA-MISSING · a bag with no amino acid

A bag with volume and no amino acid is critical: a day without it can be meant, so Submit asks a reason
(saved and printed, no tick before Print, `noPrintAck`); left out by mistake it reached pharmacy as "not
ordered" with nothing on screen. Amber until 2026-12-18 (Pp: red with a reason,
[Amber alerts](#amber-alerts-2026-12-18)).
Source: Pp, 2026-10-21. A bag without Ca, P or Mg gets no caution (TPN team, 2026-10-25; Pp, 2026-10-27).

```rule
{"rule": "CR-AA-MISSING", "kind": "critical", "where": [{"file": "calculator.jsx", "line": 2890, "has": "if (calc.totalTPN_mL > 0 && !(aaPerKg > 0)) alerts.push"}]}
{"case": "D10 with no amino acid: critical, a reason asked", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10}, "expect": {"alert": "Amino acid not ordered", "level": "crit", "submit": "asks_reason"}}
{"case": "amino acid 1 g/kg/d: none", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 1}, "expect": {"no_alert": "Amino acid not ordered"}}
```

### CR-FLUID-PLAN · prescribed fluid against the plan

When the bag has volume, or "No TPN" is ticked (`CR-U-NO-TPN`), and prescribed fluid (`CR-U-FLUID`)
differs from the target by more than 20 mL/kg/d, an info line says so; the attending decides. On a ticked
day it is left out where `CR-NO-TPN-EN` or `CR-NO-TPN-PLAN` already names the shortfall, so it is left for
feeds above the plan. The fluid tile has no hard limit.
Source: none needed; the 20 mL/kg/d margin is the code's own. On a ticked day: Vera, 2026-11-01.

```rule
{"rule": "CR-FLUID-PLAN", "kind": "caution", "where": [{"file": "calculator.jsx", "line": 2961, "has": "if ((calc.totalTPN_mL > 0 || (noTpnOn && !noTpnEnLow && !noTpnPlanLow)) && Math.abs(calc.totalFluidPerKg - fluidTargetPerKg) > 20) alerts.push"}]}
{"case": "130 against a plan of 150 (20 off): none", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 130, "Dextrose final": 10, "10% Amino acid": 2}, "expect": {"no_alert": "Fluid: prescribed ≠ target"}}
{"case": "129 against 150 (21 off): info", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 129, "Dextrose final": 10, "10% Amino acid": 2}, "expect": {"alert": "Fluid: prescribed ≠ target", "level": "info"}}
{"case": "No TPN, feeds 21.5 mL × 8 = 172 against 150: info", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 21.5, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "Fluid: prescribed ≠ target", "level": "info"}}
{"case": "No TPN, feeds 16.25 mL × 8 = 130 against 150: none", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 16.25, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Fluid: prescribed ≠ target"}}
```

### CR-NO-TPN-EN · a day with no TPN lives on its feeds

With "No TPN" ticked (`CR-U-NO-TPN`), the counted feed must reach 80 mL/kg/d, or the day's fluid
requirement where that is lower: the lower bound of `CR-TGT-FLUID`, on the same row (held at birth
weight). So on DOL 1–2 an infant of 1,001 g or more needs 60, and every other day and row 80 (Fanaroff's
lower ends are 100, 80, 60, 60 on DOL 1–2 and 120, 100, 80, 100 on DOL 3–7). Until 2026-11-20, on Jochum's
bands, DOL 1 at 1,000–1,499 g needed 70, and a term infant 40, 50, 60 and 60 on DOL 1–4. Below it, critical: Submit asks for a reason, saved with the
order (a No TPN order prints only a short sheet, on the day TPN stopped or when it cancels a same-day TPN order, with the reason box; `CR-U-NO-TPN`). **With Other IV above 0 it is not checked**: an infant on IV fluid and no TPN is not yet expected to live on feeds (Pp, 2026-11-24: "ให้คนไข้ที่ให้ IV fluid แต่ไม่ได้ให้ TPN ไม่ต้องนับนมมาเกี่ยว คือเค้ายังกินไม่ได้ ไม่ต้อง alarm ว่าทำไมไม่ให้ TPN"; of the options, any Other IV, feeds or none). `CR-NO-TPN-PLAN` is quiet then too, and `CR-FLUID-PLAN` still compares the day's total with the plan. Other IV prefills from yesterday's order, so such a day carries a blue line instead, "No TPN on IV fluid", naming the Other IV in mL/kg/d (Pp, the same day, after Vera: an IV stopped and left in the box would silence both checks), and the ward list asks for such an infant every day, as for one Submitted with this red line (`D.noTpnEntryDueOn`; Pp: "ทุกวัน"). Until then the line asked a reason on IV fluid as well and named the Other IV. A MEN feed counts for nothing
(`CR-U-MEN`), so MEN feeds alone are always below it. 80 itself is enough (bounds inclusive, as
`CR-U-STATUS`); float noise stripped. Not checked while the tick is off (`CR-NO-TPN-TICK` holds then).
On the ward list, an order Submitted with this critical keeps the infant on NEEDS ENTRY every day; any
other No TPN order is asked again 3 days after it (`D.noTpnEntryDueOn`, matched on the title's
"No TPN: feeds below " prefix, so the title's wording must not change).
Source: Pp, 2026-11-01: "cross check ว่าคนไข้เป็น enteral fluid ล้วน มากกว่า 80ml/kg/day หรือตาม fluid
requirement ตามวัน"; asked whether a feed below it blocks Submit or asks a reason, Pp chose "Submit with a
reason" the same day; asked (Q20), she kept "หรือ" as whichever is lower and 80 itself as enough.

```rule
{"rule": "CR-NO-TPN-EN", "kind": "critical", "coded": {"NO_TPN_EN_MIN_ML_KG": 80}, "where": [{"file": "data.js", "line": 1356, "has": "const NO_TPN_EN_MIN_ML_KG = 80;"}, {"file": "data.js", "line": 1360, "has": "return Math.min(NO_TPN_EN_MIN_ML_KG, TARGETS.fluid(dol, wtG, bwG)[0]);"}, {"file": "calculator.jsx", "line": 2938, "has": "const noTpnEnLow = noTpnOn && !noTpnOnIv && calc.wtKg > 0 && Number(enCountedPerKg.toPrecision(12)) < noTpnEnMin;"}, {"file": "calculator.jsx", "line": 2929, "has": "const noTpnOnIv = noTpnOn && otherIV_mL > 0;"}, {"file": "calculator.jsx", "line": 2941, "has": "if (noTpnEnLow) alerts.push({ level: \"crit\", noPrintAck: true, title: D.NO_TPN_FEEDS_LOW_TITLE,"}, {"file": "data.js", "line": 2902, "has": "const NO_TPN_FEEDS_LOW_TITLE = `${NO_TPN_FEEDS_LOW_PREFIX}${NO_TPN_EN_MIN_ML_KG} mL/kg/d or the day's minimum`;"}]}
{"case": "DOL 10, 1 kg: 80", "fn": "noTpnEnMinPerKg", "args": [10, 1000], "want": 80}
{"case": "DOL 1, 999 g (80–100): 80", "fn": "noTpnEnMinPerKg", "args": [1, 999], "want": 80}
{"case": "DOL 1, 1,600 g (60–80): 60", "fn": "noTpnEnMinPerKg", "args": [1, 1600], "want": 60}
{"case": "DOL 1, 1,200 g (60–100): 60", "fn": "noTpnEnMinPerKg", "args": [1, 1200], "want": 60}
{"case": "DOL 1, 1,000 g (80–150): 80", "fn": "noTpnEnMinPerKg", "args": [1, 1000], "want": 80}
{"case": "DOL 2, term 3 kg (60–80): 60", "fn": "noTpnEnMinPerKg", "args": [2, 3000], "want": 60}
{"case": "DOL 3, term 3 kg (100–150): 80", "fn": "noTpnEnMinPerKg", "args": [3, 3000], "want": 80}
{"case": "term 3 kg, DOL 1: 22.5 mL × 8 = 60 mL/kg/d reaches the day's 60–80", "side": "inside", "infant": {"g": 3000, "dol": 1}, "fluid": 70, "order": {"Volume(mL/feed)": 22.5, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "submit": "no_reason"}}
{"case": "term 3 kg, DOL 1: 22.4 mL × 8 = 59.7 mL/kg/d: critical, named against the day's requirement", "side": "outside", "infant": {"g": 3000, "dol": 1}, "fluid": 70, "order": {"Volume(mL/feed)": 22.4, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "level": "crit", "shows": "(fluid requirement DOL 1 60–80 mL/kg/d)"}}
{"case": "DOL 5, term 3 kg (100–140): 80", "fn": "noTpnEnMinPerKg", "args": [5, 3000], "want": 80}
{"case": "1 kg, DOL 10: breast milk 10 mL × 8 = 80 mL/kg/d reaches it", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "submit": "no_reason"}}
{"case": "9.9 mL × 8 = 79.2 mL/kg/d: critical, a reason asked (saved with the order; a No TPN order is not printed)", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 9.9, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "level": "crit", "submit": "asks_reason", "shows": "No TPN แต่นมที่นับได้ 79 mL/kg/d ต่ำกว่า 80 mL/kg/d (เกณฑ์ 80 mL/kg/d)"}}
{"case": "12 mL × 8 ticked MEN: counts as 0, critical", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 12, "Frequency": 8}, "tick": {"MEN (trophic)": true, "No TPN": true}, "expect": {"alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "level": "crit", "shows": "No TPN แต่นมที่นับได้ 0 mL/kg/d ต่ำกว่า 80 mL/kg/d (เกณฑ์ 80 mL/kg/d) · นม MEN ไม่นับ"}}
{"case": "IV fluid, Other IV 60 mL with feeds 5 mL × 8: not checked since 2026-11-24, saves with no reason", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 5, "Frequency": 8, "Other IV": 60}, "tick": {"No TPN": true}, "expect": {"no_alert": ["No TPN: feeds below 80 mL/kg/d or the day's minimum", "No TPN: feeds well below the fluid plan"], "submit": "no_reason"}}
{"case": "NPO on IV fluid, Other IV 100 mL and no feed: not checked, saves with no reason, the blue line names the IV", "side": "inside", "infant": {"g": 1000}, "order": {"Other IV": 100}, "tick": {"No TPN": true}, "expect": {"no_alert": ["No TPN: feeds below 80 mL/kg/d or the day's minimum", "No TPN: feeds well below the fluid plan"], "alert": "No TPN on IV fluid", "level": "info", "submit": "no_reason", "shows": "No TPN, Other IV 100 mL/kg/d: ตรวจว่ายังให้ IV อยู่"}}
{"case": "No TPN with Other IV 0: no blue IV line", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 12, "Frequency": 8, "Other IV": 0}, "tick": {"No TPN": true}, "expect": {"no_alert": "No TPN on IV fluid"}}
{"case": "ward list: a No TPN order on IV fluid has no 3-day due date (asked daily)", "fn": "noTpnEntryDueOn", "args": [[{"ts": "2026-11-20", "status": "submitted", "calcInput": {"noTpn": true, "totalTPN_mL": 0, "otherIV_mL": 60}}]], "want": null}
{"case": "ward list: the same order with Other IV 0 is due on D+3", "fn": "noTpnEntryDueOn", "args": [[{"ts": "2026-11-20", "status": "submitted", "calcInput": {"noTpn": true, "totalTPN_mL": 0, "otherIV_mL": 0}}]], "want": "2026-11-23"}
{"case": "…the same day 60 mL/kg/d under a plan of 150: the info line still says so", "side": "outside", "infant": {"g": 1000}, "order": {"Other IV": 90}, "tick": {"No TPN": true}, "expect": {"alert": "Fluid: prescribed ≠ target", "level": "info"}}
{"case": "Other IV 0 with feeds 9.9 mL × 8: still critical", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 9.9, "Frequency": 8, "Other IV": 0}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "level": "crit", "submit": "asks_reason"}}
{"case": "the tick off, no feed and no bag: not checked here (CR-NO-TPN-TICK holds)", "side": "inside", "infant": {"g": 1000}, "expect": {"no_alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum"}}
```

### CR-NO-TPN-TICK · an order with no TPN must say so

An order with neither a bag (volume or any bag ingredient) nor lipid cannot be submitted until "No TPN"
is ticked in Step 3 (`CR-U-NO-TPN`), so its feeds are always cross-checked (`CR-NO-TPN-EN`); a draft can
be kept. A lipid-only order is TPN and needs no tick. Center Point offers no tick (its packet is a TPN
order) and is not checked; the quick calc submits nothing.
Source: Pp, 2026-11-01: "ถ้าติ๊กช่องนี้และผ่าน cross check จะสามารถ submit ได้โดยไม่ต้องมี TPN", then,
asked about an order with no TPN left unticked, "Block until ticked". Not a clinical threshold.

```rule
{"rule": "CR-NO-TPN-TICK", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 2766, "has": "const noTpnUnticked = !noTpnOn && !centerPoint && !scratch && !bagOrdered && !(lipidPerKg > 0);"}]}
{"case": "feeds only, 10 mL × 8, the tick off: refused", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "expect": {"submit": "blocked", "shows": "คำสั่งนี้ไม่มี TPN — ติ๊ก \"No TPN\" ที่ Step 3 ก่อน Submit"}}
{"case": "nothing ordered at all, the tick off: refused", "side": "outside", "infant": {"g": 1000}, "expect": {"submit": "blocked"}}
{"case": "the same feeds with the tick on: saves", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"submit": "no_reason", "hides": "คำสั่งนี้ไม่มี TPN"}}
{"case": "lipid alone is TPN: no tick needed", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"20% lipid": 2, "Volume(mL/feed)": 10, "Frequency": 8}, "expect": {"hides": "คำสั่งนี้ไม่มี TPN"}}
{"case": "a bag: no tick needed", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"submit": "no_reason", "hides": "คำสั่งนี้ไม่มี TPN"}}
```

### CR-NO-TPN-MILK-CHECK · a feeds-only order waits for the milk to be looked at

An order with "No TPN" ticked cannot be submitted until "เช็กนมแล้ว" is ticked at the foot of Step 2, which
opens by itself on such an order (`milkCheckDue`). It is asked of an order not yet submitted, and of a
submitted order with TPN that is being revised to No TPN (`savedHadTpn`), the day milk becomes all the infant
is given. A new order after a No TPN one arrives with yesterday's milk, kcal/oz, volume and frequency already
in Step 2, which is folded; the tick is the person saying those are what the infant is given today. It is for
the figures on screen: a new Current weight or TPN calc. weight (every mL/kg/d moves with it), a feed changed after it (milk, kcal/oz,
volume, frequency, a second feed, MEN) or a restored unsaved draft takes it off. The tick is asked on screen
only and is not saved: a draft can be kept without it (and carries the stop), and a draft reopened asks
again. A submitted feeds-only order reopened or revised is not asked again. A bag or lipid order has no tick
(its Step 2 is typed with the bag). Not asked of a nurse account, which cannot submit an order, nor on the
quick calc; Center Point offers no "No TPN". The red line beside Submit carries a button that opens Step 2 at
the tick. The backend keeps no check of its own beyond the stop ID.
Source: Pp, 2026-12-27, on a junior who typed only the weight and submitted: "ถ้าขึ้น need entry แล้วน้องมาลงแค่น้ำหนักอย่างเดียว
... จะทำยังไงให้ไปรีวิวที่หน้านมก่อนกด submit ได้ด้วย", then of the two ways offered, "เรื่องนม ทำตามแบบ 1+2". The revised
TPN order, the feed changed after the tick and the restored draft: Vera's review of 2026-12-27, for Pp to confirm.
Not a clinical threshold.

```rule
{"rule": "CR-NO-TPN-MILK-CHECK", "kind": "stop", "where": [{"file": "calculator.jsx", "line": 1405, "has": "const milkCheckDue = noTpnOn && !scratch && !ordersReadOnly && !nurseAccount && (savedStatus !== \"submitted\" || savedHadTpn);"}, {"file": "calculator.jsx", "line": 2802, "has": "[milkUnchecked, \"CR-NO-TPN-MILK-CHECK\"],"}]}
{"case": "feeds only, No TPN ticked, the milk not ticked: refused", "side": "outside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true, "เช็กนมแล้ว": false}, "expect": {"submit": "blocked", "shows": "คำสั่งนี้ไม่มี TPN — เช็กนมที่ Step 2 แล้วติ๊ก \"เช็กนมแล้ว\" ก่อน Submit"}}
{"case": "the same order with the milk ticked: saves", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true, "เช็กนมแล้ว": true}, "expect": {"submit": "no_reason", "hides": "เช็กนมที่ Step 2"}}
{"case": "ticked, then a new weight typed: the tick comes off", "side": "outside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true, "เช็กนมแล้ว": true}, "then": {"Current weight": 1100}, "expect": {"submit": "blocked", "shows": "คำสั่งนี้ไม่มี TPN — เช็กนมที่ Step 2 แล้วติ๊ก \"เช็กนมแล้ว\" ก่อน Submit"}}
{"case": "ticked, then a feed changed: the tick comes off", "side": "outside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true, "เช็กนมแล้ว": true}, "then": {"Volume(mL/feed)": 11}, "expect": {"submit": "blocked", "shows": "เช็กนมที่ Step 2"}}
{"case": "a bag: no milk tick is asked", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "Volume(mL/feed)": 2, "Frequency": 8}, "expect": {"submit": "no_reason", "hides": "เช็กนมแล้ว"}}
```

### CR-NO-TPN-PLAN · a day with no TPN far below its fluid plan

With "No TPN" ticked, a counted feed more than 20 mL/kg/d below Step 1's fluid plan is critical, in case
the TPN was forgotten: Submit asks a reason, saved with the order, no tick before Print (`noPrintAck`).
Amber until 2026-12-18 (Pp: red with a reason, [Amber alerts](#amber-alerts-2026-12-18)); so every feeds-only
order more than 20 below its plan now asks one. Step 1's default plan is the band's lower end (120 from DOL 8),
so a lower plan typed on the day TPN stops keeps it quiet. 20 below exactly is not. Quiet while `CR-NO-TPN-EN`'s red line
holds (feeds under 80, or under the day's requirement), so one shortfall is not said twice, with no
plan (0), and with Other IV above 0 (as `CR-NO-TPN-EN`, Pp 2026-11-24). A MEN feed counts for nothing. Where it holds, `CR-FLUID-PLAN`'s info line is not added.
Source: Pp, 2026-11-01: "ถ้ามีฟูอิดแพลน แล้ว มากกว่าเอนเทอรัลเยอะๆ ให้alarmด้วย อ่า เผื่อลืมสั่ง ทีพีเอ็น"; asked,
she chose more than 20 mL/kg/d (the margin `CR-FLUID-PLAN` uses) and amber; red with a reason since 2026-12-18.

```rule
{"rule": "CR-NO-TPN-PLAN", "kind": "critical", "coded": {"NO_TPN_PLAN_GAP_ML_KG": 20}, "where": [{"file": "data.js", "line": 1367, "has": "const NO_TPN_PLAN_GAP_ML_KG = 20;"}, {"file": "calculator.jsx", "line": 2953, "has": "&& Number(noTpnPlanGap.toPrecision(12)) > D.NO_TPN_PLAN_GAP_ML_KG;"}]}
{"case": "plan 150, feeds 16.25 mL × 8 = 130 (20 below): none", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 16.25, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "No TPN: feeds well below the fluid plan", "submit": "no_reason"}}
{"case": "plan 150, feeds 16.1 mL × 8 = 128.8 (21.2 below): critical, a reason asked", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 16.1, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds well below the fluid plan", "level": "crit", "no_alert": "Fluid: prescribed ≠ target", "submit": "asks_reason", "shows": "No TPN · plan 150 mL/kg/d แต่นมที่นับได้ 129 mL/kg/d (ขาด 21 mL/kg/d) — ลืมสั่ง TPN หรือเปล่า?"}}
{"case": "plan 150, feeds 16.2 mL × 8 = 129.6: the shortfall reads 20.4, not 20", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 16.2, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds well below the fluid plan", "shows": "แต่นมที่นับได้ 129.6 mL/kg/d (ขาด 20.4 mL/kg/d)"}}
{"case": "plan 150, feeds 10 mL × 8 = 80: critical (80 reaches CR-NO-TPN-EN)", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds well below the fluid plan", "level": "crit", "no_alert": ["No TPN: feeds below 80 mL/kg/d or the day's minimum", "Fluid: prescribed ≠ target"]}}
{"case": "plan 150, feeds 9.9 mL × 8 = 79.2: the red line alone", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 9.9, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"alert": "No TPN: feeds below 80 mL/kg/d or the day's minimum", "level": "crit", "no_alert": ["No TPN: feeds well below the fluid plan", "Fluid: prescribed ≠ target"]}}
{"case": "plan 100, feeds 10 mL × 8 = 80 (20 below): none", "side": "inside", "infant": {"g": 1000}, "fluid": 100, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "No TPN: feeds well below the fluid plan", "submit": "no_reason"}}
{"case": "the tick off with a bag: not checked", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 50, "Dextrose final": 10, "10% Amino acid": 2, "Volume(mL/feed)": 5, "Frequency": 8}, "expect": {"no_alert": "No TPN: feeds well below the fluid plan"}}
```

## Caps that change the dose

### CR-SOLUVIT-CAP · Soluvit N

1 mL/kg/d to the infant, at most 10 mL/day, then × the overfill so the infant receives it; rounded to
1 decimal. With no TPN volume, 0. The 10 mL cap needs more than 10 kg, above the 8 kg weight limit, so
no orderable infant reaches it; the cap is `D.vitaminMlPerDay` and is tested as a function. Since 2026-11-06 the
Calculator shows the dose (1 mL/kg/day), not the mL (Pp: "Hide them all"); the order prints the mL.
Source: the KCMH worksheet, row 43 (1 mL/kg, max 10); Soluvit N datasheet (Medsafe, 2021) §4.2: under
10 kg 1 mL/kg, from 10 kg one 10 mL vial; Thai CPG PDF p. 116. The overfill is Pp's, 2026-09-18 (the sheet
uses actual weight).

```rule
{"rule": "CR-SOLUVIT-CAP", "kind": "cap", "coded": {"KCMH_STOCK.soluvit.mlPerKg": 1, "KCMH_STOCK.soluvit.maxMl": 10}, "where": [{"file": "data.js", "line": 1198, "has": "mlPerKg: 1.0, maxMl: 10 },"}, {"file": "data.js", "line": 4230, "has": "return Math.min(s.mlPerKg * wtKg, s.maxMl);"}, {"file": "calculator.jsx", "line": 2249, "has": "roundMl(D.vitaminMlPerDay(\"soluvit\",   wtKg) * overfill)"}]}
{"case": "1 kg, 100 + 30 → 140 mL: 1.4 mL in the bag", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Soluvit N1.4 mL/day", "hides": "Soluvit N (water-sol.)1.4"}}
{"case": "8 kg, no dead space: 8 mL", "side": "inside", "infant": {"g": 8000}, "route": "Central", "fluid": 120, "order": {"Volume(mL/day)": 800, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Soluvit N8 mL/day"}}
{"case": "10 kg (refused by CR-WT-RANGE): 10 mL, the cap itself", "side": "inside", "fn": "vitaminMlPerDay", "args": ["soluvit", 10], "want": 10}
{"case": "11 kg (refused by CR-WT-RANGE): capped at 10 mL", "side": "outside", "fn": "vitaminMlPerDay", "args": ["soluvit", 11], "want": 10}
```

### CR-PEDITRACE-CAP · Peditrace

1 mL/kg/d, at most 15 mL/day, × the overfill, 1 decimal; 0 with no TPN volume. Its zinc counts toward
`CR-ZN-MAX` at the mL delivered. The 15 mL cap is out of reach of an orderable weight, as for Soluvit, and is
tested the same way (`D.vitaminMlPerDay`).
Source: the KCMH worksheet, row 45 (1 mL/kg, max 15); Peditrace SmPC (HPRA, 2019) §4.2: 1 mL/kg/d "to a
maximum daily dose of 15 ml"; Thai CPG PDF p. 116. Zn 250 µg/mL, pharmacy, 2026-10-25.

```rule
{"rule": "CR-PEDITRACE-CAP", "kind": "cap", "coded": {"KCMH_STOCK.peditrace.mlPerKg": 1, "KCMH_STOCK.peditrace.maxMl": 15}, "where": [{"file": "data.js", "line": 1200, "has": "mlPerKg: 1.0, maxMl: 15, znMgPerMl: 0.25 },"}, {"file": "data.js", "line": 4228, "has": "function vitaminMlPerDay(stockKey, wtKg) {"}, {"file": "calculator.jsx", "line": 2250, "has": "roundMl(D.vitaminMlPerDay(\"peditrace\", wtKg) * overfill)"}]}
{"case": "8 kg, no dead space: 8 mL", "side": "inside", "infant": {"g": 8000}, "route": "Central", "fluid": 120, "order": {"Volume(mL/day)": 800, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Peditrace (Zn 250 µg/mL)8 mL/day"}}
{"case": "15 kg (refused by CR-WT-RANGE): 15 mL, the cap itself", "side": "inside", "fn": "vitaminMlPerDay", "args": ["peditrace", 15], "want": 15}
{"case": "16 kg (refused by CR-WT-RANGE): capped at 15 mL", "side": "outside", "fn": "vitaminMlPerDay", "args": ["peditrace", 16], "want": 15}
```

### CR-VITALIPID-CAP · Vitalipid N Infant

4 mL/kg/d, at most 10 mL/day, only when lipid is ordered (it rides in the lipid syringe; no overfill),
rounded **down** to a whole mL, as the ward gives it (TPN team, 2026-10-28: "ทำให้ในระบบและทำจริงเหมือนกัน >
ปัดลง"), and never below 1 mL when lipid is ordered (Pp, 2026-10-28, answering Q19 after Vera: under
500 g the floor alone gave 1 mL or none). It counts toward prescribed fluid. The 4 and the 10 are literals
in `calculator.jsx`, not `data.js`. Rounding down keeps most small infants under the label's 4 mL/kg: 490 g
gets 1 mL (2 mL/kg), 740 g gets 2 mL (2.7 mL/kg). Below 250 g the 1 mL floor goes over the label, by Pp's
choice: 240 g gets 4.2 mL/kg/d and 200 g gets 5 mL/kg/d (Vera, second review of 2026-10-28).
Source: Vitalipid N Infant SmPC (HPRA, 2022) §4.2: 4 mL/kg/d up to 2.5 kg, 10 mL/day above it; the
Singapore label: "must not exceed 10 ml"; Thai CPG PDF p. 116. Both labels say to add it only to Intralipid
10 % or 20 %; KCMH gives SMOF 20 %, which the Australian label's Compatibility paragraph (2022) names: Q4, answered.
That Australian label gives 1 mL/kg/d (at most 10 mL), not 4: Q29, answered (4 stays).

```rule
{"rule": "CR-VITALIPID-CAP", "kind": "cap", "where": [{"file": "calculator.jsx", "line": 2106, "has": "const vitalipidVol = lipidPerKg > 0 ? Math.max(1, Math.floor(Math.min(4 * wtKg, 10) + 1e-9)) : 0;"}]}
{"case": "2.4 kg: 9.6 mL rounds down to 9", "side": "inside", "infant": {"g": 2400}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)9mL/day"}}
{"case": "850 g: 3.4 mL rounds down to 3, and prints 3", "side": "inside", "infant": {"g": 850}, "route": "Central", "order": {"Volume(mL/day)": 120, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)3mL/day", "prints": "Vitalipid N infant = 3 mL"}}
{"case": "750 g: 4 × 0.75 is exactly 3, not 2", "side": "inside", "infant": {"g": 750}, "route": "Central", "order": {"Volume(mL/day)": 110, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)3mL/day"}}
{"case": "490 g: 1.96 mL rounds down to 1", "side": "inside", "infant": {"g": 490}, "route": "Central", "order": {"Volume(mL/day)": 70, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)1mL/day"}}
{"case": "240 g: 0.96 mL would round to none; at least 1 mL", "side": "outside", "infant": {"g": 240}, "route": "Central", "order": {"Volume(mL/day)": 35, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)1mL/day", "prints": "Vitalipid N infant = 1 mL"}}
{"case": "200 g: 0.8 mL; the 1 mL floor is 5 mL/kg/d, above the label", "side": "outside", "infant": {"g": 200}, "route": "Central", "order": {"Volume(mL/day)": 30, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)1mL/day", "prints": "Vitalipid N infant = 1 mL"}}
{"case": "3 kg: capped at 10 mL", "side": "outside", "infant": {"g": 3000}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)10mL/day"}}
{"case": "no lipid: none", "side": "inside", "infant": {"g": 3000}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "Vitalipid N Infant (fat-sol.)0mL/day"}}
```

## Target bands (amber)

Which table a tile reads: when the counted feed is at least 120 mL/kg/d, or gives 75 % of the enteral
energy and protein needs, `ENTERAL_TARGETS`; below that, `TPN_TARGETS` (`CR-U-SWITCH`). Fluid, GIR, Mg and Ca:P read `TARGETS` on either side, each from the patient's rule set (`ruleTablesFor`; only the newborn set exists). `rangeStatus`
grades every tile (`CR-U-STATUS`). Each case below sits on the last day or weight of a band and the first
of the next.

### CR-TGT-FLUID · fluid by day and weight tier

Two bands. `TARGETS.fluid` (Fanaroff) sets Step 1's default plan and `CR-NO-TPN-EN`'s minimum. `TARGETS.fluidBand`,
which joins it with the Thai CPG, is the band the trend graph draws ([below](#the-joined-band)). The Calculator grades no
fluid tile on either. `TARGETS.fluid`, mL/kg/d by birth weight and age, Fanaroff Table 96.1, as printed:

| birth weight | DOL 1–2 | DOL 3–7 | DOL 8 on |
|---|---|---|---|
| < 750 g | 100–200 | 120–200 | 120–180 |
| 750–1,000 g | 80–150 | 100–150 | 120–180 |
| 1,001–1,500 g | 60–100 | 80–150 | 120–180 |
| > 1,500 g | 60–80 | 100–150 | 120–180 |

By weight only, with no term row and no GA: a term infant of 3 kg is on the > 1,500 g row. 1,000 g itself is on
the 750–1,000 g row and 1,500 g on the 1,001–1,500 g row. The weight is held at birth weight while the infant is
below it. The table's "Day 8–30" band stays after day 30. Step 1's default fluid plan is the lower end of the
day's band (`fluidMidpoint`, kept under its old name), so a < 750 g infant starts at 100 on DOL 1 and a term
infant at 60. `CR-NO-TPN-EN`'s minimum reads the same lower end.
Until 2026-11-20 the bands were Jochum 2018 Tables 1–3 by day, with a term row (2,500 g or more; DOL 1 40–60)
and 1,500 g on the heavier row, and the default was the band's midpoint. The same day, before this, a term tier
by GA ≥ 37 weeks and ≥ 2,500 g (Q24) was coded and then replaced.
Source: Fanaroff 12th ed. ch 96 p. 4, Table 96.1, "Maintenance Fluid (Water) Requirements During the First
Month of Life", rows "Birth Weight (g)" < 750 / 750–1000 / 1001–1500 / > 1500, columns Day 1–2 / Day 3–7 / Day
8–30; ch 96 p. 3: "for full-term and preterm infants … a starting point". Avery 11th ed. ch 20 p. 8, Table 20.1,
also by birth weight only (< 750 / 750–1000 / 1000–1500 / > 1500), with other numbers (> 1500 g: Day 1 60–80,
Day 2 80–120, Days 3–6 120–160, Day 7+ 150). Pp, 2026-11-20: "ลองเช็คอีกที มันใกล้ๆกับ term เอาตามน้ำหนัก
อ้างอิงตาม fanaroff and avery", then, of the options, "ตาม Avery/Fanaroff ทั้งตาราง", "Fanaroff Table 96.1", the
750–1,000 g row for 1,000 g ("แถว 750–1,000 g") and "ขอบล่างของช่วง" for the default. The birth-weight floor is
Pp's, 2026-09-24.

#### The joined band

`TARGETS.fluidBand(dol, wtG, bwG, ga)`: the lower of the two low ends to the higher of the two high ends (Pp, 2026-12-25,
Q39). CPG rows (`FLUID_CPG`), Thai CPG 2565 Table 5.1 (p. 26, PDF p. 46) and Table 5.2 (p. 27, PDF p. 47):

| CPG row | DOL 1 | 2 | 3 | 4 | 5 | 6–7 | 8 on |
|---|---|---|---|---|---|---|---|
| term | 40–60 | 50–70 | 60–80 | 60–100 | 100–140 | 140–170 | 140–160 |
| preterm > 1,500 g | 60–80 | 80–100 | 100–120 | 120–140 | 140–160 | 140–160 | 140–160 |
| preterm 1,000–1,500 g | 70–90 | 90–110 | 110–130 | 130–150 | 160–180 | 140–160 | 140–160 |
| preterm < 1,000 g | 80–100 | 100–120 | 120–140 | 140–160 | 160–180 | 140–160 | 140–160 |

Table 5.2's phase 2 is headed days 5–7, so DOL 5 is in both tables; 5.1's figure is used. Term is `_bornTerm`, as for
Ca, P and protein. 1,000 g itself is on Fanaroff's 750–1,000 g row and the CPG's 1,000–1,500 g row. The two sources do not
meet on DOL 3 in a term infant, or on DOL 5 at 1,500 g or less except under 750 g, so there the band is wide and colours less.

```rule
{"rule": "CR-TGT-FLUID", "kind": "target", "where": [{"file": "data.js", "line": 1040, "has": "fluid: (dol, wtG, bwG) => {"}, {"file": "data.js", "line": 1042, "has": "const row = w < 750 ? FLUID_BY_BW.under750 : w <= 1000 ? FLUID_BY_BW.from750to1000"}, {"file": "data.js", "line": 1002, "has": "from1001to1500: { d1to2: [60, 100],  d3to7: [80, 150],  d8plus: [120, 180] },"}, {"file": "calculator.jsx", "line": 2452, "has": "const tFluid = RT.TARGETS.fluid(dol, wtG, patient?.bw);"}, {"file": "calculator.jsx", "line": 1546, "has": "return r[0];"}]}
{"case": "749 g, DOL 1: < 750 g, 100–200", "side": "inside", "fn": "TARGETS.fluid", "args": [1, 749], "want": [100, 200]}
{"case": "750 g, DOL 1: 750–1,000 g, 80–150", "side": "outside", "fn": "TARGETS.fluid", "args": [1, 750], "want": [80, 150]}
{"case": "1,000 g, DOL 1: still 750–1,000 g", "side": "inside", "fn": "TARGETS.fluid", "args": [1, 1000], "want": [80, 150]}
{"case": "1,001 g, DOL 1: 1,001–1,500 g, 60–100", "side": "outside", "fn": "TARGETS.fluid", "args": [1, 1001], "want": [60, 100]}
{"case": "1,500 g, DOL 1: still 1,001–1,500 g", "side": "inside", "fn": "TARGETS.fluid", "args": [1, 1500], "want": [60, 100]}
{"case": "1,501 g, DOL 1: > 1,500 g, 60–80", "side": "outside", "fn": "TARGETS.fluid", "args": [1, 1501], "want": [60, 80]}
{"case": "term 3 kg, DOL 1: > 1,500 g, 60–80 (Jochum's term 40–60 until 2026-11-20)", "side": "inside", "fn": "TARGETS.fluid", "args": [1, 3000], "want": [60, 80]}
{"case": "900 g, DOL 2: Day 1–2, 80–150", "side": "inside", "fn": "TARGETS.fluid", "args": [2, 900], "want": [80, 150]}
{"case": "900 g, DOL 3: Day 3–7, 100–150", "side": "outside", "fn": "TARGETS.fluid", "args": [3, 900], "want": [100, 150]}
{"case": "900 g, DOL 7: Day 3–7", "side": "inside", "fn": "TARGETS.fluid", "args": [7, 900], "want": [100, 150]}
{"case": "900 g, DOL 8: Day 8–30, 120–180", "side": "outside", "fn": "TARGETS.fluid", "args": [8, 900], "want": [120, 180]}
{"case": "900 g, DOL 40: the Day 8–30 band stays", "fn": "TARGETS.fluid", "args": [40, 900], "want": [120, 180]}
{"case": "1,100 g now, born 1,600 g, DOL 5: held at the birth-weight row, 100–150", "side": "inside", "fn": "TARGETS.fluid", "args": [5, 1100, 1600], "want": [100, 150]}
{"case": "GA 34+0 or 38+0 at 2,600 g, DOL 1: the same row, no GA", "fn": "TARGETS.fluid", "args": [1, 2600, 2600], "want": [60, 80]}
{"case": "joined, term 3 kg, DOL 1: 40–60 with 60–80", "side": "inside", "fn": "TARGETS.fluidBand", "args": [1, 3000, 3000, 38], "want": [40, 80]}
{"case": "joined, GA 34, 3 kg, DOL 1: the preterm row, 60–80 in both", "side": "outside", "fn": "TARGETS.fluidBand", "args": [1, 3000, 3000, 34], "want": [60, 80]}
{"case": "joined, term, DOL 3: 60–80 with 100–150", "fn": "TARGETS.fluidBand", "args": [3, 3000, 3000, 38], "want": [60, 150]}
{"case": "joined, term, DOL 5: Table 5.1's 100–140", "fn": "TARGETS.fluidBand", "args": [5, 3000, 3000, 38], "want": [100, 150]}
{"case": "joined, term, DOL 6: phase 2, 140–170", "fn": "TARGETS.fluidBand", "args": [6, 3000, 3000, 38], "want": [100, 170]}
{"case": "joined, term, DOL 8", "fn": "TARGETS.fluidBand", "args": [8, 3000, 3000, 38], "want": [120, 180]}
{"case": "joined, 1,200 g, DOL 5: 80–150 with 160–180", "fn": "TARGETS.fluidBand", "args": [5, 1200, 1200, 29], "want": [80, 180]}
{"case": "joined, 1,500 g, DOL 5: still the 1,000–1,500 g row", "side": "inside", "fn": "TARGETS.fluidBand", "args": [5, 1500, 1500, 30], "want": [80, 180]}
{"case": "joined, 1,501 g, DOL 5: > 1,500 g", "side": "outside", "fn": "TARGETS.fluidBand", "args": [5, 1501, 1501, 30], "want": [100, 160]}
{"case": "joined, 999 g, DOL 1: 80–100 with 80–150", "side": "inside", "fn": "TARGETS.fluidBand", "args": [1, 999, 999, 27], "want": [80, 150]}
{"case": "joined, 1,000 g, DOL 1: 70–90 with 80–150", "side": "outside", "fn": "TARGETS.fluidBand", "args": [1, 1000, 1000, 27], "want": [70, 150]}
{"case": "joined, 900 g, DOL 5: 160–180 with 100–150", "fn": "TARGETS.fluidBand", "args": [5, 900, 900, 27], "want": [100, 180]}
{"case": "joined, 700 g, DOL 2: 100–120 inside 100–200", "fn": "TARGETS.fluidBand", "args": [2, 700, 700, 25], "want": [100, 200]}
{"case": "joined, 1,100 g now, born 1,600 g, DOL 5: held at birth weight", "fn": "TARGETS.fluidBand", "args": [5, 1100, 1600, 31], "want": [100, 160]}
{"case": "the default plan's band does not widen: term, DOL 1", "fn": "TARGETS.fluid", "args": [1, 3000, 3000], "want": [60, 80]}
{"case": "600 g, DOL 1: Step 1's plan starts at 100 mL/kg/d, the band's lower end (60 mL/d)", "infant": {"g": 600, "dol": 1}, "fluid": null, "expect": {"shows": "Plan 60 · Prescribed"}}
{"case": "3 kg, DOL 1: Step 1's plan starts at 60 mL/kg/d (180 mL/d)", "infant": {"g": 3000, "dol": 1}, "fluid": null, "expect": {"shows": "Plan 180 · Prescribed"}}
```

### CR-TGT-PROTEIN · protein band

PN, preterm: DOL 1 1.0–2.0, DOL 2 on 2.5–3.5 g/kg/d. PN, term (`_bornTerm`, as Ca and P): DOL 1 0–1.0, then 1.5–3.5.
DOL 1 is the early acute column of Moltu 2021 Table 2 (p. 283; `EARLY_ACUTE`; Pp, 2026-12-25, Q40); until then 1.5–2.5, term 1.5–3.5.
So a preterm start of 1.0–1.5 is green, below van Goudoever R 3.1's floor of 1.5, and a term start of 1.5–2 is amber.
Enteral: 3.5–4.0, term too. The ceiling is `CR-PROTEIN-MAX`.
Term (Pp, 2026-12-25, Q37): Thai CPG 2565 Table 2.1 (p. 8, PDF p. 28) and R 3.4 give 1.5–3.0, for parenteral amino
acid alone; the figure this band grades is TPN amino acid plus the counted feed, so she joined 3.0 with the 3.5
already in use. So TPN amino acid alone at 3.0–3.5 in a term infant stays green, above the CPG's "not over 3".
Source: ESPGHAN 2018, van Goudoever R 3.1 (day 1 at least 1.5) and R 3.2 (from day 2 2.5–3.5); the DOL-1
band of 1.5–2.5 until 2026-12-25 was van Goudoever's Table 3 (p. 2319) and the Thai CPG's Table 2.1 (PDF p. 32).
The trend graph's latest figure is red under 0.7 × the low end, and above only past 1.3 × the high end and 4.5 both. Day-1 starts in Avery Table 60.1 (2–3,
ch 60 p. 2) and Fanaroff ch 42 (2.5–3.0) show amber. Pp, 2026-11-20, Q14: "Q12-14 ok", kept as coded (ASPEN 2023 starts amino acid at no more than
3 g/kg/d). Enteral: Embleton R1 and Table 1.

```rule
{"rule": "CR-TGT-PROTEIN", "kind": "target", "where": [{"file": "data.js", "line": 840, "has": "if (dol <= 1) return _earlyAcute(wtG, bwG, ga).protein;"}, {"file": "data.js", "line": 841, "has": "if (_bornTerm(wtG, bwG, ga)) return [1.5, 3.5];"}, {"file": "data.js", "line": 968, "has": "protein: () => [3.5, 4.0],"}]}
{"case": "PN DOL 1", "side": "inside", "fn": "TPN_TARGETS.protein", "args": [1], "want": [1, 2]}
{"case": "PN DOL 2", "side": "outside", "fn": "TPN_TARGETS.protein", "args": [2], "want": [2.5, 3.5]}
{"case": "PN, GA 36, DOL 2: the preterm band", "side": "outside", "fn": "TPN_TARGETS.protein", "args": [2, 2600, 2600, 36], "want": [2.5, 3.5]}
{"case": "PN, GA 37, DOL 1: the term early acute band", "side": "inside", "fn": "TPN_TARGETS.protein", "args": [1, 3000, 3000, 37], "want": [0, 1]}
{"case": "PN, GA 37, DOL 2: the term band", "side": "outside", "fn": "TPN_TARGETS.protein", "args": [2, 3000, 3000, 37], "want": [1.5, 3.5]}
{"case": "PN, GA 37, DOL 10: the same", "side": "inside", "fn": "TPN_TARGETS.protein", "args": [10, 3000, 3000, 37], "want": [1.5, 3.5]}
{"case": "GA 38, 3 kg, amino acid 2 on DOL 5: in range", "infant": {"g": 3000, "dol": 5, "ga": 38}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 2}, "expect": {"shows": "Range1.5–3.5"}}
{"case": "enteral", "fn": "ENTERAL_TARGETS.protein", "args": [], "want": [3.5, 4]}
```

### CR-TGT-KCAL · energy band

PN, preterm: DOL 1–2 40–55, DOL 3–7 70–100, DOL 8 on 90–120 kcal/kg/d. PN, term (`_bornTerm`): 15–40, 45–70, 75–85. Enteral 115–140. Above the band
is amber at any figure, never red, on the tile and the trend graph (Pp, 2026-12-25, Q38). Below it the tile is amber too;
the trend graph's latest figure still turns red under 0.7 × the low end. Until then above 160 was critical with a reason (`CR-KCAL-MAX`,
`KCAL_HARD_HI`, both gone): an enteral ceiling, ESPGHAN 2022, Embleton R2, p. 251, which the Reference page still prints.
Source: ESPGHAN 2018, Joosten R 2.4 (day 1 at least 45–55, a floor for day 1 only) and R 2.6 (VLBW
90–120); Moltu 2021 Table 2 (p. 283): preterm PN 40–55, 60–80, 90–120 by phase. DOL 3–7 at 70–100 is the
unit's own: Moltu gives 60–80 and Avery Table 60.1 60–80 by weight (ch 60 p. 2–3); the TPN team kept 70–100
on 2026-10-25, in writing beside Moltu's 60–80. The same sheet asked about term infants' own rows, energy 75–85
included, and the team left that box blank; it did not ask about DOL 1–2. Pp kept all of it as coded on 2026-11-20 (Q13: "Q12-14 ok").
Since 2026-12-25 (Pp, Q40) DOL 1–2 is Moltu's early acute column (`EARLY_ACUTE`; 45–55 until then), and a term infant has
Moltu's own parenteral columns: 45–70 late acute, 75–85 recovery. Joosten Table 2 (p. 2311) gives 0–1 year 45–50 acute,
60–65 stable, 75–85 recovery, so on DOL 1–2 the two guidelines differ. The band is for parenteral energy and the tile counts the
feed too: a term infant past DOL 7 on part feeds shows amber from 86 until Full EN moves the band to 115–140. Enteral: Embleton R1, 115–140.

```rule
{"rule": "CR-TGT-KCAL", "kind": "target", "where": [{"file": "data.js", "line": 855, "has": "if (dol <= 7) return [70, 100];    // Intermediate"}, {"file": "data.js", "line": 971, "has": "kcal: () => [115, 140],"}]}
{"case": "PN DOL 2", "side": "inside", "fn": "TPN_TARGETS.kcal", "args": [2], "want": [40, 55]}
{"case": "PN, GA 38, DOL 2: the term early acute band", "side": "inside", "fn": "TPN_TARGETS.kcal", "args": [2, 3000, 3000, 38], "want": [15, 40]}
{"case": "PN, GA 38, DOL 3", "side": "outside", "fn": "TPN_TARGETS.kcal", "args": [3, 3000, 3000, 38], "want": [45, 70]}
{"case": "PN, GA 38, DOL 8", "side": "outside", "fn": "TPN_TARGETS.kcal", "args": [8, 3000, 3000, 38], "want": [75, 85]}
{"case": "PN, GA 36, DOL 8: the preterm band", "side": "outside", "fn": "TPN_TARGETS.kcal", "args": [8, 2600, 2600, 36], "want": [90, 120]}
{"case": "PN DOL 3", "side": "outside", "fn": "TPN_TARGETS.kcal", "args": [3], "want": [70, 100]}
{"case": "PN DOL 7", "side": "inside", "fn": "TPN_TARGETS.kcal", "args": [7], "want": [70, 100]}
{"case": "PN DOL 8", "side": "outside", "fn": "TPN_TARGETS.kcal", "args": [8], "want": [90, 120]}
{"case": "enteral", "fn": "ENTERAL_TARGETS.kcal", "args": [], "want": [115, 140]}
{"case": "161 kcal/kg/d (Hi-Q LBW 24, 25.2 mL × 8): amber, no red line (critical until 2026-12-25)", "side": "outside", "infant": {"g": 1000}, "fluid": 200, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 25.2, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Energy critically out of range", "shows": "Energy (total)High161 kcal/kg/d"}}
{"case": "163 kcal/kg/d on breast milk (3 kg, 91 mL × 8), protein in range: Submit asks for no reason", "side": "outside", "infant": {"g": 3000, "ga": 38}, "fluid": 245, "feed": "BM_20", "order": {"Volume(mL/feed)": 91, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"no_alert": "Energy critically out of range", "submit": "no_reason", "shows": "Energy (total)High163 kcal/kg/d"}}
```

### CR-TGT-LIPID · lipid band

PN: DOL 1 1.0–2.0, DOL 2 on 1.0–4.0 g/kg/d. Enteral fat 4.8–8.1. The IV ceiling is `CR-LIPID-IV-MAX`.
Until 2026-11-20 DOL 1 was 0.5–1.0, so a day-1 start of 1.5–2 showed amber and 0.5 did not.
Source: Pp, 2026-11-20, Q15: of the options she chose "1.0–2.0 g/kg/d". ESPGHAN 2018, Lapillonne R 4.2–4.3:
start no later than day 2, at most 4, and no starting dose; SMOF needs 1 g/kg/d for the minimum linoleic
acid, pure soybean 0.5 (Lapillonne p. 2327). Alburaki 2021 RCT (PMID 32798567) started at 2 with less weight
loss and EUGR; ASPEN 2023 advances daily to 3 g/kg/d. No source gave 0.5–1.0 as a day-1 dose: Koletzko
2005's 0.5–1 is a daily step, Avery ch 60 p. 8 starts at 2 and Fanaroff ch 42 p. 10 at 3. The Reference
page's "Start (Day 1–2)" reads 1–2 (`ESPGHAN_TARGETS.pn.lipid.start` and this band). Enteral: Embleton Table 1.

```rule
{"rule": "CR-TGT-LIPID", "kind": "target", "where": [{"file": "data.js", "line": 865, "has": "if (dol <= 1) return [1.0, 2.0];  // Day 1: start 1–2 g/kg"}, {"file": "data.js", "line": 974, "has": "lipid: () => [4.8, 8.1],"}]}
{"case": "PN DOL 1: 1–2 (0.5–1 until 2026-11-20)", "side": "inside", "fn": "TPN_TARGETS.lipid", "args": [1], "want": [1, 2]}
{"case": "the general table agrees on DOL 1", "fn": "TARGETS.lipid", "args": [1], "want": [1, 2]}
{"case": "DOL 1, 1 kg, lipid 1.5 g/kg/d: no lipid line", "side": "inside", "infant": {"g": 1000, "dol": 1}, "route": "Central", "fluid": 80, "order": {"Volume(mL/day)": 70, "Dextrose final": 10, "10% Amino acid": 2, "20% lipid": 1.5}, "expect": {"no_alert": "Lipid off target"}}
{"case": "DOL 1, 1 kg, lipid 0.5 g/kg/d: an amber tile since 2026-11-20, no line since 2026-12-18", "side": "outside", "infant": {"g": 1000, "dol": 1}, "route": "Central", "fluid": 80, "order": {"Volume(mL/day)": 70, "Dextrose final": 10, "10% Amino acid": 2, "20% lipid": 0.5}, "expect": {"no_alert": "Lipid off target", "shows": "Lipid (total)Low0.5 g/kg/d"}}
{"case": "PN DOL 2", "side": "outside", "fn": "TPN_TARGETS.lipid", "args": [2], "want": [1, 4]}
{"case": "enteral", "fn": "ENTERAL_TARGETS.lipid", "args": [], "want": [4.8, 8.1]}
```

### CR-TGT-NA · sodium band

PN, mEq/kg/d: DOL 1–2 0–2; DOL 3 0–5 at 1,500 g or less, 0–3 above; DOL 4–7 2–5; DOL 8 on 3–5. On the
term row: DOL 3 0–2, DOL 4–5 1–3, DOL 6 on 2–3 (Jochum's term rows on DOL 3–7 since 2026-11-20: Pp, of the
options, "ใช้แถว term"). 1,500 g itself is on the ≤ 1,500 g row since 2026-11-20 (it read as > 1,500 g). The term row goes to an infant at PMA 37 weeks or more on the day of the order (GA at birth
+ DOL − 1, `pmaShort`) who is more than 1,500 g; with no GA recorded, to 2,500 g or more (NeoFeed's old
fluid term). So a term-born infant is term from DOL 8, an ex-preterm moves to it at PMA 37 weeks, and one of
1,500 g or less stays on the preterm row. Weights are the fluid tier's (held at birth weight). Until
2026-11-20 DOL 8 on was 2–5 for every infant. Enteral 3.0–5.0.
Source: Jochum Tables 1–3 (TPN team, 2026-10-25); Thai CPG PDF p. 56–57 repeats them. A term infant has
Jochum's term rows from DOL 3 (Table 1 term D3 0–2, D4–5 1–3; Table 2 term 2–3; Q25). From DOL 8, Table 3 (stable growth, p. 2349): term 2–3, preterm > 1,500 g
3–5, preterm < 1,500 g 3–5 (7): Pp, 2026-11-20, Q5, "แยกตาม Table 3". Term by PMA and weight: Pp, the
same day, Q23: "ใช้ GA", then "ดู PMA ด้วย", and of the options she chose "PMA ≥ 37 wk และ ≥ 1,500 g", made
"ต้องเกิน 1,500 g" the same day (Q26).
Enteral: Embleton Table 1.

```rule
{"rule": "CR-TGT-NA", "kind": "target", "where": [{"file": "data.js", "line": 880, "has": "na: (dol, wtG, bwG, ga) => {"}, {"file": "data.js", "line": 889, "has": "return _jochumTerm(dol, wtG, bwG, ga) ? [2, 3] : [3, 5];"}, {"file": "data.js", "line": 799, "has": "return gaTotalDays(pmaShort(Number(ga), dol)) >= PRETERM_GA_WK * 7 && !_jochumUnder1500(wtG, bwG);"}, {"file": "data.js", "line": 784, "has": "return w > 0 && w <= 1500;"}, {"file": "data.js", "line": 884, "has": "if (dol <= 7 && _jochumTerm(dol, wtG, bwG, ga)) return dol === 3 ? [0, 2] : dol <= 5 ? [1, 3] : [2, 3];"}, {"file": "data.js", "line": 802, "has": "return w >= 2500;"}, {"file": "calculator.jsx", "line": 2461, "has": "const tNa    = T.na(dol, wtG, patient?.bw, patient?.ga);"}, {"file": "data.js", "line": 977, "has": "na: () => [3.0, 5.0],"}]}
{"case": "DOL 2", "side": "inside", "fn": "TPN_TARGETS.na", "args": [2, 1200], "want": [0, 2]}
{"case": "DOL 3, 1,499 g", "side": "outside", "fn": "TPN_TARGETS.na", "args": [3, 1499], "want": [0, 5]}
{"case": "DOL 3, 1,500 g: the ≤ 1,500 g row, 0–5 (0–3 until 2026-11-20)", "side": "inside", "fn": "TPN_TARGETS.na", "args": [3, 1500], "want": [0, 5]}
{"case": "DOL 3, 1,501 g", "side": "outside", "fn": "TPN_TARGETS.na", "args": [3, 1501], "want": [0, 3]}
{"case": "DOL 3, 1,400 g now, born 1,600 g: the 1,500 g row", "side": "inside", "fn": "TPN_TARGETS.na", "args": [3, 1400, 1600], "want": [0, 3]}
{"case": "DOL 4", "side": "outside", "fn": "TPN_TARGETS.na", "args": [4, 1200], "want": [2, 5]}
{"case": "no GA, DOL 7, 3 kg: the term row, 2–3 (2–5 until 2026-11-20)", "side": "inside", "fn": "TPN_TARGETS.na", "args": [7, 3000], "want": [2, 3]}
{"case": "GA 39+0, 3 kg, DOL 3: term 0–2", "side": "outside", "fn": "TPN_TARGETS.na", "args": [3, 3000, 3000, 39], "want": [0, 2]}
{"case": "GA 39+0, 3 kg, DOL 4: term 1–3", "side": "outside", "fn": "TPN_TARGETS.na", "args": [4, 3000, 3000, 39], "want": [1, 3]}
{"case": "GA 39+0, 3 kg, DOL 5: term 1–3", "side": "inside", "fn": "TPN_TARGETS.na", "args": [5, 3000, 3000, 39], "want": [1, 3]}
{"case": "GA 39+0, 3 kg, DOL 6: term 2–3", "side": "outside", "fn": "TPN_TARGETS.na", "args": [6, 3000, 3000, 39], "want": [2, 3]}
{"case": "GA 34+0, 2 kg, DOL 4: preterm 2–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [4, 2000, 2000, 34], "want": [2, 5]}
{"case": "DOL 8, 1,200 g: 3–5 (2–5 until 2026-11-20)", "side": "outside", "fn": "TPN_TARGETS.na", "args": [8, 1200], "want": [3, 5]}
{"case": "no GA, DOL 8, 2,499 g: preterm, 3–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [8, 2499], "want": [3, 5]}
{"case": "no GA, DOL 8, 2,500 g: term, 2–3", "side": "outside", "fn": "TPN_TARGETS.na", "args": [8, 2500], "want": [2, 3]}
{"case": "no GA, DOL 10, 2,400 g now, born 2,600 g: held at the term row", "side": "inside", "fn": "TPN_TARGETS.na", "args": [10, 2400, 2600], "want": [2, 3]}
{"case": "GA 34+0, born 2,600 g, DOL 10 (PMA 35+2): preterm, 3–5 (Vera's case)", "side": "inside", "fn": "TPN_TARGETS.na", "args": [10, 2600, 2600, 34], "want": [3, 5]}
{"case": "GA 38+0, 3 kg, DOL 10: term, 2–3", "side": "outside", "fn": "TPN_TARGETS.na", "args": [10, 3000, 3000, 38], "want": [2, 3]}
{"case": "GA 38+0, SGA 2,300 g, DOL 10: term by PMA, 2–3 (the weight tier alone read it preterm)", "side": "outside", "fn": "TPN_TARGETS.na", "args": [10, 2300, 2300, 38], "want": [2, 3]}
{"case": "GA 28+0, 1,600 g, DOL 63 (PMA 36+6): preterm, 3–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [63, 1600, 1000, 28], "want": [3, 5]}
{"case": "GA 28+0, 1,600 g, DOL 64 (PMA 37+0): the term row, 2–3", "side": "outside", "fn": "TPN_TARGETS.na", "args": [64, 1600, 1000, 28], "want": [2, 3]}
{"case": "GA 28+0, 1,400 g, DOL 64 (PMA 37+0) but under 1,500 g: preterm, 3–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [64, 1400, 1000, 28], "want": [3, 5]}
{"case": "GA 38+0, 1,400 g, DOL 10: under 1,500 g, preterm row 3–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [10, 1400, 1400, 38], "want": [3, 5]}
{"case": "GA 39+0, 3 kg, DOL 7: Table 2's term row, 2–3", "side": "inside", "fn": "TPN_TARGETS.na", "args": [7, 3000, 3000, 39], "want": [2, 3]}
{"case": "GA 34+0, born 2,600 g, DOL 10: the front sheet prints Na 3–5, not 2–3", "side": "inside", "infant": {"g": 2600, "ga": 34}, "route": "Central", "order": {"Volume(mL/day)": 390, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Na 3–5 mEq/kg/day"}}
{"case": "GA 38+0, 3 kg, DOL 10: the front sheet prints Na 2–3", "side": "outside", "infant": {"g": 3000, "ga": 38}, "route": "Central", "order": {"Volume(mL/day)": 450, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Na 2–3 mEq/kg/day"}}
{"case": "DOL 10, no weight known: preterm, 3–5", "fn": "TPN_TARGETS.na", "args": [10, 0], "want": [3, 5]}
{"case": "the general table agrees", "fn": "TARGETS.na", "args": [8, 3000], "want": [2, 3]}
{"case": "no GA, 3 kg, DOL 10: the front sheet prints Na 2–3", "side": "inside", "infant": {"g": 3000}, "route": "Central", "order": {"Volume(mL/day)": 450, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Na 2–3 mEq/kg/day"}}
{"case": "1.2 kg, DOL 10: the front sheet prints Na 3–5", "side": "inside", "infant": {"g": 1200}, "route": "Central", "order": {"Volume(mL/day)": 180, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "Na 3–5 mEq/kg/day"}}
{"case": "enteral", "fn": "ENTERAL_TARGETS.na", "args": [], "want": [3, 5]}
```

### CR-TGT-K · potassium band

PN, mEq/kg/d: DOL 1–3 0–3; DOL 4–5 2–3; DOL 6–7 1–3 (Jochum's term rows are the same on these days);
DOL 8 on 1.5–3 on the term row, else 2–5 at 1,500 g or less and 1–3 above. The term row and the weights as `CR-TGT-NA` (PMA 37 weeks or more at more than
1,500 g; with no GA, 2,500 g or more). Until 2026-11-20 DOL 8 on was 2–3 at or above 1,500 g. Enteral 2.3–4.6.
The IV ceiling is `CR-K-IV-MAX`.
Source: Jochum 2018 Tables 1–3 (TPN team, 2026-10-25); to DOL 7 Jochum's term K rows equal the preterm ones. From
DOL 8, Table 3 (p. 2349): term 1.5–3, preterm > 1,500 g 1–3, preterm < 1,500 g 2–5: Pp, 2026-11-20, Q5,
"แยกตาม Table 3"; the term row by PMA and weight, Q23.

```rule
{"rule": "CR-TGT-K", "kind": "target", "where": [{"file": "data.js", "line": 891, "has": "k: (dol, wtG, bwG, ga) => {"}, {"file": "data.js", "line": 897, "has": "if (_jochumTerm(dol, wtG, bwG, ga)) return [1.5, 3];"}, {"file": "data.js", "line": 898, "has": "return _jochumUnder1500(wtG, bwG) ? [2, 5] : [1, 3];"}, {"file": "calculator.jsx", "line": 2462, "has": "const tK     = T.k(dol, wtG, patient?.bw, patient?.ga);"}, {"file": "data.js", "line": 980, "has": "k: () => [2.3, 4.6],"}]}
{"case": "DOL 3", "side": "inside", "fn": "TPN_TARGETS.k", "args": [3, 1200], "want": [0, 3]}
{"case": "DOL 4", "side": "outside", "fn": "TPN_TARGETS.k", "args": [4, 1200], "want": [2, 3]}
{"case": "DOL 6", "side": "outside", "fn": "TPN_TARGETS.k", "args": [6, 1200], "want": [1, 3]}
{"case": "DOL 8, 1,499 g", "side": "inside", "fn": "TPN_TARGETS.k", "args": [8, 1499], "want": [2, 5]}
{"case": "DOL 8, 1,500 g: the ≤ 1,500 g row, 2–5 (2–3 until 2026-11-20)", "side": "inside", "fn": "TPN_TARGETS.k", "args": [8, 1500], "want": [2, 5]}
{"case": "DOL 8, 1,501 g: 1–3", "side": "outside", "fn": "TPN_TARGETS.k", "args": [8, 1501], "want": [1, 3]}
{"case": "GA 38+0, 1,500 g, DOL 10: not term, the ≤ 1,500 g row 2–5 (Pp: \"ต้องเกิน 1,500 g\")", "side": "inside", "fn": "TPN_TARGETS.k", "args": [10, 1500, 1500, 38], "want": [2, 5]}
{"case": "GA 38+0, 1,501 g, DOL 10: term, 1.5–3", "side": "outside", "fn": "TPN_TARGETS.k", "args": [10, 1501, 1501, 38], "want": [1.5, 3]}
{"case": "GA 38+0, 1,500 g, DOL 10: Na on the preterm row 3–5", "side": "inside", "fn": "TPN_TARGETS.na", "args": [10, 1500, 1500, 38], "want": [3, 5]}
{"case": "no GA, DOL 8, 2,499 g: preterm, 1–3", "side": "inside", "fn": "TPN_TARGETS.k", "args": [8, 2499], "want": [1, 3]}
{"case": "no GA, DOL 8, 2,500 g: term, 1.5–3", "side": "outside", "fn": "TPN_TARGETS.k", "args": [8, 2500], "want": [1.5, 3]}
{"case": "GA 34+0, born 2,600 g, DOL 10: preterm, 1–3", "side": "inside", "fn": "TPN_TARGETS.k", "args": [10, 2600, 2600, 34], "want": [1, 3]}
{"case": "GA 38+0, SGA 2,300 g, DOL 10: term by PMA, 1.5–3", "side": "outside", "fn": "TPN_TARGETS.k", "args": [10, 2300, 2300, 38], "want": [1.5, 3]}
{"case": "GA 38+0, SGA 2,300 g, DOL 10: the front sheet prints K⁺ 1.5–3", "side": "outside", "infant": {"g": 2300, "ga": 38}, "route": "Central", "order": {"Volume(mL/day)": 345, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "K⁺ 1.5–3 mEq/kg/day"}}
{"case": "GA 28+0, 1,600 g, DOL 64 (PMA 37+0): the term row, 1.5–3", "side": "outside", "fn": "TPN_TARGETS.k", "args": [64, 1600, 1000, 28], "want": [1.5, 3]}
{"case": "GA 28+0, 1,400 g, DOL 64 (PMA 37+0) but under 1,500 g: 2–5", "side": "inside", "fn": "TPN_TARGETS.k", "args": [64, 1400, 1000, 28], "want": [2, 5]}
{"case": "GA 34+0, born 2,600 g, DOL 10: the front sheet prints K⁺ 1–3", "side": "inside", "infant": {"g": 2600, "ga": 34}, "route": "Central", "order": {"Volume(mL/day)": 390, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "K⁺ 1–3 mEq/kg/day"}}
{"case": "DOL 7, term 3 kg: the preterm row, 1–3", "side": "inside", "fn": "TPN_TARGETS.k", "args": [7, 3000], "want": [1, 3]}
{"case": "DOL 10, 1,400 g now, born 1,600 g: held at the 1,500 g row", "side": "inside", "fn": "TPN_TARGETS.k", "args": [10, 1400, 1600], "want": [1, 3]}
{"case": "no GA, 3 kg, DOL 10: the front sheet prints K⁺ 1.5–3", "side": "inside", "infant": {"g": 3000}, "route": "Central", "order": {"Volume(mL/day)": 450, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "K⁺ 1.5–3 mEq/kg/day"}}
{"case": "2 kg, DOL 10: the front sheet prints K⁺ 1–3", "side": "inside", "infant": {"g": 2000}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"prints": "K⁺ 1–3 mEq/kg/day"}}
{"case": "enteral", "fn": "ENTERAL_TARGETS.k", "args": [], "want": [2.3, 4.6]}
```

### CR-TGT-CA · calcium band

Elemental mg/kg/d. PN: DOL 1–7 32–80, DOL 8 on 64–140; **term 30–60 on every day** since 2026-12-25. Enteral 120–200.
Term is GA at birth 37 weeks or more and more than 1,500 g (`_bornTerm`); with no GA, birth weight 2,500 g or more
(today's weight when none is recorded). Not PMA, as Na and K (`CR-TGT-NA`): an ex-preterm keeps the preterm rows (Q34). Until then a term infant at the guideline's own maximum (Ca 60, P 40) read Low
on both tiles from DOL 8.
Source: ESPGHAN 2018, Mihatsch: first days 0.8–2.0 mmol/kg, growing 1.6–3.5 mmol/kg,
× 40; birth to 6 months 0.8–1.5 mmol/kg (30–60 mg), for the term row: Pp, 2026-12-25, Q30. Mihatsch does not say when "the first days" end; the TPN team set DOL 7 (2026-10-25). Enteral:
ESPGHAN 2022, 3.0–5.0 mmol/kg.

```rule
{"rule": "CR-TGT-CA", "kind": "target", "coded": {"FIRST_DAYS_LAST_DOL": 7}, "where": [{"file": "data.js", "line": 767, "has": "const FIRST_DAYS_LAST_DOL = 7;"}, {"file": "data.js", "line": 1110, "has": "if (isEnteral) return [120, 200];"}]}
{"case": "PN DOL 7", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [7], "want": [32, 80]}
{"case": "PN DOL 8", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [8], "want": [64, 140]}
{"case": "enteral", "fn": "TARGETS.ca", "args": [8, true], "want": [120, 200]}
{"case": "GA 39+0, 3 kg, DOL 3: term, 30–60", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [3, 3000, 3000, 39], "want": [30, 60]}
{"case": "GA 39+0, 3 kg, DOL 10: term, 30–60 (64–140 until 2026-12-25)", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [10, 3000, 3000, 39], "want": [30, 60]}
{"case": "GA 34+0, born 2,600 g, DOL 10: preterm, 64–140", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [10, 2600, 2600, 34], "want": [64, 140]}
{"case": "GA 28+0, 1,600 g, DOL 63 (PMA 36+6): preterm", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [63, 1600, 1000, 28], "want": [64, 140]}
{"case": "GA 28+0, 1,600 g, DOL 64 (PMA 37+0): still preterm, by GA at birth", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [64, 1600, 1000, 28], "want": [64, 140]}
{"case": "GA 37+0, 2,600 g, DOL 1: term", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [1, 2600, 2600, 37], "want": [30, 60]}
{"case": "GA 36+6, 2,600 g, DOL 10: preterm", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [10, 2600, 2600, 36.6], "want": [64, 140]}
{"case": "no GA, born 1,000 g, now 2,600 g: preterm", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [90, 2600, 1000], "want": [64, 140]}
{"case": "GA 38+0, 1,500 g, DOL 10: not above 1,500 g, preterm", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [10, 1500, 1500, 38], "want": [64, 140]}
{"case": "no GA, 2,500 g, DOL 10: term", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [10, 2500], "want": [30, 60]}
{"case": "no GA, 2,499 g, DOL 10: preterm", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [10, 2499], "want": [64, 140]}
{"case": "term on full feeds: the enteral band", "side": "inside", "fn": "TARGETS.ca", "args": [10, true, 3000, 3000, 39], "want": [120, 200]}
{"case": "GA 39+0, 3 kg, DOL 10, Ca 60 / P 40.3: the sheet prints the term bands", "side": "outside", "infant": {"g": 3000, "ga": 39}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 60, "Glycophos": 2.6}, "expect": {"prints": ["Ca 30–60 mg/kg/day (Ca:P 1–1.7:1 mass)", "P 20–40 mg/kg/day"], "shows": "Range30–60", "hides": "CalciumLow"}}
{"case": "GA 38+0, born 1,400 g, now 1,500 g, DOL 20: still preterm (Q35)", "side": "inside", "fn": "TPN_TARGETS.ca", "args": [20, 1500, 1400, 38], "want": [64, 140]}
{"case": "the same infant at 1,501 g: term, the change Pp kept (Q35)", "side": "outside", "fn": "TPN_TARGETS.ca", "args": [20, 1501, 1400, 38], "want": [30, 60]}
```

### CR-TGT-P · phosphorus band

mg/kg/d. PN: DOL 1–7 31–62, DOL 8 on 50–108; term (as `CR-TGT-CA`) 20–40 on every day since 2026-12-25. Enteral 70–115.
Source: Mihatsch 2018: first days 1.0–2.0 mmol/kg, growing premature 1.6–3.5 mmol/kg, × 31 (corrected from
46–62 on 2026-08-27); birth to 6 months 0.7–1.3 mmol/kg (20–40 mg), for the term row: Pp, 2026-12-25, Q30. Enteral: ESPGHAN 2022, 2.2–3.7 mmol/kg. The enteral lower bound: Q28.

```rule
{"rule": "CR-TGT-P", "kind": "target", "where": [{"file": "data.js", "line": 921, "has": "return [50, 108];                          // Growing: 1.6–3.5 mmol×31"}, {"file": "data.js", "line": 1119, "has": "if (isEnteral) return [70, 115];"}]}
{"case": "PN DOL 7", "side": "inside", "fn": "TPN_TARGETS.p", "args": [7], "want": [31, 62]}
{"case": "PN DOL 8", "side": "outside", "fn": "TPN_TARGETS.p", "args": [8], "want": [50, 108]}
{"case": "enteral", "fn": "TARGETS.p", "args": [8, true], "want": [70, 115]}
{"case": "GA 39+0, 3 kg, DOL 3: term, 20–40", "side": "outside", "fn": "TPN_TARGETS.p", "args": [3, 3000, 3000, 39], "want": [20, 40]}
{"case": "GA 39+0, 3 kg, DOL 10: term, 20–40", "side": "outside", "fn": "TPN_TARGETS.p", "args": [10, 3000, 3000, 39], "want": [20, 40]}
{"case": "GA 34+0, born 2,600 g, DOL 10: preterm", "side": "inside", "fn": "TPN_TARGETS.p", "args": [10, 2600, 2600, 34], "want": [50, 108]}
```

### CR-TGT-MG · magnesium band

Elemental mg/kg/d: DOL 1–7 2.5–5, DOL 8 on 5–7.5; term (as `CR-TGT-CA`) 2.4–5 on every day since 2026-12-25. Parenteral only; feeds carry no Mg in `EN_DB`. Graded
on the dose in mg to 2 decimals, the figure the box shows. Until 2026-10-28 it was 0.2–0.4 / 0.4–0.6 mEq;
an order of 0.2 mEq (2.43 mg) now reads just under the first-days band. Below 1 mg/kg/d the line is
critical instead (`CR-MG-MEQ-HABIT`).
Source: Mihatsch 2018, the mg column: first days 0.1–0.2 mmol/kg (2.5–5 mg), growing 0.2–0.3 mmol/kg
(5–7.5 mg); birth to 6 months 0.1–0.2 mmol/kg (2.4–5 mg), for the term row: Pp, 2026-12-25, Q30. TPN team, 2026-09-28 and 2026-10-28: Mg in mg/kg/d; Pp, 2026-10-28: the guideline's round mg
figures, chips 2.5 / 5 / 7.5.

```rule
{"rule": "CR-TGT-MG", "kind": "target", "where": [{"file": "data.js", "line": 1125, "has": "mg: (dol, wtG, bwG, ga) => TPN_TARGETS.mg(dol, wtG, bwG, ga),"}, {"file": "calculator.jsx", "line": 2496, "has": "const tMg = RT.TARGETS.mg(dol, wtG, patient?.bw, patient?.ga);"}]}
{"case": "DOL 7", "side": "inside", "fn": "TARGETS.mg", "args": [7], "want": [2.5, 5]}
{"case": "DOL 8", "side": "outside", "fn": "TARGETS.mg", "args": [8], "want": [5, 7.5]}
{"case": "GA 39+0, 3 kg, DOL 3: term, 2.4–5", "side": "outside", "fn": "TARGETS.mg", "args": [3, 3000, 3000, 39], "want": [2.4, 5]}
{"case": "GA 39+0, 3 kg, DOL 10: term, 2.4–5", "side": "outside", "fn": "TARGETS.mg", "args": [10, 3000, 3000, 39], "want": [2.4, 5]}
{"case": "GA 34+0, born 2,600 g, DOL 10: preterm", "side": "inside", "fn": "TARGETS.mg", "args": [10, 2600, 2600, 34], "want": [5, 7.5]}
{"case": "GA 39+0, 3 kg, DOL 10, MgSO₄ 4 mg/kg/d: in the term band on the tile and the sheet", "side": "outside", "infant": {"g": 3000, "ga": 39}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "MgSO₄": 4}, "expect": {"hides": "MagnesiumLow", "prints": "Mg 2.4–5 mg/kg/day"}}
```

### CR-TGT-CAP · Ca:P mass ratio

Mass ratio. Preterm: DOL 1–7 1.0–1.3, DOL 8 on **1.25–1.85**. Term (as `CR-TGT-CA`): **1.0–1.7 on every day**. Both since
2026-12-25; until then every infant had 1.0–1.3, then 1.0–1.7. What is graded is the same for both: DOL 1–7 (`FIRST_DAYS_LAST_DOL`), graded on the TPN bag's own Ca and P only, not the
feed or an oral supplement (Pp, 2026-11-20: "คิดจาก TPN อย่างเดียว"; R 8.12 is a parenteral figure). The Step 4
tile reads "Ca:P ratio (TPN)" and shows the bag's ratio, amber outside the band (its line, "Ca:P ratio (TPN) off
target", went on 2026-12-18); Step 6's total tile is shown but not graded;
the printed Step 6 table puts "(target 1–1.3:1, DOL 1–7 TPN only)" on its TPN row, and the Ca row still
prints "(Ca:P 1–1.3:1 mass)". A bag with Ca and no P, beside P from a feed or oral, is amber; with no P from
any source it is critical (`CR-CAP-NO-P`). DOL 8 on: on bag + counted feed (with an oral supplement
ordered, on the total with oral), as before. Until 2026-11-20 it was 1.0–1.7 from day 1, on bag + feed.
Ca with no P is `CR-CAP-NO-P` (amber on DOL 1–3). Graded with float noise stripped (`D.caPStatus(ratio, dol)`, `toPrecision(12)`, as K⁺
in the bag is): Ca 52.7 mg/kg with P 31 mg/kg is 1.7 on paper and computes as 1.7000000000000002, which
until 2026-11-18 graded High beside a printed "1.7:1" and a range "1–1.7". Pp, 2026-11-18, Q6: "Ca:P ที่
เท่ากับ 1.7", so 1.7 itself is in range. A real decimal stays: 1.71 is above a term infant's 1.7.
The same noise is stripped at 1.3: 1.3000000000000003 on DOL 7 is in range.
Source: Pp, 2026-11-20, Q7: of the options she chose "แคบลงช่วง DOL 1–7". Mihatsch 2018 R 8.12 (p. 2363):
in early PN "a molar Ca:P ratio below 1 (0.8–1.0)", which is 1.0–1.3 by mass (molar × 40.08 ÷ 30.97 =
× 1.294); Thai CPG PDF p. 61: early preterm PN 1–1.3 by mass, 1.7 later. From DOL 8 the band is the unit's
own (TPN team, 2026-10-25, 1.0–1.7; Pp, 2026-12-25, Q31 and Q33, 1.25–1.85, asked for a colour that follows the guideline: 1.25 takes in
the PN bands' own ends paired, Ca 64 / P 50 = 1.28 and Ca 140 / P 108 = 1.296, and 1.85 Enfalac Premature's 1.82). Term 1.0–1.7: Q30, R 8.12 being for preterm infants: Mihatsch gives no range there, only molar "around 1.3 (mass ratio around 1.7)",
quoted from previous recommendations (p. 2363), and Avery ch 60 p. 6: 1.7:1 by weight likely optimal.
Until 2026-11-20 the code's comment and the amber line cited "ESPGHAN molar 0.8–1.3", which the guideline
does not say.

```rule
{"rule": "CR-TGT-CAP", "kind": "target", "coded": {"FIRST_DAYS_LAST_DOL": 7}, "where": [{"file": "data.js", "line": 1141, "has": "return (!dol || dol <= FIRST_DAYS_LAST_DOL) ? [1.0, 1.3] : [1.25, 1.85];"}, {"file": "data.js", "line": 1140, "has": "if (_bornTerm(wtG, bwG, ga)) return [1.0, 1.7];"}, {"file": "calculator.jsx", "line": 2553, "has": "const sCaP = caPTpnOnly ? caPTpnStatus : D.caPStatus(calc.caP, dol, wtG, patient?.bw, patient?.ga);"}, {"file": "calculator.jsx", "line": 2562, "has": "const sTotCaP = caPTpnOnly ? (caPNoPCrit ? \"crit\" : caPNoPAnywhere ? \"warn\" : \"empty\") : D.caPStatus(mineral.totCaP, dol, wtG, patient?.bw, patient?.ga);"}, {"file": "data.js", "line": 1644, "has": "function caPStatus(ratio, dol, wtG, bwG, ga) {"}]}
{"case": "Ca 52.6 / P 31 = 1.697: in range", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 52.6, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target"}}
{"case": "Ca 57.7 / P 31 = 1.86: amber (1.71 until 2026-12-25)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 57.7, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target", "shows": "Ca:P ratioHigh1.86:1 (mass)"}}
{"case": "preterm, Ca 52.7 / P 31 = 1.7: in range", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 52.7, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target", "shows": "1.7:1 (mass)", "hides": "Ca:P ratioHigh", "prints": "(Ca:P 1.25–1.85:1 mass)"}}
{"case": "term, DOL 10: 1.7000000000000002 is 1.7", "side": "inside", "fn": "caPStatus", "args": [1.7000000000000002, 10, 3000, 3000, 39], "want": "ok"}
{"case": "term, DOL 10: 1.71 is above 1.7", "side": "outside", "fn": "caPStatus", "args": [1.71, 10, 3000, 3000, 39], "want": "warn"}
{"case": "preterm, DOL 10: 1.85 is in range", "side": "inside", "fn": "caPStatus", "args": [1.85, 10], "want": "ok"}
{"case": "preterm, DOL 10: 1.8500000000000003 is 1.85", "side": "inside", "fn": "caPStatus", "args": [1.8500000000000003, 10], "want": "ok"}
{"case": "preterm, DOL 10: 1.86 is above 1.85", "side": "outside", "fn": "caPStatus", "args": [1.86, 10], "want": "warn"}
{"case": "Enfalac Premature, Ca 120 / P 66 = 1.82: in range", "side": "inside", "fn": "caPStatus", "args": [1.8182, 10], "want": "ok"}
{"case": "PN Ca 64 / P 50 = 1.28: in range", "side": "inside", "fn": "caPStatus", "args": [1.28, 10], "want": "ok"}
{"case": "preterm, DOL 10: 1.25 is in range", "side": "inside", "fn": "caPStatus", "args": [1.25, 10], "want": "ok"}
{"case": "preterm, DOL 10: 1.24 is below 1.25 (in range until 2026-12-25)", "side": "outside", "fn": "caPStatus", "args": [1.24, 10], "want": "warn"}
{"case": "term, DOL 10: 0.9999999999999999 is 1", "side": "inside", "fn": "caPStatus", "args": [0.9999999999999999, 10, 3000, 3000, 39], "want": "ok"}
{"case": "DOL 7: 1.3000000000000003 is 1.3", "side": "inside", "fn": "caPStatus", "args": [1.3000000000000003, 7], "want": "ok"}
{"case": "DOL 7: 1.31 is above 1.3", "side": "outside", "fn": "caPStatus", "args": [1.31, 7], "want": "warn"}
{"case": "DOL 8: 1.31 is in range", "side": "inside", "fn": "caPStatus", "args": [1.31, 8], "want": "ok"}
{"case": "DOL 7: 1.0–1.3", "side": "inside", "fn": "TARGETS.caP", "args": [7], "want": [1, 1.3]}
{"case": "DOL 8: 1.25–1.85", "side": "outside", "fn": "TARGETS.caP", "args": [8], "want": [1.25, 1.85]}
{"case": "GA 39+0, 3 kg, DOL 5: term, 1.0–1.7", "side": "outside", "fn": "TARGETS.caP", "args": [5, 3000, 3000, 39], "want": [1, 1.7]}
{"case": "GA 39+0, 3 kg, DOL 10: term, 1.0–1.7", "side": "outside", "fn": "TARGETS.caP", "args": [10, 3000, 3000, 39], "want": [1, 1.7]}
{"case": "GA 34+0, 2,600 g, DOL 10: preterm, 1.25–1.85", "side": "inside", "fn": "TARGETS.caP", "args": [10, 2600, 2600, 34], "want": [1.25, 1.85]}
{"case": "GA 39+0, 3 kg, DOL 5, Ca 46.5 / P 31 = 1.5: in range (High until 2026-12-25)", "side": "inside", "infant": {"g": 3000, "ga": 39, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 300, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 46.5, "Glycophos": 2}, "expect": {"hides": "Ca:P ratio (TPN)High", "shows": "Range1–1.7", "prints": "(Ca:P 1–1.7:1 mass)"}}
{"case": "DOL 5: Ca 40.3 / P 31 = 1.3: in range", "side": "inside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40.3, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target", "prints": "(Ca:P 1–1.3:1 mass)"}}
{"case": "DOL 5: Ca 40.6 / P 31 = 1.31: the TPN tile is amber, no line", "side": "outside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40.6, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio (TPN) off target", "shows": "Ca:P ratio (TPN)High1.31:1 (mass)", "hides": "molar 0.8–1.3"}}
{"case": "DOL 5: Ca 52.7 / P 31 = 1.7, in range from DOL 8: an amber tile here", "side": "outside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 52.7, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio (TPN) off target", "shows": "Ca:P ratio (TPN)High1.7:1 (mass)"}}
{"case": "DOL 5: TPN Ca 40 / P 31 = 1.29 with Enfalac Premature 24 at 10 mL × 8: in band on the bag alone, not amber", "side": "inside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "feed": "ENFALAC_PREM_24", "order": {"Volume(mL/day)": 80, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Glycophos": 2, "Volume(mL/feed)": 10, "Frequency": 8}, "expect": {"no_alert": ["Ca:P ratio (TPN) off target", "Ca:P ratio off target"]}}
{"case": "DOL 10: the same order on bag + feed, 1.25–1.85", "side": "inside", "infant": {"g": 1000}, "route": "Central", "feed": "ENFALAC_PREM_24", "order": {"Volume(mL/day)": 80, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Glycophos": 2, "Volume(mL/feed)": 10, "Frequency": 8}, "expect": {"hides": "Ca:P ratio (TPN)"}}
{"case": "DOL 5: bag Ca 40 with no bag P, feed P from Enfalac Premature 24: an amber tile, not critical", "side": "outside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "feed": "ENFALAC_PREM_24", "order": {"Volume(mL/day)": 80, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Volume(mL/feed)": 10, "Frequency": 8}, "expect": {"no_alert": ["Ca:P ratio (TPN) off target", "Ca:P ratio (TPN) — ไม่มี P", "Ca:P ratio — ไม่มี P"], "shows": "Ca:P ratio (TPN)High"}}
{"case": "DOL 5 with oral Ca 20 and oral P 10 mg/kg/d: the Step 6 total row prints target 1–1.3 (Vera)", "side": "inside", "infant": {"g": 1000, "dol": 5}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Glycophos": 2, "ปริมาณ elem Ca": 20, "ปริมาณ elem P": 10}, "expect": {"prints": "(target 1–1.3:1, DOL 1–7 TPN only)"}}
{"case": "DOL 10 with the same oral supplement: the total row prints target 1.25–1.85", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 40, "Glycophos": 2, "ปริมาณ elem Ca": 20, "ปริมาณ elem P": 10}, "expect": {"prints": "(target 1.25–1.85:1)"}}
{"case": "Ca 38.8 / P 31 = 1.25: in range", "side": "inside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 38.8, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target", "hides": "Ca:P ratioLow"}}
{"case": "Ca 38.4 / P 31 = 1.24: amber (0.97 until 2026-12-25)", "side": "outside", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 12, "10% Amino acid": 3, "20% lipid": 2, "10% Ca gluconate": 38.4, "Glycophos": 2}, "expect": {"no_alert": "Ca:P ratio off target", "shows": "Ca:P ratioLow1.24:1 (mass)"}}
```

### CR-TGT-PE · protein : energy

2.8–3.6 g protein per 100 kcal. The tile shows only on the enteral targets (its amber line went on 2026-12-18) (`CR-U-SWITCH`):
a counted feed at or above `FULL_EN_ML_KG` (120) mL/kg/d or giving 75 % of the enteral energy and protein
needs, never a MEN feed. Until 2026-11-10 they needed the feed above the switch (then 100), so at exactly
100 the tiles were enteral and P:E was missing; Pp, 2026-11-10: "≥ 100 เหมือนกันหมด". The switch itself
moved on 2026-11-18 (Q17).
Source: ESPGHAN 2022, Embleton Table 1.

```rule
{"rule": "CR-TGT-PE", "kind": "target", "where": [{"file": "calculator.jsx", "line": 4383, "has": "<Tile label=\"Protein : Energy\" value={calc.peRatio}"}, {"file": "calculator.jsx", "line": 2506, "has": "const tPE  = RT.TARGETS.peRatio();"}]}
{"case": "Hi-Q LBW 24 at 152 mL/kg/d (3.3 g/100 kcal): in range", "side": "inside", "infant": {"g": 1000}, "fluid": 160, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 19, "Frequency": 8}, "expect": {"no_alert": "Protein : Energy off target"}}
{"case": "breast milk at 152 mL/kg/d (1.8 g/100 kcal): amber", "side": "outside", "infant": {"g": 1000}, "fluid": 160, "order": {"Volume(mL/feed)": 19, "Frequency": 8}, "expect": {"no_alert": "Protein : Energy off target", "shows": "Protein : EnergyLow1.8 g/100kcal"}}
{"case": "breast milk 15 mL × 8 = 120 mL/kg/d, the switch itself: amber", "side": "outside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 8}, "expect": {"no_alert": "Protein : Energy off target", "shows": "Protein : EnergyLow1.8 g/100kcal"}}
{"case": "14.9 mL × 8 = 119.2 mL/kg/d, parenteral targets: no P:E tile or alert", "side": "inside", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 14.9, "Frequency": 8}, "expect": {"no_alert": "Protein : Energy off target", "hides": "Protein : Energy"}}
```

## Units and conventions

### CR-U-DOSING-WEIGHT · the weight every dose is computed from

Every per-kg figure is per day on the TPN calc. weight. The automatic weight is today's, held at birth weight while the
infant is below it. An order after the first starts from the weight the last one was dosed on and moves to the automatic
one only when someone takes it (`CR-WT-HOLD`, 2026-12-30), or to one the attending types (`CR-WT-MANUAL`, `CR-WT-RANGE`). kg = g ÷ 1,000.
Since 2026-12-24 a new order's Current weight starts empty (Pp: "ให้แพทย์ใส่ current weight ทุกวัน") and until
it is typed the figures show from the weight the last order was dosed on; with no earlier order, from the last weight on
record or the birth weight. Such an order saves as a draft only; Submit and print wait for the weight.
On a submitted order, a doctor's Submit that corrects Current weight and leaves the TPN calc. weight exactly
the one the order was dosed on (`calcInput.tpnWtG`) is the same order, not a new version (2026-12-27): the
infant is still below birth weight, or the dosed weight stands in the TPN calc. weight box, where it stays by itself
since 2026-12-30 (`CR-WT-HOLD`). Nothing else may
differ, the printed figures are the stored ones text for text, and the red lines are the ones the stored reason
names, no more and no fewer; the order keeps its "ฉบับที่", its author and its Submit time, and the save panel
says "กด Submit แล้วยังเป็นฉบับเดิม". The front sheet's small note beside the weight reads the corrected weight,
and a whole note can appear or go under the same "ฉบับที่" ("กำหนดเอง — current … g, อัตโนมัติ … g" once the dosed
weight is typed; Pp, 2026-12-27: "หมายเหตุต่างกันได้"); no printed figure moves. Any weight that moves the TPN
calc. weight re-doses the bag and is a new version, as before; so is a row saved before `tpnWtG` or
`printedFigures`, and any order with "TPN calc. weight far from automatic" on screen or in its stored reason
(`CR-WT-MANUAL`: the title stays while the gap moves, so its reason is asked again). A nurse account still
changes I/O only.
`gas-backend.gs` asks the same (`_weightOnlyRevision`) and writes the stored order with the new weight,
whatever else is sent (`test/verify-weight-same-order-1227.cjs`). With nothing typed it also reads the birth
weight from `Patient_Registry`: a Current weight under a dosed weight that is not the birth weight is a new
version (`_weightOnlyAtFloor`). The DOL must be the one the row was saved on: a date of birth corrected since
Submit moves it, and the save is then a new version on both sides. Should the server ever store another number
than the save was sent as, the save panel tells the doctor to phone the TPN room.
The log page corrects it too, with no Submit (2026-12-27): on a submitted row of All entries a doctor's or an
admin's account, never a nurse's, presses the weight and types the right one. The request carries that one
number (`correctCurrentWeight`); the backend writes the stored order with it and keeps the weight the order
was dosed on. Where the automatic weight for the new Current weight (the larger of it and the birth weight) is
another figure, the dosed weight is kept as a typed one, as far as `TPN_WT_MANUAL_MAX_DIFF` (20 %) from that
automatic weight, the line `CR-WT-MANUAL` draws; past it the correction is refused and the dialog says to
Submit in the Calculator, which asks the reason and makes a new version. Refused the same way, never stored as
a new version: a draft, a row saved before `tpnWtG` or `printedFigures`, an order whose stored reason names the
weight line, and a weight that is not a whole number of grams in 200–8,000. An order whose birth weight was
corrected since Submit was refused too, and held at Print, until 2026-12-30; it now keeps its dosed weight like any other
(Pp, `CR-WT-HOLD`). An earlier day's order is corrected the same way and stays on its
day (Pp, 2026-12-27: "ปุ่มแก้ให้แก้วันก่อนๆได้ด้วย"). `D.weightFixCheck` is the dialog's
reading of the same rule (`_weightFixEntry` decides).
Source: KCMH bedside convention (the code's comment); typed override since 2026-09-15. The same order on a
weight correction: Pp, 2026-12-27: "ถ้าให้แก้ current wt … ถ้ากด submit ถ้า tpn เหมือนเดิม ไม่ต้องเปน revision".
From the log page: Pp, 2026-12-27: "ให้มีกฎแก้น้ำหนัก current weight ตรงที่ตัวกดน้ำหนักได้เลย … ไม่ควรจะเป็นใบสั่งฉบับใหม่",
then "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น".
Not a clinical threshold.

```rule
{"rule": "CR-U-DOSING-WEIGHT", "kind": "unit", "where": [{"file": "calculator.jsx", "line": 970, "has": "const autoWtG = (bwG > 0 && calcFromWtG > 0 && calcFromWtG < bwG) ? bwG : calcFromWtG;"}, {"file": "calculator.jsx", "line": 1007, "has": "const wtG = tpnWtOverrideG > 0 ? tpnWtOverrideG : prefillWtG;"}, {"file": "calculator.jsx", "line": 3208, "has": "const weightOnlyByDoctorNow = submittedAsDosed && !ioOnlyByDoctorNow"}, {"file": "gas-backend.gs", "line": 3715, "has": "function _weightOnlyRevision(cur, entry) {"}, {"file": "gas-backend.gs", "line": 3782, "has": "function _weightFixEntry(sessionId, cur, curWtG) {"}, {"file": "data.js", "line": 4425, "has": "function weightFixCheck(patient, entry, newWtG) {"}]}
{"case": "900 g, born 1,000 g: doses on 1,000 g (GIR 6.9, not 7.7)", "infant": {"g": 900, "bw": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": ["= birth weight (not yet regained)", "GIR6.9mg/kg/min"]}}
{"case": "1,100 g, born 1,000 g: doses on 1,100 g (GIR 6.3)", "infant": {"g": 1100, "bw": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "GIR6.3mg/kg/min"}}
{"case": "log page, born 1,000 g, order weighed and dosed on 1,200 g, corrected to 1,500 g: 1,200 g is 20 % under the automatic weight, kept as typed", "side": "inside", "fn": "weightFixCheck", "args": [{"bw": 1000}, {"entryId": "e1", "status": "submitted", "weight": 1200, "calcInput": {"curWtG": 1200, "tpnWtG": 1200, "printedFigures": {"aaMl": "30"}}}, 1500], "want": {"ok": true, "wtG": 1500, "dosedG": 1200, "autoG": 1500, "heldG": 1200}}
{"case": "…to 1,501 g, more than 20 %: refused, Submit in the Calculator", "side": "outside", "fn": "weightFixCheck", "args": [{"bw": 1000}, {"entryId": "e1", "status": "submitted", "weight": 1200, "calcInput": {"curWtG": 1200, "tpnWtG": 1200, "printedFigures": {"aaMl": "30"}}}, 1501], "want": {"ok": false, "far": true, "dosedG": 1200, "autoG": 1501, "why": "Current weight 1501 g ห่างจาก TPN calc. weight 1200 g เกิน 20% — เปิดใบสั่งใน Calculator แล้ว Submit (เป็นฉบับใหม่)"}}
{"case": "log page, order weighed 900 g and dosed on the 1,000 g birth weight, corrected to 950 g: still the birth weight, nothing typed", "side": "inside", "fn": "weightFixCheck", "args": [{"bw": 1000}, {"entryId": "e1", "status": "submitted", "weight": 900, "calcInput": {"curWtG": 900, "tpnWtG": 1000, "printedFigures": {"aaMl": "30"}}}, 950], "want": {"ok": true, "wtG": 950, "dosedG": 1000, "autoG": 1000, "heldG": 0}}
{"case": "log page, order weighed 900 g and dosed on the 1,000 g birth weight, the birth weight since corrected to 1,200 g, Current weight to 950 g: still 1,000 g, kept as typed", "side": "inside", "fn": "weightFixCheck", "args": [{"bw": 1200}, {"entryId": "e1", "status": "submitted", "weight": 900, "calcInput": {"curWtG": 900, "tpnWtG": 1000, "printedFigures": {"aaMl": "30"}}}, 950], "want": {"ok": true, "wtG": 950, "dosedG": 1000, "autoG": 1200, "heldG": 1000}}
{"case": "…to 1,250 g, above birth weight: the 1,000 g it was dosed on is 20 % under, kept as typed", "side": "inside", "fn": "weightFixCheck", "args": [{"bw": 1000}, {"entryId": "e1", "status": "submitted", "weight": 900, "calcInput": {"curWtG": 900, "tpnWtG": 1000, "printedFigures": {"aaMl": "30"}}}, 1250], "want": {"ok": true, "wtG": 1250, "dosedG": 1000, "autoG": 1250, "heldG": 1000}}
```

### CR-U-IO-DIVISOR · the weight Intake/Output is divided by

The Intake/Output card's per-kg figures (Input and Drain mL/kg/d, urine mL/kg/h) divide by the previous
day's weight (`currentWeight` as of DOL − 1), held at birth weight while the infant is below it, and by
today's weight once that alone is above birth weight. Ticking "I/O ใช้น้ำหนักคำนวณ TPN" divides by the TPN
calc. weight instead (`CR-U-DOSING-WEIGHT`), typed or automatic. Unticked by default; the tick is saved
with the order (`calcInput.ioUseTpnWt`) and carried into the next day's order. It is I/O, not the order: a
doctor and a nurse both set it, and on a submitted order it changes no revision (`IO_FREE_CALC_KEYS`). The
nurses' I/O card divides that date's urine by the same weight when that date's submitted order
ticked it (`ioTpnWeightOn`, its `calcInput.tpnWtG`). Nothing printed moves; these figures are on screen only.
Source: KCMH bedside convention (the floor); the tick: Pp, 2026-11-15, from the ward (bed 10, 460 g to 560 g in
days: "intake ต่างกันเยอะ"); unticked, on the nurses' card too, no new revision for it, and the same for a doctor and a nurse: Pp's choices the same day.

```rule
{"rule": "CR-U-IO-DIVISOR", "kind": "unit", "where": [{"file": "data.js", "line": 3653, "has": "if (Number(tpnWtG) > 0) return { g: Number(tpnWtG), source: \"tpn\" };"}, {"file": "data.js", "line": 3675, "has": "return ci.ioUseTpnWt === true && isFinite(g) && g > 0 ? g : null;"}, {"file": "calculator.jsx", "line": 2389, "has": "const ioDivisor = D.ioDivisorG(patient, dol, curWtG, entries, ioUseTpnWt ? wtG : null);"}]}
{"case": "unticked: born 460 g, weighed 560 g on DOL 5, order on DOL 6 divides by 560", "fn": "ioDivisorG", "args": [{"bw": 460, "weights": [{"dol": 1, "w": 460}, {"dol": 5, "w": 560}]}, 6, 560, []], "want": {"g": 560, "source": "prevDay"}}
{"case": "ticked, TPN calc. weight 460 g: divides by 460", "fn": "ioDivisorG", "args": [{"bw": 460, "weights": [{"dol": 1, "w": 460}, {"dol": 5, "w": 560}]}, 6, 560, [], 460], "want": {"g": 460, "source": "tpn"}}
{"case": "below birth weight, unticked: birth weight", "fn": "ioDivisorG", "args": [{"bw": 1000, "weights": [{"dol": 1, "w": 1000}, {"dol": 3, "w": 900}]}, 4, 900, []], "want": {"g": 1000, "source": "birth"}}
{"case": "the nurses' card: that date's submitted order ticked, 460 g", "fn": "ioTpnWeightOn", "args": [[{"ts": "2026-11-15", "status": "submitted", "calcInput": {"ioUseTpnWt": true, "tpnWtG": 460}}], "2026-11-15"], "want": 460}
{"case": "the nurses' card: the order did not tick it", "fn": "ioTpnWeightOn", "args": [[{"ts": "2026-11-15", "status": "submitted", "calcInput": {"tpnWtG": 460}}], "2026-11-15"], "want": null}
{"case": "the nurses' card: a ticked draft is not an order yet", "fn": "ioTpnWeightOn", "args": [[{"ts": "2026-11-15", "status": "draft", "calcInput": {"ioUseTpnWt": true, "tpnWtG": 460}}], "2026-11-15"], "want": null}
{"case": "the nurses' card: another date's order does not count", "fn": "ioTpnWeightOn", "args": [[{"ts": "2026-11-14", "status": "submitted", "calcInput": {"ioUseTpnWt": true, "tpnWtG": 460}}], "2026-11-15"], "want": null}
```

### CR-U-FLUID · prescribed fluid

mL/kg/d. Prescribed = TPN delivered + the lipid syringe (20 % lipid at 0.2 g/mL + Vitalipid) + other IV
+ drug volume + counted feed. The dead space is not given to the infant and is not counted. A MEN feed
is not counted (`CR-U-MEN`).
Source: NeoFeed's own Step 1 fluid plan, not a guideline.

```rule
{"rule": "CR-U-FLUID", "kind": "unit", "coded": {"KCMH_STOCK.smof20.gPerMl": 0.2}, "where": [{"file": "calculator.jsx", "line": 2168, "has": "const prescribedFluid = totalTPN_mL + lipidBagVol + otherIV_mL + drug_mL + enCounted;"}, {"file": "calculator.jsx", "line": 2093, "has": "const lipidVol = lipidG / 0.20;"}]}
{"case": "1 kg: TPN 100 + lipid 5 + Vitalipid 4 + feed 24 = 133", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1, "Volume(mL/feed)": 3, "Frequency": 8}, "expect": {"shows": "Plan 150 · Prescribed 133 mL/d"}}
{"case": "the same feed ticked MEN: 109", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1, "Volume(mL/feed)": 3, "Frequency": 8}, "tick": {"MEN (trophic)": true}, "expect": {"shows": "Plan 150 · Prescribed 109 mL/d"}}
```

### CR-U-FACTOR · delivered, prepared and the Factor

The TPN volume is what the pump delivers in 24 h. Pharmacy prepares delivered + dead space, rounded up to
the next 10 mL above that sum since 2026-11-16 (100 + 30 = 130 → 140; 48 + 30 = 78 → 80), so a 30 mL
dead space leaves more than 30 and at most 40 mL in the line; with no dead space the bag is the delivered volume, not rounded
(`D.preparedVolFor`). The dead space on the TPN room's stickers is then prepared − delivered. Factor =
kg × prepared ÷ delivered, and every per-kg dose in the bag is × Factor, so the infant receives the dose
as ordered while the bag holds more. GIR, osmolarity and K⁺ mEq/L do not move with the dead space. Lipid is a
separate syringe with no overfill. Heparin is per mL of the prepared bag. Since 2026-11-06 the Calculator
shows the prepared volume, not the Factor (Pp: doctors and nurses do not need it on screen). The Factor is
still on the pharmacy back sheet, which renders but has not printed since 2026-10-28, and in the quick
calc's copied text; pharmacy works it out from the front (REFERENCE.md § The printed order).
Source: the KCMH worksheet (C7 delivered, G7 prepared, G8 dead space, H9 Factor). The round-up: Pp,
2026-11-16, for the TPN unit and the ward ("ปัดขึ้นเป็นเลขกลมๆหรือเผื่อสายมากกว่า 30 mL"; she chose the
next ten, always above).

```rule
{"rule": "CR-U-FACTOR", "kind": "unit", "where": [{"file": "calculator.jsx", "line": 2085, "has": "const preparedVol = D.preparedVolFor(totalTPN_mL, deadVol_mL);"}, {"file": "data.js", "line": 4281, "has": "return Math.floor(sum / 10) * 10 + 10;"}, {"file": "calculator.jsx", "line": 2087, "has": "const factor = wtKg * overfill;                                     // H9"}]}
{"case": "1 kg, 100 mL + 30 mL dead space → 140 mL: Factor 1.4", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": ["Prepared (เตรียมจริง)140 mL/daydelivered 100 mL + 30, ปัดขึ้นหลักสิบ", "Lipid volume10 mL/day"], "hides": "Factor1.4", "prints": ["Dextrose Final Conc.10% = 14 g in bag → 28 mL (D50W) · delivered 10 g = 10 g/kg/d", "Factor:1.4", "100 mL delivered / 140 mL prepared · ปริมาตรคาสาย 30 mL, ปัดขึ้นหลักสิบ"]}}
{"case": "1 kg, 110 + 30 = 140 → 150 mL: the next ten above, never the sum itself", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 110, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "Prepared (เตรียมจริง)150 mL/day"}}
{"case": "no dead space: 100 mL is the bag, Factor 1", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "Prepared (เตรียมจริง)100 mL/day", "prints": ["Factor:1 = weight (no overfill)", "100 mL delivered / 100 mL prepared"]}}
{"case": "48 + 30 = 78 → 80", "fn": "preparedVolFor", "args": [48, 30], "want": 80}
{"case": "1,220.04 + 30 = 1,250.04 → 1,260", "fn": "preparedVolFor", "args": [1220.04, 30], "want": 1260}
{"case": "no dead space: 130.45 stays 130.45", "fn": "preparedVolFor", "args": [130.45, 0], "want": 130.45}
{"case": "no volume: no bag", "fn": "preparedVolFor", "args": [0, 30], "want": 0}
```

### CR-U-DEAD-SPACE · dead space default

A new order starts at its ward's dead space, the ward table's `deadVolMl` (the ward's giving set): 30 mL on
NICU and SCN (`NEWBORN_DEAD_VOL_ML`). The ward is the bed's, or while parked the bed the infant left
(`patientWard`); with no ward (no bed, a free-text bed, Quick calc, Center Point) it is the same 30 mL. An order
copied from one with a dead space keeps it, and a saved order keeps its own. No TPN volume, no dead space (and no
bag). The dead space follows the ward, never the rule set (paediatric-wards design D1); a new ward's value comes
from the TPN room (gate 0.6). Until 2026-11-25 it followed `OLDER_CHILD_WARDS`, which held no ward, so every order
started at 30 then too.
Source: Pp, 2026-09-18: "ใน SCN+NICU แก้เป็น +30 ml อัตโนมัติไปเลย".

```rule
{"rule": "CR-U-DEAD-SPACE", "kind": "unit", "coded": {"NEWBORN_DEAD_VOL_ML": 30, "WARDS.0.deadVolMl": 30, "WARDS.1.deadVolMl": 30}, "where": [{"file": "data.js", "line": 3917, "has": "const NEWBORN_DEAD_VOL_ML = 30;"}, {"file": "data.js", "line": 4239, "has": "return ward ? ward.deadVolMl : NEWBORN_DEAD_VOL_ML;"}, {"file": "calculator.jsx", "line": 207, "has": "return v > 0 ? v : window.NEOFEED_DATA.defaultDeadVolFor(patient);"}]}
{"case": "a NICU bed starts at 30 mL", "fn": "defaultDeadVolFor", "args": [{"currentBed": "NICU 5"}], "want": 30}
{"case": "an SCN bed: the SCN row's 30 mL", "fn": "defaultDeadVolFor", "args": [{"currentBed": "SCN 12"}], "want": 30}
{"case": "an iso room is NICU's: 30 mL", "fn": "defaultDeadVolFor", "args": [{"currentBed": "iso 2-1"}], "want": 30}
{"case": "parked, left SCN 4: the ward left, 30 mL", "fn": "defaultDeadVolFor", "args": [{"currentBed": "", "bedHistory": [{"bed": "SCN 4"}]}], "want": 30}
{"case": "no patient (Quick calc, Center Point): 30 mL, as before", "fn": "defaultDeadVolFor", "args": [null], "want": 30}
{"case": "a free-text bed in no ward: 30 mL, as before", "fn": "defaultDeadVolFor", "args": [{"currentBed": "OR 1"}], "want": 30}
{"case": "1 kg on the harness's NICU bed: 100 + 30 → 140 mL prepared, and the hint names both wards", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": ["Prepared (เตรียมจริง)140 mL/day", "NICU/SCN starts at 30"]}}
```

### CR-U-GIR · glucose infusion rate

GIR (mg/kg/min) = TPN delivered mL × dextrose % ÷ 100 × 1,000 ÷ (1,440 × kg). The dextrose % is the
final concentration of the prepared bag, so the infant receives it in the delivered volume. D50W mL =
dextrose g in the prepared bag ÷ 0.5, rounded as `CR-R-STOCK-ML` says. g/kg/d = GIR × 1.44.
Source: standard; matches the KCMH worksheet (D10, F10).

```rule
{"rule": "CR-U-GIR", "kind": "unit", "coded": {"KCMH_STOCK.d50w.gPerMl": 0.5}, "where": [{"file": "calculator.jsx", "line": 2113, "has": "const gir = dexG * 1000 / (1440 * wtKg);"}, {"file": "data.js", "line": 1796, "has": "return gir * 1.44;  // mg/kg/min × 1.44 = g/kg/day"}]}
{"case": "1 kg, 100 mL of D10: GIR 6.9", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "GIR6.9mg/kg/min"}}
{"case": "12 mg/kg/min = 17.28 g/kg/d", "fn": "girToGPerKg", "args": [12], "want": 17.28, "within": 1e-9}
{"case": "17.28 g/kg/d at 1 kg = 12 mg/kg/min", "fn": "calcGIR", "args": [17.28, 1], "want": 12, "within": 1e-9}
```

### CR-U-ENERGY · kcal per gram

TPN: dextrose 3.4, amino acid 4, IV lipid 10 kcal/g (`LIPID_IV_KCAL_PER_G`; a 20 % emulsion is 2.0
kcal/mL). Feed energy comes from `EN_DB` per 100 mL; the energy split counts the feed's carbohydrate and
protein at 4 and its fat at 9 kcal/g (feed fat is not an emulsion). The dextrose and amino acid factors
are literals in `calculator.jsx`.
Source: Pp, 2026-11-18, Q8: "ESPGHAN กับ Thai CPG ใช้ 10". Joosten (ESPGHAN 2018, energy) names 4/4/9 the
Atwater convention and puts a lipid emulsion at about 10 kcal/g with its glycerol; Lapillonne gives 2.0
kcal/mL for a 20 % emulsion; the Thai CPG (PDF p. 19) uses 3.4/4/10. Until 2026-11-18 lipid counted 9, the
KCMH worksheet's figure (E53 = 3.4 × dextrose + 4 × AA + 9 × fat), so NeoFeed's energy now reads 1 kcal
per g of IV lipid above the pharmacy printout (4 kcal/kg/d at 4 g/kg/d). Every figure that reads energy
moved with it: TPN kcal and kcal/kg/d on screen, on the order and in the copied text rise; NPE:AA rises; P:E
(protein per 100 kcal) falls; in the energy split the fat share rises.

```rule
{"rule": "CR-U-ENERGY", "kind": "unit", "coded": {"LIPID_IV_KCAL_PER_G": 10}, "where": [{"file": "data.js", "line": 1640, "has": "const LIPID_IV_KCAL_PER_G = 10;"}, {"file": "calculator.jsx", "line": 2173, "has": "const dexKcal = dexG * 3.4;"}, {"file": "calculator.jsx", "line": 2174, "has": "const aaKcal = aaG * 4;"}, {"file": "calculator.jsx", "line": 2179, "has": "const lipidKcal = lipidG * D.LIPID_IV_KCAL_PER_G;"}]}
{"case": "1 kg: D10 100 mL (34) + AA 2 (8) + lipid 1 (10) = 52 kcal/kg/d", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 2, "20% lipid": 1}, "expect": {"shows": "Energy (total)Low52 kcal/kg/d"}}
{"case": "1 kg: D10 100 mL (34) + AA 3 (12) + lipid 3 (30) = 76 kcal/kg/d, not 73", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 3}, "expect": {"shows": "76 kcal/kg/d", "hides": "73 kcal/kg/d"}}
```

### CR-U-OSM · osmolarity estimate

mOsm/L = 50 × dextrose % + 100 × AA % + 2 × Na + 2 × K + 1.4 × Ca + 1 × Mg, each electrolyte in mEq/L of
the delivered volume (Ca: elemental mg/L ÷ 20). Graded by `CR-OSM-PERIPH`.
Source: the KCMH worksheet, cell E52, reproduced exactly (856 and 896 mOsm/L on its own sheets,
2026-08-06). It is the A.S.P.E.N. Practice Manual equation without its fat term (Strausburg 1998, as
printed in Valero Zanuy 2015, PMID 26667731, Table I). Avery, Fanaroff, the twelve ESPGHAN 2018 chapters and
the Thai CPG give no osmolarity equation, and the published neonatal ones use other terms (Pereira-da-Silva
2004, PMID 14763792): Q16, answered.

```rule
{"rule": "CR-U-OSM", "kind": "unit", "where": [{"file": "data.js", "line": 1777, "has": "function estimateOsmolarity({ dexPct, aaPct, naMeqPerL, kMeqPerL, caMgPerL = 0, mgMeqPerL = 0 }) {"}, {"file": "calculator.jsx", "line": 2337, "has": "}, osm = D.estimateOsmolarity(osmIn);"}]}
{"case": "D10, AA 2 %, Na 30, K 20, Ca 400 mg/L, Mg 3: 831", "fn": "estimateOsmolarity", "args": [{"dexPct": 10, "aaPct": 2, "naMeqPerL": 30, "kMeqPerL": 20, "caMgPerL": 400, "mgMeqPerL": 3}], "want": 831, "within": 1e-9}
{"case": "1 kg, 100 mL of D10 with AA 3: 800", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "Osm 800 mOsm/L"}}
```

### CR-U-SALTS · electrolyte units and stock strengths

What each field takes, and the divisor that turns it into stock mL (`KCMH_STOCK`, the KCMH shelf):

| field | typed as | stock |
|---|---|---|
| 20 % NaCl | mEq Na/kg/d | 3.42 mEq/mL |
| Na acetate | mEq Na/kg/d | 3 mEq Na/mL (acetate not shown: `acetateMeqPerMl` is null) |
| Glycophos | **mEq Na/kg/d**, halved to mmol P; or, with its P button, **mg P/kg/d** ÷ 31 (since 2026-11-06) | 2 mEq Na + 1 mmol P (31 mg) per mL |
| KCl | mEq K/kg/d | 2 mEq/mL |
| K₂HPO₄ | mEq K/kg/d | 1 mEq K + 15.5 mg P per mL |
| MgSO₄ 10 % | **elemental mg Mg/kg/d**, stored ÷ 12.1525 as mEq (since 2026-10-28) | 0.812 mEq/mL = 9.87 mg/mL (KCMH uses 10 % only; a row saved as 50 % computes as 10 %) |
| 10 % Ca gluconate | elemental Ca mg/kg/d | 9.01755 mg/mL (0.45 mEq) |
| ZnSO₄ | elemental Zn mg/kg/d | 1 mg/mL |
| Heparin | U/mL of the prepared bag | 100 U/mL |
| 10% Amino acid | g/kg/d | Aminoven 10 %, 0.1 g/mL (the product the patient's rule set lists; below) |

Which amino-acid stock an order may use is the patient's rule set's (`aaProductsFor` → `isNewbornUnit` →
`ruleSetFor`), never the ward's. The newborn set lists Aminoven 10 % only, so every patient is offered it alone,
whatever the bed; Quick calc and Center Point offer it alone too. Aminoplasmal 15 % (`KCMH_STOCK.aminoplasmal15`) is
contraindicated under 2 years by its label and is listed by no set: it joins the paediatric set once that is
signed, by the label's age counted on the order's date (paediatric-wards tasks 4.5). Until 2026-11-25 the list
followed `OLDER_CHILD_WARDS`, which held no ward.
Source: the official KCMH pharmacy worksheet (verified 2026-08-06; `test/verify-kcmh-constants.cjs`
holds an independent transcription); Na acetate 3 and KCl 2 confirmed by the TPN team and Pp on
2026-09-28; ZnSO₄ by pharmacy on 2026-10-25. The P per mL of Glycophos (31) and of K₂HPO₄ (15.5) are
also literals in the calculation. Glycophos typed by P (Pp, 2026-11-06): the Na / P buttons beside its
label change what the box and its chips are in (Na 1–4 mEq/kg/d; P 15, 30, 45, 60 mg/kg/d of elemental P,
Pp confirmed), never the
dose. The order stores one figure, mL/kg/d (= mmol P/kg/d), whichever is typed; every Calculator opens
on Na, and goes back to Na when the infant or the order changes (the header's "Switch patient"
keeps it mounted; Vera), so a dose typed from habit is read as Na, as before. A P-typed dose shows to 4
decimals of mL/kg at most on the order form and in the changes list; Center Point's packet keeps its own 3
(`glycoKg`, 0.645 where the form prints 0.6452). Both compute the stock mL from the unrounded dose.

```rule
{"rule": "CR-U-SALTS", "kind": "unit", "coded": {"KCMH_STOCK.naCl.naMeqPerMl": 3.42, "KCMH_STOCK.naAcetate.naMeqPerMl": 3, "KCMH_STOCK.naAcetate.acetateMeqPerMl": null, "KCMH_STOCK.glycophos.naMeqPerMl": 2, "KCMH_STOCK.glycophos.pMgPerMl": 31, "KCMH_STOCK.kCl.kMeqPerMl": 2, "KCMH_STOCK.k2hpo4.kMeqPerMl": 1, "KCMH_STOCK.k2hpo4.pMgPerKMeq": 15.5, "KCMH_STOCK.mgso4_10.mgMeqPerMl": 0.812, "KCMH_STOCK.caGluconate.caMgPerMl": 9.01755, "KCMH_STOCK.aminoven10.gPerMl": 0.1}, "where": [{"file": "calculator.jsx", "line": 1261, "has": "const glycophosPerMl = glycophosBy === \"p\" ? S.glycophos.pMgPerMl : S.glycophos.naMeqPerMl;"}, {"file": "calculator.jsx", "line": 1263, "has": "const setGlycophosTyped = (v) => setGlycophosP(v / glycophosPerMl);"}, {"file": "calculator.jsx", "line": 2121, "has": "const p_glycophos  = glycophosP * wtKg * S.glycophos.pMgPerMl;"}, {"file": "calculator.jsx", "line": 2123, "has": "const p_k2hpo4 = k2hpo4 * wtKg * S.k2hpo4.pMgPerKMeq;"}]}
{"case": "the newborn set lists Aminoven only, on an SCN bed", "fn": "aaProductsFor", "args": [{"currentBed": "SCN 12"}], "want": ["aminoven10"]}
{"case": "…and with no patient (Quick calc)", "fn": "aaProductsFor", "args": [null], "want": ["aminoven10"]}
{"case": "1 kg, no dead space: 1 mL of each stock", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "20% NaCl": 3.42, "Glycophos": 2, "KCl": 2, "K₂HPO₄": 1, "10% Ca gluconate": 45.08775}, "expect": {"prints": ["3.4 mEq = 1 mL", "1 mLNa 2 mEq · P 31 mg", "K 1 mEqP 15.5 mg1 mEq = 1 mL", "2 mEq2 mEq = 1 mL", "45 mg = 5 mL"]}}
```

### CR-U-SWITCH · parenteral or enteral targets

The tiles switch from `TPN_TARGETS` to `ENTERAL_TARGETS` when the counted feed reaches `FULL_EN_ML_KG`,
120 mL/kg/d (at or above), **or** gives 75 % (`FULL_EN_NEEDS_FRACTION`) of the enteral needs, whichever
comes first (`D.fullEnReached`). "Needs" is energy and protein together, each at the lower end of
`ENTERAL_TARGETS`: 75 % of 115 = 86.25 kcal/kg/d and 75 % of 3.5 = 2.625 g/kg/d, both from the counted
feed. Breast milk with no fortifier (67 kcal, 1.2 g per 100 mL) never reaches the protein figure first and
switches at 120; Hi-Q LBW 24 switches at 107.8 mL/kg/d, and the 27 kcal/oz preterm formulas at 96–101. A
MEN feed never switches them. The same rule decides a saved row's Full EN (`isFullEn`, which reads the
feeds from `calcInput`; a row with no feed named is judged on volume alone) and the Protein : Energy tile
and alert (`CR-TGT-PE`). Step 2's EN volume tile and the Reference page's "Full EN" step show the 120; the
tile and Step 2's done mark are green once the switch is reached either way.
Float noise is stripped, so 4.3 mL × 12 at 430 g (119.99999999999999 in JS) is 120.
Source: Pp, 2026-11-18, Q17: "หรือ", read as whichever is reached first; asked the same day what "needs"
counts, she chose energy and protein. Avery ch 60 p. 9: "We continue parenteral nutrition until enteral
intake is 120 mL/kg/day or approximately 96 kcal/kg/day"; Avery ch 60 p. 1: "continuing until at least 75%
of the total protein and energy requirements are supplied by enteral nutrition"; Thai CPG (PDF p. 93)
75 %. The requirement figures (115 kcal, 3.5 g) are NeoFeed's own enteral band (Embleton R1), not
Avery's. Until 2026-11-18 the switch was 100 mL/kg/d, NeoFeed's own convention (`app-walkthrough.md`),
which no source gave; WHO 2022's ≥ 100 mL/kg/d is when to start fortifier.

```rule
{"rule": "CR-U-SWITCH", "kind": "unit", "coded": {"FULL_EN_ML_KG": 120, "FULL_EN_NEEDS_FRACTION": 0.75}, "where": [{"file": "calculator.jsx", "line": 2156, "has": "const useEnteralTargets = D.fullEnReached({ mlKg: enCounted / wtKg, kcalKg: enKcal / wtKg, proKg: enProteinG / wtKg },"}, {"file": "data.js", "line": 1343, "has": "function fullEnReached({ mlKg = 0, kcalKg = 0, proKg = 0 } = {}, { fullMlKg = FULL_EN_ML_KG, fraction = FULL_EN_NEEDS_FRACTION } = {}) {"}, {"file": "data.js", "line": 960, "has": "return fullEnReached({ mlKg, kcalKg: mix ? mlKg / 100 * mix.kcal : 0, proKg: mix ? mlKg / 100 * mix.pro : 0 });"}, {"file": "calculator.jsx", "line": 2451, "has": "const T = useEN ? RT.ENTERAL_TARGETS : RT.TPN_TARGETS;"}]}
{"case": "breast milk 15 mL × 8 = 120 mL/kg/d: enteral protein target", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 15, "Frequency": 8}, "expect": {"shows": ["ProteinLow1.4 g/kg/d", "Range3.5–4"], "hides": "Range2.5–3.5"}}
{"case": "breast milk 14.9 mL × 8 = 119.2: parenteral protein target", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 14.9, "Frequency": 8}, "expect": {"shows": ["ProteinLow1.4 g/kg/d", "Range2.5–3.5"], "hides": "Range3.5–4"}}
{"case": "breast milk 12.5 mL × 8 = 100, the switch until 2026-11-18: parenteral now", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 12.5, "Frequency": 8}, "expect": {"shows": ["ProteinLow1.2 g/kg/d", "Range2.5–3.5"], "hides": "Range3.5–4"}}
{"case": "Hi-Q LBW 24, 13.5 mL × 8 = 108 mL/kg/d: 86.4 kcal and 2.85 g, 75 % of both: enteral", "infant": {"g": 1000}, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 13.5, "Frequency": 8}, "expect": {"shows": ["ProteinLow2.9 g/kg/d", "Range3.5–4", "Protein : Energy", "Full EN (≥120 mL/kg/d, or ≥75% of enteral energy and protein)"], "hides": "EN volumeLow"}}
{"case": "Hi-Q LBW 24, 13.4 mL × 8 = 107.2: 85.8 kcal is under 86.25: parenteral", "infant": {"g": 1000}, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 13.4, "Frequency": 8}, "expect": {"hides": "Protein : Energy", "shows": "EN volumeLow", "no_alert": ["Protein off target", "Protein : Energy off target"]}}
{"case": "120 mL/kg/d by volume alone", "fn": "fullEnReached", "args": [{"mlKg": 120}], "want": true}
{"case": "119.99999999999999 (4.3 mL × 12 at 430 g) is 120", "fn": "fullEnReached", "args": [{"mlKg": 119.99999999999999}], "want": true}
{"case": "119.9 mL/kg/d with 80 kcal and 1.4 g: not yet", "fn": "fullEnReached", "args": [{"mlKg": 119.9, "kcalKg": 80, "proKg": 1.4}], "want": false}
{"case": "86.25 kcal and 2.625 g at 100 mL/kg/d: 75 % of both", "fn": "fullEnReached", "args": [{"mlKg": 100, "kcalKg": 86.25, "proKg": 2.625}], "want": true}
{"case": "energy at 75 % but protein 2.62: not yet", "fn": "fullEnReached", "args": [{"mlKg": 110, "kcalKg": 90, "proKg": 2.62}], "want": false}
{"case": "protein at 75 % but energy 86.2: not yet", "fn": "fullEnReached", "args": [{"mlKg": 110, "kcalKg": 86.2, "proKg": 3}], "want": false}
{"case": "a saved row: Hi-Q LBW 24 at 108 mL/kg/d is Full EN", "fn": "isFullEn", "args": [{"enVolPerKg": 108, "calcInput": {"enType": "FBM_PF_24", "enVol": 13.5, "enFreq": 8}}], "want": true}
{"case": "a saved row: breast milk at 108 mL/kg/d is not", "fn": "isFullEn", "args": [{"enVolPerKg": 108, "calcInput": {"enType": "BM_20", "enVol": 13.5, "enFreq": 8}}], "want": false}
{"case": "a saved row with no feed named: 120 by volume", "fn": "isFullEn", "args": [{"enVolPerKg": 120}], "want": true}
{"case": "a saved row ticked MEN is never Full EN", "fn": "isFullEn", "args": [{"enVolPerKg": 150, "calcInput": {"isMEN": true, "enType": "FBM_PF_24", "enVol": 18.75, "enFreq": 8}}], "want": false}
```

### CR-U-MEN · a MEN feed counts toward nothing

A feed ticked MEN (trophic) counts toward neither fluid nor any nutrient: energy, protein, lipid, Na,
K, Ca, P, Ca:P and everything saved or printed from them. Step 2 still shows what it provides.
Source: NICU team, 2026-09-18: "ติ๊ก MEN แล้ว ไม่ต้องเอาไปคิดสารอาหาร".

```rule
{"rule": "CR-U-MEN", "kind": "unit", "where": [{"file": "calculator.jsx", "line": 2149, "has": "const enCounted = isMEN ? 0 : enVolTotal;"}]}
{"case": "breast milk 3 mL × 8 ticked MEN: 0 kcal and 0 mL counted", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 3, "Frequency": 8}, "tick": {"MEN (trophic)": true}, "expect": {"shows": ["Energy (total)0 kcal/kg/d", "Prescribed 0 mL/d"]}}
```

### CR-U-NO-TPN · the "No TPN" tick

A tick at the top right of Step 3, labelled "No TPN", says the day has no TPN: no aqueous bag and no
lipid. Ticking it clears every bag ingredient left in the order (TPN volume, dextrose, amino acid, 20 %
lipid, every Step 4 salt, ZnSO₄), so a TPN order prefilled from yesterday never reaches pharmacy, and a
toast names what it cleared. Unticking it in the same visit puts each back into a box still empty, a
dose typed since being kept (Vera, 2026-11-01), and names what it put back. While it is ticked Step 3
shows no pumps and no route or osmolarity, with no note in their place (Pp: "คำอธิบาย ไม่ต้องใส่"), its
dot and Step 4's read done, and the order needs no route (`CR-ROUTE-REQUIRED`: no bag). It is saved with
the order (`calcInput.noTpn`), a new order copied from a ticked one starts ticked, and the changes list
names it. **A No TPN order prints no TPN order** (Pp, 2026-11-01: "ถ้า ไม่มี tpn เราก็จะไม่ปริ้นท order"): only a
short sheet, titled "NO TPN — ORAL / STOP ORDER", on the first No TPN day after a day with TPN, or as a
revision that replaces a TPN order submitted the same day (`calcInput.replacesTpn`, Vera's fifth review; Pp:
"Yes, print it"). Its one line says "TPN stopped today", and any oral orders (Step 6: vitamin D, Ca, PO₄,
iron, MTV) ride under "8. Other". Oral orders alone print nothing (Pp, 2026-12-19, after "ถ้าไม่มี TPN
ไม่ต้องมีอะไรพิมพ์ที่ห้อง TPN เลย oral EN ทำเองที่วอร์ด", 2026-11-14): from 2026-11-01 until then they printed a sheet saying "No TPN today" ("Print
orals only"). Otherwise Print says "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์", and the ward's
Print order list marks the infant "No TPN — ไม่ต้องพิมพ์" and leaves it out of Print ทั้งหมด. Both read
`D.orderPrints`. A salt typed into Step 4 while it is ticked is still `CR-BAG-NO-VOLUME`, whose line then points
at the tick. Center Point offers no tick: its packet is a TPN order. An order with no TPN must carry it:
`CR-NO-TPN-TICK`. What the feeds must reach: `CR-NO-TPN-EN`; far below the plan: `CR-NO-TPN-PLAN`.
A submitted order saved before the tick existed, with neither a bag nor lipid, reads as ticked when it is
reopened, copied to a new day or compared in the changes list, and so is not printed either; its feeds are
checked as today's; a draft does not (its TPN may not be filled in yet), nor does a row whose
calcInput never recorded a TPN volume (empty or unparsed: missing data, not a day without TPN).
Source: Pp, 2026-11-01: "มุมติ๊กขวาบน ช่อง tpn ว่า ไม่มี tpn เพื่อให้ข้ามช่องนี้ได้", then "ขอเป็นภาษาอังกฤษ
no TPN"; which short sheets print: Pp, 2026-12-19. Not a clinical threshold.

```rule
{"rule": "CR-U-NO-TPN", "kind": "unit", "where": [{"file": "calculator.jsx", "line": 228, "has": "function withLegacyNoTpn(entry, src) {"}, {"file": "data.js", "line": 2816, "has": "function orderIsNoTpn(entry) {"}, {"file": "registry.jsx", "line": 656, "has": "&& D_R.orderPrints(orders[0], D_R.previousFinalEntry(entries, today))"}, {"file": "data.js", "line": 2862, "has": "function orderPrints(entry, previousEntry) {"}, {"file": "calculator.jsx", "line": 140, "has": "noTpn: src.noTpn === true,"}, {"file": "calculator.jsx", "line": 1338, "has": "const tickNoTpn = (on) => {"}]}
{"case": "1 kg: a bag of 100 mL, lipid and KCl, then the tick: cleared, feeds 10 mL × 8 alone, saves", "infant": {"g": 1000}, "route": "Central", "fluid": 100, "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2, "KCl": 2, "Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"submit": "no_reason", "no_alert": "Amino acid not ordered", "shows": "Plan 100 · Prescribed 80 mL/d", "hides": ["TPN Aqueous Pump", "Lipid Pump", "ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง"]}}
{"case": "the tick on, then KCl typed into Step 4: refused, and the line points at the tick", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "then": {"KCl": 2}, "expect": {"submit": "blocked", "shows": "ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง: KCl — ลบส่วนประกอบ หรือเอาติ๊ก \"No TPN\" ออกแล้วใส่ปริมาตร"}}
{"case": "No TPN with vitamin D only, the order before also No TPN: does not print (Pp, 2026-12-19)", "side": "outside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"noTpn": true, "suppVitD": 400}}, {"ts": "2026-12-18", "status": "submitted", "calcInput": {"noTpn": true, "enVol": 12, "enFreq": 8}}], "want": false}
{"case": "No TPN with oral orders only and no order before it: does not print", "side": "outside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"noTpn": true, "suppVitD": 400, "suppFerdek": 2, "suppMTV": true}}, null], "want": false}
{"case": "No TPN, no orals, the order before had TPN: prints (TPN stopped today)", "side": "inside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"noTpn": true}}, {"ts": "2026-12-18", "status": "submitted", "calcInput": {"totalTPN_mL": 100, "dexPct": 10, "aaPerKg": 3}}], "want": true}
{"case": "No TPN with vitamin D, the order before had TPN: prints", "side": "inside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"noTpn": true, "suppVitD": 400}}, {"ts": "2026-12-18", "status": "submitted", "calcInput": {"totalTPN_mL": 100, "dexPct": 10, "aaPerKg": 3}}], "want": true}
{"case": "No TPN revision cancelling a same-day TPN order, order before also No TPN: prints", "side": "inside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"noTpn": true, "replacesTpn": true}}, {"ts": "2026-12-18", "status": "submitted", "calcInput": {"noTpn": true}}], "want": true}
{"case": "an order with TPN always prints", "side": "inside", "fn": "orderPrints", "args": [{"ts": "2026-12-19", "status": "submitted", "calcInput": {"totalTPN_mL": 100, "dexPct": 10}}, null], "want": true}
```

### CR-U-EN-KCAL · formula strength

kcal/oz → kcal/100 mL: 20 → 67, 22 → 73, 24 → 80, 26 → 87, 27 → 90, 30 → 100, 35 → 117, 40 → 133 (1 oz = 30 mL). Formula rows are the
Chula handbook's per-100-kcal columns scaled to the ward strength. Step 2 picks the milk, then its kcal/oz
(`EN_PRODUCTS`, Pp 2026-10-28); each strength is an `EN_DB` row, so the order saves one row key per feed.
Every preterm formula (Preterm Formula, Enfalac Premature, Pre Nan, Hi-Q LBW) is offered at 20, 22, 24, 26 and
27, all of which the milk room makes (Pp, 2026-11-11); Breast Milk is always 20, FBM with HMF 24 and Infatrini 30,
and a milk with one strength shows its kcal/oz locked. Lactose-free formula (HiQ LF, Enfalac LF) is offered at 20, 22,
24, 26, 27, 30, 35 and 40 (Pp, 2026-11-24: "lactose free formula ให้ปรับ 20-40 kcal/oz", then, of the options, the
strengths the ward uses, and 40 as the top). Extensively hydrolysed formula (Pp, the same day): Nutramigen LGG at 20 only
(Chula Table 13, p. 26) and Hi-Q Pepti Gastro at 20, 22, 24 and 27 (Table 14, p. 27), both lactose-free. Above the
book's 20, every one of these is the 20 kcal/oz column concentrated, with no osmolality. "Preterm Formula" is the Enfalac Premature column (Pp,
2026-11-11: "PF ใช้ข้อมูลจาก brand Enfalac Premature formula"); until then its 20 row was an unsourced term-formula
profile. Every row comes from the book's per-100-kcal column (`_enFromChula`). Another
strength is Pp's and the nutrition unit's call.
Changing the milk keeps the kcal/oz when the new milk comes in it; otherwise it takes the new milk's
first and says so beside the picker ("kcal/oz 30 → 22", Vera 2026-10-28). FBM with HMF is hidden from Step 2 since
2026-11-11 (Pp: no HMF in Thailand; FBM with PF instead); an order saved on `BM_HMF_24` still computes and shows it as saved. FBM 24 ↔ Infatrini 30
(alternating) is not offered since 2026-11-06 (Pp: feed 1 and feed 2 give FBM with HMF and Infatrini as
two feeds); its `EN_DB` row stays, so an order saved on it still computes and shows it as saved.
Source: Chula Pediatric Nutrition Handbook 3rd ed. (2565), Tables 5, 7, 13, 14 and 16 (pinned separately by
`test/verify-en-db-sources.cjs`).

```rule
{"rule": "CR-U-EN-KCAL", "kind": "unit", "where": [{"file": "data.js", "line": 167, "has": "const EN_KCAL_PER_100ML = { 20: 67, 22: 73, 24: 80, 26: 87, 27: 90, 30: 100, 35: 117, 40: 133 };"}, {"file": "data.js", "line": 656, "has": "{ id: \"enfalacPrem\", group: \"Preterm formula\",     label: \"Enfalac Premature\",             strengths: [[20, \"ENFALAC_PREM_20\"], [22, \"FBM_PF_22\"], [24, \"ENFALAC_PREM_24\"], [26, \"ENFALAC_PREM_26\"], [27, \"ENFALAC_PREM_27\"]] },"}]}
{"case": "Preterm Formula at 24 kcal/oz is Enfalac Premature: protein 2.4 g/100 mL", "fn": "EN_DB.BM_PF_24.pro", "want": 2.4, "within": 1e-9}
{"case": "26 kcal/oz: 87 kcal/100 mL", "fn": "EN_DB.HIQLBW_26.kcal", "want": 87}
{"case": "Pre Nan at 27 kcal/oz: 90 kcal/100 mL", "fn": "EN_DB.PRENAN_27.kcal", "want": 90}
{"case": "Hi-Q LBW at 24 kcal/oz: 80 kcal/100 mL", "fn": "EN_DB.FBM_PF_24.kcal", "want": 80}
{"case": "Enfalac Premature at 22 kcal/oz: 73 kcal/100 mL", "fn": "EN_DB.FBM_PF_22.kcal", "want": 73}
{"case": "HiQ LF at 40 kcal/oz: 133 kcal/100 mL", "fn": "EN_DB.LF_40.kcal", "want": 133}
{"case": "Enfalac LF at 35 kcal/oz: 117 kcal/100 mL", "fn": "EN_DB.ENFALAC_35.kcal", "want": 117}
{"case": "Nutramigen LGG 20: protein 2.8 g/100 kcal × 0.67 = 1.876 g/100 mL", "fn": "EN_DB.NUTRAMIGEN_20.pro", "want": 1.876, "within": 1e-9}
{"case": "Hi-Q Pepti Gastro 27: 90 kcal/100 mL, no osmolality above the book's 20", "fn": "EN_DB.HIQPEPTI_GASTRO_27.osm", "want": null}
```

### CR-U-EN-TWO-FEEDS · two feeds on one day

An order can give two feeds, each its own milk, kcal/oz, mL per feed and feeds a day. The day's enteral
volume is the sum of the two, and so is every nutrient: the code weights one composition per 100 mL by
each feed's mL/day (`enMixPer100mL`), which is the same sum. With one feed it is that feed's own row, so
a one-feed order's figures do not move. Everything downstream reads the sum: prescribed fluid
(`CR-U-FLUID`), the switch to enteral targets (`CR-U-SWITCH`), every tile and alert, and the MEN
trophic ceiling (`CR-MEN-MAX`). The one MEN tick covers both feeds (`CR-U-MEN`): a MEN breast-milk feed
beside a full formula feed takes the formula out of every total too, with only the MEN line (red with a
reason since 2026-12-18) to say so. Center Point's TPN packet holds one feed, so a Center Point order is not offered a second.
Source: Pp, 2026-10-28 ("ให้สามารถเลือกได้ 2 ชนิดนม"); one MEN tick for both feeds rather than one per
feed: Pp, 2026-10-28, after Vera raised that case. Not a clinical threshold.

```rule
{"rule": "CR-U-EN-TWO-FEEDS", "kind": "unit", "where": [{"file": "data.js", "line": 697, "has": "function enMixPer100mL(feeds) {"}, {"file": "calculator.jsx", "line": 2139, "has": "const en = D.enMixPer100mL(enFeeds) || EN_NO_FEED;"}, {"file": "calculator.jsx", "line": 2140, "has": "const enVolTotal = enFeeds.reduce((s, f) => s + f.mlPerDay, 0);"}]}
{"case": "1 kg: feed 1 6 mL × 4 + feed 2 4 mL × 4 = 40 mL counted in fluid", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 6, "Frequency": 4}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 4, "Frequency": 4}, "expect": {"shows": "Plan 150 · Prescribed 40 mL/d"}}
{"case": "breast milk 11 mL × 8 (88 mL/kg/d) alone: parenteral protein target", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 11, "Frequency": 8}, "expect": {"shows": "Range2.5–3.5", "hides": "Range3.5–4"}}
{"case": "breast milk 24 mL × 4 (96) with Enfalac Premature 24 at 6 mL × 4: 120 mL/kg/d together, enteral target", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 24, "Frequency": 4}, "feed2": "ENFALAC_PREM_24", "order2": {"Volume(mL/feed)": 6, "Frequency": 4}, "expect": {"shows": ["ProteinLow1.7 g/kg/d", "Range3.5–4"], "hides": "Range2.5–3.5"}}
{"case": "breast milk 22 mL × 4 (88) with Enfalac Premature 24 at 6 mL × 4: 112 mL/kg/d together, 78 kcal and 1.6 g: parenteral target since 2026-11-18", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 22, "Frequency": 4}, "feed2": "ENFALAC_PREM_24", "order2": {"Volume(mL/feed)": 6, "Frequency": 4}, "expect": {"shows": ["ProteinLow1.6 g/kg/d", "Range2.5–3.5"], "hides": "Range3.5–4"}}
{"case": "both feeds ticked MEN: 0 kcal and 0 mL counted", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 3, "Frequency": 4}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 3, "Frequency": 4}, "tick": {"MEN (trophic)": true}, "expect": {"shows": ["Energy (total)0 kcal/kg/d", "Prescribed 0 mL/d"], "no_alert": "MEN ticked above trophic volume"}}
{"case": "MEN 3 + 3.2 mL × 4 = 24.8 mL/kg/d together: above the trophic ceiling", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 3, "Frequency": 4}, "feed2": "PRENAN_22", "order2": {"Volume(mL/feed)": 3.2, "Frequency": 4}, "tick": {"MEN (trophic)": true}, "expect": {"alert": "MEN ticked above trophic volume", "level": "crit"}}
```

### CR-U-BREASTMILK · what NeoFeed assumes breast milk contains

Breast milk is WHO 2006's term mature milk per litre, ÷ 10 per 100 mL: protein 1.2 g, fat 3.4 g, CHO
6.7 g, Na 0.9 and K 1.39 mmol, Ca 26 and P 14.9 mg. Energy is the one departure: 67 kcal/100 mL (20
kcal/oz, inside the Chula handbook's mature-milk range of 65.2–70; WHO gives 64). BM + HMF adds one 4 g
Enfamil HMF dose: +1.1 g protein, and the rest per gram of that protein (+14.3 kcal). FBM with PF (`BM_PFP_22/24/27`, Pp 2026-11-11) is the milk room's chart: breast milk mixed with concentrated Enfalac A+
Preterm (1 scoop + 10 mL water = 13.6 mL), the concentrate 0.5, 1 or 2 mL in 10 for 22, 24 or 27 kcal/oz; the milk at
(1 − share) and the concentrate bringing the rest of the energy with Chula Table 5's column. 26 is not on the chart and
is not offered. FBM with HMF is hidden from Step 2 (no HMF in Thailand). Real milk varies;
NeoFeed has no measured-milk input: NOURISH (Belfort, JAMA Pediatrics) found standard fortification
enough and did not support routine milk analysis.
**Donor breast milk** (`DONOR_BM`, Pp 2026-11-24: "ใช้ Mansen 2026", chosen from a PubMed search over the WHO row) is
Mansen 2026 Table 1 (JPEN 50:684, PMID 41942687): unfortified Holder-pasteurised milk, 1000 simulated pools of five US
milk-bank donors, averages per 100 mL: true protein 0.8 g, fat 3.2 g, lactose 6.8 g (HMOs not counted), Na 10.1 mg
(0.44 mmol), K 44.8 mg, Ca 25.9 mg, P 13.4 mg; metabolizable energy 17.7 kcal/oz, 59 kcal/100 mL at the ward's
1 oz = 30 mL. Step 2 offers it once, as 18 kcal/oz (17.7 rounded). Its protein is true protein where the WHO row and
the formula labels give total protein, so it reads lower than a total-protein figure would. No osmolality.
Energy uses the ward's 1 oz = 30 mL, not the paper's US ounce of 29.57 mL (59, not 59.9 kcal/100 mL; Pp, 2026-11-24:
"30 mL เหมือนนมอื่น").
Step 2 names its protein and kcal with the source, as it does for mother's milk.
Source: WHO 2006, *Optimal feeding of low-birth-weight infants: technical review*, Box 1.3.1 (p. 16)
and Box 1.3.3 (p. 19), every stored value re-read on 2026-10-27; Chula handbook p. 8 (energy) and p. 10
(Enfamil HMF).
On screen (NF-12): with a breast-milk feed (BM, BM + HMF, or FBM ↔ Infatrini on an order saved on it) given as feed 1 or feed 2,
Step 2 names the protein and kcal per 100 mL it assumes, with `EN_DB.BM_20.source`; what HMF adds, from
`EN_HMF_PROTEIN_G_PER_DOSE` and the Chula p. 10 column, with `EN_DB.BM_HMF_24.source`; and one line that
real milk varies. It reads these values when it renders, so they change here and nowhere else. Not
printed, and not in the quick calc's copied text.

```rule
{"rule": "CR-U-BREASTMILK", "kind": "unit", "coded": {"EN_DB.BM_20.kcal": 67, "EN_DB.BM_20.pro": 1.2, "EN_HMF_PROTEIN_G_PER_DOSE": 1.1, "EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN.kcal": 13}, "where": [{"file": "data.js", "line": 209, "has": "const EN_HMF_PROTEIN_G_PER_DOSE = 1.1;"}, {"file": "data.js", "line": 191, "has": "const EN_SRC_WHO_TERM_MILK_PER_L = { kcal: 640, pro: 12, fat: 34, cho: 67, naMmol: 9.0, kMmol: 13.9, caMmol: 6.5, pMmol: 4.8 };"}, {"file": "data.js", "line": 224, "has": "return { kcal: 67, pro: w.pro / 10, fat: w.fat / 10, cho: w.cho / 10,"}, {"file": "calculator.jsx", "line": 5938, "has": "function MilkAssumption({ keys }) {"}]}
{"case": "breast milk: 67 kcal/100 mL", "fn": "EN_DB.BM_20.kcal", "want": 67}
{"case": "donor milk: 17.7 kcal/oz × 100 / 30 = 59 kcal/100 mL", "fn": "EN_DB.DONOR_BM.kcal", "want": 59, "within": 1e-9}
{"case": "donor milk: true protein 0.8 g/100 mL", "fn": "EN_DB.DONOR_BM.pro", "want": 0.8, "within": 1e-9}
{"case": "donor milk 10 mL × 8: Step 2 names its true protein and kcal and the source", "infant": {"g": 1000}, "feed": "DONOR_BM", "order": {"Volume(mL/feed)": 10, "Frequency": 8}, "tick": {"No TPN": true}, "expect": {"shows": ["Donor milk ที่ใช้คำนวณ ต่อ 100 mL: true protein 0.8 g · 59 kcal · Mansen 2026", "Donor milk แต่ละ pool มีโปรตีนและพลังงานไม่เท่ากัน"], "hides": "นมแม่ที่ใช้คำนวณ"}}
{"case": "FBM with PF 24 (milk room chart: 1 in 10 is concentrated Enfalac Premature): 80 kcal", "fn": "EN_DB.BM_PFP_24.kcal", "want": 80}
{"case": "FBM with PF 24: protein 0.9 × 1.2 + 19.7 kcal × 3 g/100 kcal = 1.671 g/100 mL", "fn": "EN_DB.BM_PFP_24.pro", "want": 1.671, "within": 1e-9}
{"case": "FBM with PF 27 (2 in 10): protein 0.8 × 1.2 + 36.4 kcal × 3 g/100 kcal = 2.052 g/100 mL", "fn": "EN_DB.BM_PFP_27.pro", "want": 2.052, "within": 1e-9}
{"case": "breast milk: 1.2 g protein/100 mL", "fn": "EN_DB.BM_20.pro", "want": 1.2, "within": 1e-9}
{"case": "BM + HMF: 2.3 g protein/100 mL", "fn": "EN_DB.BM_HMF_24.pro", "want": 2.3, "within": 1e-9}
{"case": "breast milk 2 mL × 8: Step 2 names 1.2 g and 67 kcal per 100 mL, the source, and that milk varies", "infant": {"g": 1000}, "order": {"Volume(mL/feed)": 2, "Frequency": 8}, "expect": {"shows": ["นมแม่ที่ใช้คำนวณ ต่อ 100 mL: protein 1.2 g · 67 kcal · WHO 2006 technical review, Box 1.3.1 (term mature milk); kcal: Chula Handbook p. 8", "นมแม่จริงแต่ละคนมีโปรตีนและพลังงานไม่เท่ากัน"]}}
{"case": "BM + HMF (hidden from Step 2 since 2026-11-11, saved orders still compute): 81.3 kcal/100 mL", "fn": "EN_DB.BM_HMF_24.kcal", "want": 81.3, "within": 1e-9}
{"case": "Hi-Q LBW 24: no breast-milk line", "infant": {"g": 1000}, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 2, "Frequency": 8}, "expect": {"hides": "นมแม่ที่ใช้คำนวณ"}}
{"case": "no feed volume: no breast-milk line", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"hides": "นมแม่ที่ใช้คำนวณ"}}
{"case": "Hi-Q LBW 24 as feed 1 and breast milk as feed 2: the breast-milk line", "infant": {"g": 1000}, "feed": "FBM_PF_24", "order": {"Volume(mL/feed)": 2, "Frequency": 4}, "feed2": "BM_20", "order2": {"Volume": 2, "Frequency": 4}, "expect": {"shows": "นมแม่ที่ใช้คำนวณ ต่อ 100 mL: protein 1.2 g · 67 kcal"}}
{"case": "feed 1 at 0 mL, Hi-Q LBW 24 as feed 2 only: no breast-milk line", "infant": {"g": 1000}, "feed2": "FBM_PF_24", "order2": {"Volume": 2, "Frequency": 8}, "expect": {"hides": "นมแม่ที่ใช้คำนวณ"}}
```

### CR-U-STATUS · how a tile is graded

`rangeStatus(value, [lo, hi], {hardHi, hardLo})`: 0 is empty (nothing ordered, not off target); inside
the band ok; outside amber; past a hard limit critical; Infinity (a nutrient with no partner, Ca with
no P) critical. Bounds are inclusive.

```rule
{"rule": "CR-U-STATUS", "kind": "unit", "where": [{"file": "data.js", "line": 1590, "has": "function rangeStatus(value, [lo, hi], { hardHi = null, hardLo = null } = {}) {"}]}
{"case": "0 is empty", "fn": "rangeStatus", "args": [0, [1, 2]], "want": "empty"}
{"case": "the bounds are in range", "fn": "rangeStatus", "args": [2, [1, 2]], "want": "ok"}
{"case": "past the band is amber", "fn": "rangeStatus", "args": [2.01, [1, 2]], "want": "warn"}
{"case": "past the hard limit is critical", "fn": "rangeStatus", "args": [4.01, [1, 2], {"hardHi": 4}], "want": "crit"}
```

## Rounding

Every figure a person reads goes through `displayNum`; saved rows keep full precision. Limits are graded
on the printed figure where the rule says so (osmolarity to 0 decimals, the bottle to 1, the lipid rate
to 2) or with float noise stripped (K⁺ in the bag, the typed-weight difference, and since 2026-11-19 every
tile and hard limit graded by `D.rangeStatus`, so GIR, protein and energy, plus total zinc: `D.gradeNum`). A value just past a
limit gets the decimals it needs to read differently from the limit (`vsLimit`, `CR-GIR-MAX`).

### CR-R-DISPLAY · numbers a person reads

At most 2 decimals (or the count given), never a trailing zero ("18.0" can be read as 180), half away
from zero after clearing the float tail at 6 decimals (1.5 × 0.7 is 1.0499999999999998 and prints 1.1),
never "-0"; blank, NaN and Infinity print "—". Whole numbers too: every tile, alert line, chip, card, the
sheet (front and back, `f0`) and the copied order show a figure through `displayNum(v, 0)` (`fmt`, `f0`), so
a figure that is a half on paper and just under it in JS reads one number everywhere: osmolarity 899.5
(899.4999999999999) is 900 on the tile, in its red line, on the chip, on the sheet and on the sticker. Until
2026-11-15 the alert line, the chip, the energy card and the sheet used `toFixed(0)` or `Math.round`, which
read the float (899 beside a red 900). `tools/ci_bans.js` `raw-round-display` fails a `.toFixed(0)` or a
`{Math.round(` in the sources; `verify-calc-sum.cjs` § 4 checks four such orders on screen and on paper.
Two whole numbers stored with the order round the same way: oral vitamin D IU/day and Ca mg/day.
Source: Pp, 2026-09-22: "ห้ามมี .0 เช่น 18.0 คือ 18"; the ISMP rule. The float tail: Vera on PR #171. Whole
numbers everywhere: the BACKLOG item found by the sticker calc check (2026-10-30); Pp, 2026-11-15:
"ปรับทุกอย่างให้ตรงกัน และปลอดภัยกับผู้ป่วย".

```rule
{"rule": "CR-R-DISPLAY", "kind": "round", "where": [{"file": "data.js", "line": 1378, "has": "function displayNum(value, maxDecimals = 2) {"}]}
{"case": "18.0 prints 18", "fn": "displayNum", "args": [18.0], "want": "18"}
{"case": "0.125 prints 0.13", "fn": "displayNum", "args": [0.125], "want": "0.13"}
{"case": "1.25 at 1 decimal prints 1.3", "fn": "displayNum", "args": [1.25, 1], "want": "1.3"}
{"case": "1.5 × 0.7 (1.0499999999999998) at 1 decimal prints 1.1", "fn": "displayNum", "args": [1.0499999999999998, 1], "want": "1.1"}
{"case": "899.6 at 0 decimals prints 900", "fn": "displayNum", "args": [899.6, 0], "want": "900"}
{"case": "899.4999999999999 (899.5 on paper) at 0 decimals prints 900", "fn": "displayNum", "args": [899.4999999999999, 0], "want": "900"}
{"case": "43.49999999999999 (43.5 kcal/kg/d on paper) prints 44", "fn": "displayNum", "args": [43.49999999999999, 0], "want": "44"}
{"case": "-0.004 prints 0", "fn": "displayNum", "args": [-0.004], "want": "0"}
{"case": "blank prints —", "fn": "displayNum", "args": [null], "want": "—"}
```

### CR-R-STOCK-ML · stock volumes

Every stock mL is rounded once. Most go through `roundMl`: one decimal, half up (`displayNum(n, 1)`, so the
float tail is cleared first and 0.35 mL prints 0.4). That covers NaCl, Na acetate, Glycophos, KCl, K₂HPO₄, MgSO₄,
Ca gluconate, ZnSO₄, heparin, SMOF, Soluvit, Peditrace, and D50W on a bag with no dead space. Until
2026-10-27 the code used `toFixed`, at 2 decimals for K₂HPO₄, MgSO₄, ZnSO₄ and heparin, and read 0.35 mL
as 0.3. A stock that rounds to 0 mL is `CR-STOCK-ZERO`.
Since 2026-11-16 the amino acid, the WFI (`CR-R-BAG-SUM`) and D50W on a bag with dead space are whole mL,
half up (`roundWholeMl`, `displayNum(n, 0)`). One exception for D50W: on any route but central, an order
at or under the peripheral 12.5 % whose whole mL would put the bag above 12.5 % takes the whole mL below
(17.5 mL in a 70 mL bag is 17, not 18, which is 12.9 %). A bag with no dead space keeps D50W at one
decimal (1.5 mL of D50W in a 10 mL bag of D7.5 %; 2 mL would make it 10 %).
Source: Pp, 2026-10-27: "ของจริง นับทศนิยม 1 ตำแหน่ง เช่น 1.25 > 1.3 ml" (PR #171). Whole mL: the TPN
unit's pharmacists, 2026-11-16: "Dextrose, amino, SWI ขอไม่มีทศนิยม เพราะใช้ syringe scale ใหญ่ในการตวง";
the two D50W exceptions are Pp's, the same day.

```rule
{"rule": "CR-R-STOCK-ML", "kind": "round", "where": [{"file": "calculator.jsx", "line": 21, "has": "const roundMl = (n) => Number(D.displayNum(n, 1));"}, {"file": "calculator.jsx", "line": 28, "has": "const roundWholeMl = (n) => Number(D.displayNum(n, 0));"}, {"file": "calculator.jsx", "line": 2232, "has": "d50wVol = Math.floor(d50wExact + 1e-9);"}]}
{"case": "700 g, no dead space: KCl 0.35 mL prints 0.4, K₂HPO₄ 0.4, MgSO₄ 0.3, ZnSO₄ 0.3", "infant": {"g": 700}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "KCl": 1, "K₂HPO₄": 0.5, "MgSO₄": 4.861, "ZnSO₄": 0.4, "Heparin": 0.5, "10% Ca gluconate": 40}, "expect": {"prints": ["0.7 mEq = 0.4 mL", "P 7.8 mg0.4 mEq = 0.4 mL", "3.4 mg (0.28 mEq) = 0.3 mL", "ZnSO₄ (Zn 1 mg/mL)0.28 mg Zn0.3"]}}
{"case": "1 kg, 100 + 30 → 140 mL of D10.25 % with amino acid 3.35: D50W 28.7 → 29 mL and amino acid 46.9 → 47 mL, whole", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10.25, "10% Amino acid": 3.35}, "expect": {"prints": ["14.4 g in bag → 29 mL (D50W)", "4.7 g in bag = 47 mL"]}}
{"case": "2 kg, 130.45 mL of D20 with no dead space: D50W 52.18 → 52.2 mL, one decimal", "infant": {"g": 2000}, "route": "Central", "fluid": 120, "order": {"Volume(mL/day)": 130.45, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 20, "10% Amino acid": 3.5}, "expect": {"prints": "26.1 g in bag → 52.2 mL (D50W)"}}
{"case": "1 kg, 35 + 30 → 70 mL of D12.5 % peripheral: D50W 17.5 mL is 17, not 18 (12.9 % in the bag)", "infant": {"g": 1000}, "route": "Peripheral", "order": {"Volume(mL/day)": 35, "Dextrose final": 12.5, "10% Amino acid": 0.5}, "expect": {"prints": "8.8 g in bag → 17 mL (D50W)"}}
{"case": "…the same order on a central line: 18 mL", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 35, "Dextrose final": 12.5, "10% Amino acid": 0.5}, "expect": {"prints": "8.8 g in bag → 18 mL (D50W)"}}
```

### CR-R-BAG-SUM · components and water

Components are summed in whole hundredths, then rounded half up to 1 decimal. WFI q.s. = the prepared
volume as printed (1 decimal) − components. Until 2026-11-16 the printed components + WFI equalled the
printed prepared volume exactly. Since then that remainder is whole mL, half up, so components + WFI is
the prepared volume to within half a mL, and the line reads "→", not "="; a remainder below 0 keeps its
exact value, so an over-full bag is still refused (`CR-BAG-OVERFULL`), never rounded to 0.
Source: NF-17, Pp, 2026-10-11 (130.45 mL used to print 87.5 + 42.9 = 130.5). Whole mL: the TPN unit,
2026-11-16: "SWI ขอไม่มีทศนิยม".

```rule
{"rule": "CR-R-BAG-SUM", "kind": "round", "where": [{"file": "calculator.jsx", "line": 2311, "has": "const componentVol = Math.round(componentHundredths / 10) / 10;"}, {"file": "calculator.jsx", "line": 2320, "has": "const wfiExact = parseFloat((Number(D.displayNum(preparedVol, 1)) - componentVol).toFixed(1));"}, {"file": "calculator.jsx", "line": 2321, "has": "const wfiVol = wfiExact < 0 ? wfiExact : roundWholeMl(wfiExact);"}]}
{"case": "130.45 mL, no dead space, Ca 37: 64 + 67 → 130.5 (66.5 left of the printed 130.5, not 66.45 of 130.45)", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 130.45, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "20% NaCl": 2, "KCl": 1, "10% Ca gluconate": 37, "Heparin": 0.5}, "expect": {"prints": "Components 64 mL + WFI 67 mL → 130.5 mL prepared"}}
{"case": "700 g: ten stocks of 47.4 mL, 52.6 left, WFI 53", "infant": {"g": 700}, "route": "Central", "order": {"Volume(mL/day)": 100, "ปริมาตรคาสาย (dead space)": 0, "Dextrose final": 10, "10% Amino acid": 3, "KCl": 1, "K₂HPO₄": 0.5, "MgSO₄": 4.861, "ZnSO₄": 0.4, "Heparin": 0.5, "10% Ca gluconate": 40}, "expect": {"prints": "Components 47.4 mL + WFI 53 mL → 100 mL prepared"}}
```

### CR-R-LIPID-WHOLE-ML · the lipid syringe to a whole mL, on a tap

Tapping Step 3's "Lipid volume" rounds the 20 % lipid syringe (`CR-U-FLUID`'s 0.2 g/mL, no overfill) to the
nearest whole mL/day, half up, and sets 20 % lipid to the dose that volume gives: mL × 0.2 ÷ kg. The pump
rate (`CR-R-PUMP-RATE`), g/kg/h (`CR-LIPID-RATE`), lipid kcal and the printed order follow from that dose. A
tap never makes a critical lipid line the typed dose did not have: where the nearest mL would take the dose
above 4.0 g/kg/d (`CR-LIPID-IV-MAX`) or the g/kg/h above 0.17, the whole mL below is used (again, until
neither holds). Only these two lipid lines are guarded: a tap moves energy by about 1 kcal (up to 2 where it
rounds down) and NPE:AA a
little, which can still tip a near-edge Energy or NPE:AA line, and Pp wants no guard for those (2026-11-18,
Q22: "ไม่ต้องกัน"). A dose typed above 4.0 g/kg/d already rounds **down**, to the whole mL below it, never
up (the same answer: "ถ้าไขมันเกิน 4.0 อยู่แล้ว ให้ปัดลง"): 4.5 g/kg/d at 1.68 kg is 37.8 mL and becomes
37 mL, 4.4, where until 2026-11-18 it became 38 mL, 4.52. The whole mL is counted on the 0.1 mL the TPN room
measures (4.4 g/kg/d is 36.96 mL, measured 37.0, and stays 37), and a dose above 4.0 that already measures a whole mL
is left as typed. At or under 4.0 the nearest mL stays. Both guards grade the dose the tap returns, as the
Calculator will grade it once set (the dose at 2 or 3 decimals and its own syringe volume), and grade the
typed dose the same way, so a second tap never changes the dose. Where even 1 mL would cross a guard (a
tiny infant on lipid over 5 h or less) the dose is left as typed. Until 2026-11-18 they graded the unrounded
dose: at 1,430 g over 16 h a tap on 2.73 g/kg/d returned 2.8, which reads 0.18 g/kg/h and critical, and at
310 g over 20 h a second tap took 3.87 down to 3.23 (new-agent re-check of this change). Vitalipid
is untouched: at least 1 mL whenever lipid is ordered (`CR-VITALIPID-CAP`). Under 0.5 mL
there is no whole mL and the dose is left as typed. The dose is kept to 2 decimals, else 3, whichever still
gives that whole mL at 0.1 mL (`CR-R-STOCK-ML`); 3 always does up to 8 kg, and the order prints the lipid dose
to 3 decimals so the printed dose and mL agree. Nothing rounds until the tap; a toast names the mL and the
dose before and after.
Source: Pp, 2026-11-06: "ถ้ากดที่ลิพิตโวลุ่มจะ rounding ให้ หน่วยเป็น ml/day และย้อนกลับไปคำนวณ"; asked, she
chose the nearest whole mL, and the whole mL below where rounding would cross 4.0 ("so a tap never creates a
critical alert"). The g/kg/h ceiling, the 0.5 mL floor and the 3-decimal print: Vera on this PR, for Pp to
confirm. Not a clinical threshold.

```rule
{"rule": "CR-R-LIPID-WHOLE-ML", "kind": "round", "where": [{"file": "data.js", "line": 1727, "has": "function lipidDoseAtWholeMl(lipidPerKg, wtKg, { hours = 24, vitalipidMl = 0 } = {}) {"}, {"file": "calculator.jsx", "line": 1316, "has": "const roundLipidToWholeMl = () => {"}]}
{"case": "1.68 kg, 2 g/kg/d = 16.8 mL: 17 mL, 2.02 g/kg/d", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [2, 1.68, {"vitalipidMl": 6}], "want": 2.02}
{"case": "580 g, 3.7 g/kg/d = 10.7 mL: 11 mL is 0.18 at the pump but 0.16 over the 24 h ordered, so amber, and the tap keeps the nearest mL", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [3.7, 0.58, {"hours": 24, "vitalipidMl": 2}], "want": 3.79}
{"case": "1.68 kg, 2.02 g/kg/d is 17 mL already: unchanged", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [2.02, 1.68, {"vitalipidMl": 6}], "want": 2.02}
{"case": "1.68 kg, 3.9 g/kg/d = 32.8 mL: 33 mL, 3.93", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [3.9, 1.68, {"vitalipidMl": 6}], "want": 3.93}
{"case": "1.68 kg, 4 g/kg/d = 33.6 mL: 34 mL would be 4.05, so 33 mL, 3.93", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4, 1.68, {"vitalipidMl": 6}], "want": 3.93}
{"case": "1.71 kg, 4 g/kg/d = 34.2 mL: 34 mL, 3.98", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [4, 1.71, {"vitalipidMl": 6}], "want": 3.98}
{"case": "1.68 kg, 4.5 g/kg/d (already over 4) = 37.8 mL: down to 37 mL, 4.4 (38 mL, 4.52, until 2026-11-18)", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.5, 1.68, {"vitalipidMl": 6}], "want": 4.4}
{"case": "1.68 kg, 4.02 g/kg/d (just over 4) = 33.8 mL: down to 33 mL, 3.93", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.02, 1.68, {"vitalipidMl": 6}], "want": 3.93}
{"case": "1.68 kg, 4.4 g/kg/d = 36.96 mL, measured 37.0: a second tap leaves 37 mL, 4.4 (not 36 mL, 4.29)", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.4, 1.68, {"vitalipidMl": 6}], "want": 4.4}
{"case": "210 g, 4.76 g/kg/d = 4.998 mL, measured 5.0: stays 5 mL, 4.76 (not 4 mL, 3.81)", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.76, 0.21, {"vitalipidMl": 1}], "want": 4.76}
{"case": "1,430 g, 2.73 g/kg/d over 16 h = 19.5 mL: 20 mL is 2.8, 0.18 g/kg/h and critical, so 19 mL, 2.66 (it returned 2.8 until 2026-11-18)", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [2.73, 1.43, {"hours": 16, "vitalipidMl": 5}], "want": 2.66}
{"case": "310 g, 4.01 g/kg/d over 20 h = 6.2 mL: 6 mL, 3.87", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.01, 0.31, {"hours": 20, "vitalipidMl": 1}], "want": 3.87}
{"case": "…and a second tap leaves 3.87 (it went to 5 mL, 3.23)", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [3.87, 0.31, {"hours": 20, "vitalipidMl": 1}], "want": 3.87}
{"case": "200 g, 0.5 g/kg/d over 3 h = 0.5 mL: 1 mL is 1 g/kg/d, 0.33 g/kg/h and critical, so left as typed", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [0.5, 0.2, {"hours": 3, "vitalipidMl": 1}], "want": 0.5}
{"case": "1 kg, 4.2 g/kg/d = 21 mL, whole already: unchanged", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [4.2, 1, {"vitalipidMl": 4}], "want": 4.2}
{"case": "400 g, 3.4 g/kg/d over 20 h (0.17): 7 mL would be 0.18, so 6 mL, 3", "side": "outside", "fn": "lipidDoseAtWholeMl", "args": [3.4, 0.4, {"hours": 20, "vitalipidMl": 1}], "want": 3}
{"case": "3.5 kg, 1.5 g/kg/d = 26.25 mL: 26 mL needs 3 decimals, 1.486", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [1.5, 3.5, {"vitalipidMl": 10}], "want": 1.486}
{"case": "400 g, 0.2 g/kg/d = 0.4 mL: under 0.5 mL, left as typed", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [0.2, 0.4, {"vitalipidMl": 1}], "want": 0.2}
{"case": "430 g, 1 g/kg/d = 2.15 mL: 2 mL, 0.93", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [1, 0.43, {"vitalipidMl": 1}], "want": 0.93}
{"case": "no lipid: nothing to round", "side": "inside", "fn": "lipidDoseAtWholeMl", "args": [0, 1.68], "want": null}
{"case": "1,680 g on 2.02 g/kg/d prints 17 mL", "infant": {"g": 1680}, "route": "Central", "order": {"Volume(mL/day)": 200, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2.02}, "expect": {"shows": "17 mL/day", "prints": "2.02 g/kg/d = 17 mL"}}
{"case": "3,500 g on 1.486 g/kg/d prints 1.486 = 26 mL", "infant": {"g": 3500}, "route": "Central", "order": {"Volume(mL/day)": 400, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 1.486}, "expect": {"prints": "1.486 g/kg/d = 26 mL"}}
```

### CR-R-PUMP-RATE · pump rates at 0.1 mL/hr, and how long they run

Both pumps set to 0.1 mL/hr: the TPN aqueous pump (its delivered volume over 24 h) and the lipid pump (the
lipid bag over the hours typed). The rate is the nearest 0.1 (half up); where that would run the volume past
24 h, it is rounded up to the next 0.1 instead. Step 3, the copied order, the printed order and Center Point
show the rate and the hours it actually runs (volume ÷ rate, 1 decimal): 100 mL is 4.2 mL/hr for 23.8 h,
130 mL is 5.5 mL/hr for 23.6 h (5.4 would run 24.1 h). The TPN pump's volume and every dose are unchanged; the
pump stops when the bag is empty. Lipid g/kg/h is graded on those hours (`CR-LIPID-RATE`); GIR is still
over 24 h (1,440 min). On a small TPN bag the round-up stops the pump hours early: 12.1 mL is 0.6 mL/hr for
20.2 h, and while it runs the glucose rate is 24 ÷ 20.2 = 19 % above the GIR on screen (Vera on this change).
The ward sets no volume limit on the TPN pump (Pp, 2026-11-10): it runs the rate for 24 h and draws the extra from
the dead space, so the hours above do not apply to it and Step 3 no longer shows them. Where 24 h at the rate gives
5 % or more above the volume ordered, Step 3 says "24 ชม. ได้ X mL เกิน Y mL (Z%)" under Rate and the alert list
carries the info line "TPN rate gives more than ordered". No figure changes (Pp, 2026-11-10, Q21); the 5 % is the
agent's default, for her to change.
The hours typed into the lipid card are held at the same `PUMP_MAX_HOURS`, and its hint reads "1–24 h"
from it. That cap is older than the pump rule: lipid hangs 24 h at most (TPN team, 2026-09-28, with the
typed hours). Since 2026-11-10 both read the one constant; the cap is also what keeps a lipid run at or
under 24 h, since `pumpRate` holds that only for hours of 24 or fewer.
Source: Pp, 2026-11-06: "Pump rate ให้ปรับเป็นทศนิยม 1 ตำแหน่ง และแจ้ง infusion in กี่ hr ให้ ถ้าเกิน 24 ชม.
ให้ปัดเพิ่ม rate แทน ให้ไม่เกิน"; asked, she chose 24 h as the limit (not the hours typed) and both pumps.
Not a clinical threshold.

```rule
{"rule": "CR-R-PUMP-RATE", "kind": "round", "coded": {"PUMP_MAX_HOURS": 24, "TPN_OVER_NOTE_PCT": 5}, "where": [{"file": "data.js", "line": 1665, "has": "const PUMP_MAX_HOURS = 24;"}, {"file": "data.js", "line": 1666, "has": "function pumpRate(volMl, hours = 24) {"}, {"file": "calculator.jsx", "line": 2604, "has": "const tpnPump = D.pumpRate(totalTPN_mL, 24);"}, {"file": "calculator.jsx", "line": 1245, "has": "if (r >= 1) setLipidDripHours(Math.min(r, D.PUMP_MAX_HOURS));"}]}
{"case": "100 mL over 24 h: 4.2 mL/hr", "side": "inside", "fn": "pumpRate", "args": [100, 24], "want": {"rate": 4.2, "hours": 23.80952380952381}}
{"case": "130 mL: 5.4 would run 24.07 h, so 5.5", "side": "outside", "fn": "pumpRate", "args": [130, 24], "want": {"rate": 5.5, "hours": 23.636363636363637}}
{"case": "lipid bag 22.8 mL over 24 h: 0.95 rounds half up to 1, 22.8 h", "side": "inside", "fn": "pumpRate", "args": [22.8, 24], "want": {"rate": 1, "hours": 22.8}}
{"case": "lipid bag 22.8 mL over 16 h: 1.4 mL/hr runs 16.3 h (only 24 h forces it up)", "side": "inside", "fn": "pumpRate", "args": [22.8, 16], "want": {"rate": 1.4, "hours": 16.28571428571429}}
{"case": "1 mL over 24 h: 0.04 is 0.0, so 0.1 mL/hr, 10 h", "side": "outside", "fn": "pumpRate", "args": [1, 24], "want": {"rate": 0.1, "hours": 10}}
{"case": "no volume: no pump", "side": "inside", "fn": "pumpRate", "args": [0, 24], "want": null}
{"case": "a small bag: 12.1 mL is 0.5 for 24.2 h, so 0.6 mL/hr, 20.2 h (Q21)", "side": "outside", "fn": "pumpRate", "args": [12.1, 24], "want": {"rate": 0.6, "hours": 20.166666666666668}}
{"case": "12.5 mL at 0.6 mL/hr for 24 h gives 14.4 mL: 1.9 mL, 15 % more", "side": "outside", "fn": "tpnOverDelivery", "args": [12.5], "want": {"givenMl": 14.4, "extraMl": 1.9, "pct": 15}}
{"case": "13.7 mL at 0.6 mL/hr gives 14.4 mL: 5 % is said", "side": "outside", "fn": "tpnOverDelivery", "args": [13.7], "want": {"givenMl": 14.4, "extraMl": 0.7, "pct": 5}}
{"case": "13.8 mL at 0.6 mL/hr gives 14.4 mL: 4 % is not", "side": "inside", "fn": "tpnOverDelivery", "args": [13.8], "want": null}
{"case": "100 mL at 4.2 mL/hr gives 100.8 mL: nothing to say", "side": "inside", "fn": "tpnOverDelivery", "args": [100], "want": null}
{"case": "no volume: nothing to say", "side": "inside", "fn": "tpnOverDelivery", "args": [0], "want": null}
{"case": "1 kg, TPN 12.5 mL: Step 3 says 24 h gives 14.4 mL, 1.9 mL more", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 12.5, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"alert": "TPN rate gives more than ordered", "level": "info", "shows": ["· 24 ชม. ได้ 14.4 mL เกิน 1.9 mL (15%)", "run 15 % above the figures shown"]}}
{"case": "1 kg, TPN 100 mL: no over-delivery line", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"no_alert": "TPN rate gives more than ordered"}}
{"case": "1 kg, TPN 100 mL: Step 3 shows 4.2 mL/hr; the TPN pump runs 24 h", "infant": {"g": 1000}, "route": "Central", "order": {"Volume(mL/day)": 100, "Dextrose final": 10, "10% Amino acid": 3}, "expect": {"shows": "= 100 mL/day"}}
{"case": "1.68 kg, lipid 2 g/kg/d: 16.8 + 6 = 22.8 mL, 1 mL/hr, infusion 22.8 h, printed", "infant": {"g": 1680}, "route": "Central", "order": {"Volume(mL/day)": 200, "Dextrose final": 10, "10% Amino acid": 3, "20% lipid": 2}, "expect": {"shows": "22.8 mL/day · infusion 22.8 h", "prints": "Rate 1 mL/hr, infusion 22.8 h"}}
```

---

## Amber alerts (2026-12-18)

Pp, 2026-12-18 (product decision "Waiting-list review", from the insight review item "alert สีเหลืองต้องมี
action และร่องรอย หรือเอาออก"): an amber alert that asks for no action and leaves no trace is removed, not
logged. No amber line was saved with an order; only a critical's title is (`critOverride`). Asked which go,
she chose by group:

- **A line that repeats an amber tile goes; the tile stays amber.** "GIR off target", "Protein / Energy /
  Lipid / Sodium / Potassium / Magnesium / Calcium / Phosphorus off target" (and the oral-supplement totals),
  "Ca:P ratio off target" (and its "(TPN)" and "(รวม oral supp)" forms), "Protein : Energy off target",
  "NPE:AA off target" (the IV figure below 20 and the total below 24; `NPE_IV_WARN_LO` is gone). Every band
  and the answers that set it (Q5–Q7, Q9, Q10, Q13–Q15, Q23, Q25–Q28) still grade the tile.
  The bag's NPE:AA below 20 had no tile of its own (the NPC : Protein tile grades the total with feeds), so on a
  TPN + feed day with the bag at 12–19 and the total at 24 or more nothing flags the bag. Pp, asked on PR #340
  (2026-12-18), kept it removed: "เอาออกตามเดิม". Below 12 stays red (`NPE_IV_CRIT_LO`).
- **A guard against a typing slip or a forgotten order turns red, with a reason**: `CR-HEPARIN`,
  `CR-AA-MISSING`, `CR-MEN-MAX`, `CR-NO-TPN-PLAN`. Titles unchanged; `noPrintAck` (a reason at Submit, no
  tick before Print), as most reason-only criticals since 2026-12-01. Pp, asked on PR #340 (2026-12-18), Heparin
  first: "ขอเหตุผลอย่างเดียว".
- **A caution near a limit goes**: "K⁺ concentration high" (`CR-K-BAG-RED`; the K⁺ in bag tile still turns
  amber above 40 / 60 mEq/L), "Lipid rate near the ceiling" (`CR-LIPID-RATE`; the lipid card's g/kg/h still
  turns amber), and two rules with nothing left to grade:
  - **CR-VITD** · oral vitamin D above 1,000 IU/day (`VIT_D_MAX_IU_DAY`, nutrition unit 2026-10-25). The
    constant stays: the Reference page prints it as ESPGHAN's maximum.
  - **CR-CAPHOS-COMPAT** · calcium with K₂HPO₄ in one bag, "Calcium–phosphate compatibility not calculated"
    (pharmacy checks it).
- The ward pages (the Alerts page, with its per-device acknowledge, and "TPN ทั้งหอ") keep their amber
  flags for now: Pp chose to change the Calculator alone in this PR.

## Not in this file

- The ward's TPN page, "TPN ทั้งหอ" (`D.wardTpnRow`), flags a saved order: AA and lipid in preterm infants (a No TPN
  order too, as AA 0), GIR with `girStatus` (`CR-GIR-MAX`), PN still ordered at NICE's EN line (NG154 recs 1.8.2 and
  1.8.3), each graded as the page prints it. A low GIR is not flagged while the order's counted feed is more than half
  its prescribed fluid (`D.girLowExemptByFeeds`, Pp 2026-12-04); the Alerts page does the same. Display only, not calculator limits:
  `REFERENCE.md` § The ward's TPN page, `test/verify-ward-tpn-page-1115.cjs`.
- The ward Alerts page (`app.jsx`) grades a saved GIR with `girStatus` (`CR-GIR-MAX`), leaving out a low GIR with feeds
  above half the day's fluid (`D.girLowExemptByFeeds`, 2026-12-04), and adds growth and
  weighing alerts of its own (`GROWTH_VEL_TARGET`, `GROWTH_VEL_CRITICAL` in `data.js`); those are not
  calculator limits.
- Fenton and WHO growth references (`FENTON_*`, `WHO_*_LMS`): display only, `docs/CLINICAL_CONSTANTS.md`.
- The backend's plausibility bounds on every saved field (`gas-backend.gs` `_checkRange`): input
  validation, `test/verify-input-validation.cjs`.

## Questions for Pp

Each names the rule it belongs to. The answer is Pp's, and the TPN team's where the number is theirs.
An answered question keeps its evidence, so it can be reopened.

- **Q1 · `CR-K-BAG-MAX`, `CR-K-BAG-RED`:** answered, Pp 2026-10-28: keep as is for now. Central K⁺ maximum 200 and central amber 60 mEq/L have no
  published source; Fanaroff (Therapeutic Agents p. 8) and IWK give 120 as the central maximum, ANMF 80.
  On a peripheral line 40–60 is orderable with an amber tile (an amber line until 2026-12-18), where Fanaroff and ANMF call 40 the
  maximum (IWK 60). Every source is for KCl or maintenance fluid; none is for a PN bag.
- **Q2 · `CR-BAG-OVERFULL`:** answered, Pp 2026-10-28: "ถ้า WFI ติดลบ ให้ ไม่สามารถสั่งได้". A bag whose
  stocks exceed its volume was a critical alert, so a typed reason sent pharmacy a form with a negative WFI;
  it is now a stop, like the 1,250 mL bottle.
- **Q3 · `CR-NPE-AA`:** answered, Pp 2026-10-28: keep as is for now. The ≥ 24 kcal/g target sits below the 30–40 kcal/g minimum in ESPGHAN 2018,
  Avery and the Thai CPG, and under Moltu's > 25; no source states NPC:N 150:1. The caution at 20 has no
  source, and red at 12 matches only the bottom of the Thai CPG's 12–16 for critical illness. Should 12
  apply to every infant?
- **Q4 · `CR-VITALIPID-CAP`:** answered, Pp 2026-12-18: "บันทึกคำตอบแล้วปิดเลย", after a web search she asked
  for in place of pharmacy's reply, so SMOF 20 % stays as coded. In the Australian Vitalipid N PI (Fresenius
  Kabi, revised 2022-06-01), §4.2's dosing sentence adds the infant product to Intralipid 10 % or 20 %, and
  the Compatibility paragraph in the same section says compatibility of Vitalipid N Adult and Infant "has been demonstrated" with
  SMOFlipid, Intralipid and Soluvit N, among others; it gives a volume (10 mL per 500 mL SMOFlipid) for the
  adult product only. The NZ SMOFlipid data sheet (revised 2021-09-07) lists only Vitalipid N Adult (0–10 mL
  in 250–500 mL). The Thai label has not been read: a web search lists the product in the Thai FDA drug
  database as 2C 5/46(N), held by Fresenius Kabi Thailand, but that page did not load. Before: both labels read (HPRA, Singapore) say to add it only to Intralipid 10 % or 20 %,
  and KCMH gives SMOF 20 %.
- **Q5 · `CR-TGT-NA`, `CR-TGT-K`:** answered, Pp 2026-11-20: "แยกตาม Table 3", so from DOL 8 Na and K follow
  Jochum Table 3's three rows (the term row from PMA 37 weeks at 1,500 g or more, Q23; with no GA, 2,500 g). Before: from DOL 8 Jochum gives Na 3–5 (preterm) and 2–3 (term) and K by weight;
  NeoFeed kept Na 2–5 and K 2–3 at or above 1,500 g until the term rows were decided.
- **Q6 · `CR-TGT-CAP`:** answered, Pp 2026-11-18: "Ca:P ที่เท่ากับ 1.7", so 1.7 on paper is in range; the
  ratio is graded with float noise stripped. Before: a Ca:P that is exactly 1.7 on paper (Ca 52.7 with P 31 mg/kg) grades High from
  float noise, beside a printed "1.7:1" and a range "1–1.7". K⁺ and the typed weight strip that noise.
- **Q7 · `CR-TGT-CAP`:** answered, Pp 2026-11-20: "แคบลงช่วง DOL 1–7", so DOL 1–7 is 1.0–1.3 by mass and
  the "ESPGHAN molar 0.8–1.3" comment is corrected. Before: Mihatsch R 8.12 gives molar 0.8–1.0 (about 1.0–1.3 by mass) in early PN, and the
  Thai CPG the same; NeoFeed's band reached 1.7 by mass from day 1, and its code comment cited "ESPGHAN
  molar 0.8–1.3", which the guideline does not say.
- **Q8 · `CR-U-ENERGY`:** answered, Pp 2026-11-18: "ESPGHAN กับ Thai CPG ใช้ 10", so IV lipid counts 10
  kcal/g from `CONSTANTS_VERSION` 2026-11-18.1. Before: lipid counts 9 kcal/g, the KCMH sheet's Atwater figure; ESPGHAN's lipid chapter
  gives a 20 % emulsion 2.0 kcal/mL (10 kcal/g) and the Thai CPG 10 kcal/g, so total energy reads about
  1 kcal low per g of lipid.
- **Q9 · `CR-GIR-MAX`:** answered, Pp 2026-11-18: "ใช้ 2.5 ทั้งหมด", so the amber floor is 2.5 for every
  infant, preterm included. Before: the amber floor of 4 mg/kg/min applies to term infants too; Mesotten R 5.4 and the
  Thai CPG put the term minimum at 2.5, so a term infant at 2.5–4 shows amber.
- **Q10 · `CR-PROTEIN-MAX`:** answered, Pp 2026-11-18: "PN amino acid เกิน 3.5 ขึ้น amber ไม่ใช่ critical
  (เส้น critical 4.5 รวมนมคงเดิม)". As coded, with cases added. The 4.5 g/kg/d critical line counts TPN and feed together, so parenteral
  amino acid of 3.5–4.5 shows amber only; van Goudoever R 3.3 keeps PN above 3.5 to trials, and
  Fanaroff ch 42 caps parenteral protein at 3.5.
- **Q11 · `CR-LIPID-RATE`:** answered, Pp 2026-11-18: "ปรับตามนั้น", so the 0.13 amber is gone and infants
  use 0.17. Before: the 0.13 g/kg/h amber is the Thai CPG's ceiling for children over 1 year
  (infants 0.17); over 24 h it fires from about 3.1 g/kg/d, which Lapillonne R 4.3 allows.
- **Q12 · `CR-K-IV-MAX`:** answered, Pp 2026-11-20: "Q12-14 ok", kept as coded. IV K⁺ is critical only above 5 mEq/kg/d at every weight; Jochum reaches 5 only for
  preterm infants under 1,500 g, so term and ≥ 1,500 g infants can get 3–5 with an amber line only. No
  source states a maximum.
- **Q13 · `CR-TGT-KCAL`, `CR-KCAL-MAX` (gone, Q38):** answered, Pp 2026-11-20: "Q12-14 ok", kept as coded. PN energy DOL 3–7 at 70–100 is above Moltu (60–80) and Avery
  Table 60.1; DOL 1–2 at 45–55 is a day-1 floor in Joosten R 2.4, not a range; term rows are not coded;
  and 160 is an enteral ceiling, so PN-only energy of 120–160 shows amber only.
- **Q14 · `CR-TGT-PROTEIN`:** answered, Pp 2026-11-20: "Q12-14 ok", kept as coded. The DOL-1 band tops out at 2.5 (the Thai CPG's; ESPGHAN gives only a floor),
  so Avery's 2–3 and Fanaroff's 2.5–3.0 day-1 starts show amber; term infants' own cap of 3.0 (R 3.4) is
  not coded.
- **Q15 · `CR-TGT-LIPID`:** answered, Pp 2026-11-20: "1.0–2.0 g/kg/d" for DOL 1. Before: DOL 1 at 0.5–1.0 g/kg/d had no source as a day-1 dose; ESPGHAN 2018 sets none,
  Avery starts at 2 and Fanaroff at 3.
- **Q16 · `CR-U-OSM`:** answered, Pp 2026-12-18: "บันทึกคำตอบแล้วปิดเลย", after a web search she asked for
  in place of pharmacy's reply, so the formula stays as coded. Its factors are those of the A.S.P.E.N.
  Practice Manual equation as printed in Valero Zanuy 2015 (Nutr Hosp 32:2757, PMID 26667731), Table I:
  100 per % amino acid, 50 per % glucose, 1.7 per g fat, 1.4 per mEq calcium gluconate, 1 per mEq magnesium
  sulfate, 2 per mEq of each Na and K salt. The paper credits it to Strausburg K, "Parenteral Nutrition
  admixture", *The ASPEN Nutrition Support Practice Manual* (1998), section III, ch. 8; the manual itself has
  not been read, and the paper names no patient group for it. NeoFeed has no fat term (the lipid runs in its
  own syringe). On that hospital's 12 standard PN solutions it read below measured osmolality by 9.5 % on
  peripheral PN and 20.8 % on central PN. Before:
  no published source found, and the only known origin was the KCMH worksheet.
- **Q17 · `CR-U-SWITCH`:** answered, Pp 2026-11-18: "หรือ", so the switch follows Avery and the Thai CPG:
  120 mL/kg/d or 75 % of needs, whichever is reached first; asked what "needs" counts, she chose energy and
  protein (75 % of 115 kcal and of 3.5 g/kg/d). Before: the switch to enteral targets at 100 mL/kg/d has no source; Avery keeps PN to
  120 mL/kg/d or 75 % of needs, the Thai CPG 75 %, and WHO's 100 is when to start fortifier.
- **Q18 · `CR-EN-FEEDS-MAX`:** answered, Pp 2026-11-20: "ยังไม่มีนโยบายกินทุก 2 ชม.", and "สั่งไม่ได้": one feed
  above 8 a day is refused too. Before: the 8-a-day limit was checked only when there were two feeds.
- ~~**Q19 · `CR-VITALIPID-CAP`:** rounded down, a lipid order below 250 g gets 0 mL of Vitalipid.~~
  Answered by Pp, 2026-10-28: at least 1 mL whenever lipid is ordered.
- ~~**Q20 · `CR-NO-TPN-EN`:** "มากกว่า 80ml/kg/day หรือตาม fluid requirement ตามวัน": the lower or the higher
  of 80 and the day's requirement, and does exactly 80 pass?~~ Answered by Pp, 2026-11-01: the lower of
  the two, as coded (a preterm on DOL 6 on clears the red line at 80, and `CR-NO-TPN-PLAN` names the gap to
  the plan), and 80 itself passes. Earlier the same day: below the bar Submit asks a reason, not a stop.

- **Q21 · `CR-R-PUMP-RATE`:** answered, Pp 2026-11-10: the TPN pump has no volume limit, so it runs on; say how much more it gives. Rounding the TPN pump rate up stops a small bag hours early (12.1 mL: 0.6 mL/hr,
  20.2 h), while GIR is still graded over 24 h, so the glucose rate while the pump runs is up to about a fifth
  above the GIR shown. Show the gap ("หยุด N h ก่อนถุงใหม่"), grade GIR over the pump's hours, or accept it?
- **Q22 · `CR-R-LIPID-WHOLE-ML`:** answered, Pp 2026-11-18: "ไม่ต้องกัน แต่ถ้าไขมันเกิน 4.0 อยู่แล้ว
  ให้ปัดลง": no guard for Energy or NPE:AA; a dose already above 4.0 rounds down to the whole mL below.
  Before: the tap guards only the two lipid lines (4.0 g/kg/d, 0.17 g/kg/h). Should it also
  never tip Energy above 160 or NPE:AA below 12, and should a dose already above 4.0 round toward the limit (the
  whole mL below) rather than to the nearest?
- **Q23 · `CR-TGT-NA`, `CR-TGT-K`:** answered, Pp 2026-11-20: "ใช้ GA", then "ดู PMA ด้วย", and of the
  options "PMA ≥ 37 wk และ ≥ 1,500 g": the term row from PMA 37 weeks at 1,500 g or more; with no GA, 2,500 g.
  Before: from DOL 8 the term row went to an infant of 2,500 g or more (held at
  birth weight), the fluid tier's term. Jochum's rows are by gestation, and `patient.ga` is known: a 34-week
  infant born at 2,600 g reads term (Na 2–3, K 1.5–3, not 3–5 and 1–3), and so does an ex-preterm infant who
  grows past 2,500 g. Keep weight, or read term from GA (`isPretermGa`)? (Vera, 2026-11-20.)
- **Q24 · `CR-TGT-FLUID`, `CR-NO-TPN-EN`:** answered, Pp 2026-11-20, in two steps. First, of the options, "GA ≥ 37
  และ ≥ 2,500 g" (after "ใช้ น้ำหนัก ร่วมกับ GA ลองเช็ค fanaroff avery"); then, seeing the default plan move: "ลองเช็คอีกที
  มันใกล้ๆกับ term เอาตามน้ำหนัก อ้างอิงตาม fanaroff and avery", and of the options "ตาม Avery/Fanaroff ทั้งตาราง",
  "Fanaroff Table 96.1", 1,000 g on "แถว 750–1,000 g", and "ขอบล่างของช่วง" for the default plan. So fluid is Fanaroff
  Table 96.1 by weight only. Before: the fluid term tier was 2,500 g by weight alone,
  so a 34-week infant of 2,600 g had term fluid (DOL 1 40–60) and Avery and Fanaroff give no term row.
- **Q25 · `CR-TGT-NA`:** answered, Pp 2026-11-20: of the options, "ใช้แถว term": Jochum's term rows on DOL 3–7 too
  (D3 0–2, D4–5 1–3, D6–7 2–3). Before: a term infant had the preterm rows to DOL 7.
- **Q26 · `CR-TGT-FLUID`, `CR-TGT-NA`, `CR-TGT-K`:** answered, Pp 2026-11-20: "ย้ายตามแหล่งอ้างอิง": 1,500 g itself is
  on the lighter row, as Jochum, Avery and Fanaroff put it. Before: 1,500 g read as > 1,500 g. On the Na/K term row,
  Pp first said "คงแถว term" (1,500 g term) and, in the parent session the same day, "ต้องเกิน 1,500 g"; asked which
  holds, she chose "ต้องเกิน 1,500 g": the term row needs more than 1,500 g.
- **Q27 · `CR-TGT-CAP`:** answered, Pp 2026-11-20: "คิดจาก TPN อย่างเดียว": the DOL 1–7 band is graded on the TPN bag
  alone. Before: bag + counted feed, so TPN plus a preterm formula (about 1.7–1.8 by mass) went amber (Vera).
- **Q28 · `CR-TGT-P`:** answered, Pp 2026-11-22: "enteral phosphorus stays at 70". The enteral band stays
  70–115 mg/kg/d; no code changes. Embleton 2023 Table 1 (JPGN 76, p. 250) prints phosphorus 2.2–3.7 mmol/kg/d,
  which is 68–115 mg (× 30.97), and the code's own comment reads "68–115 mg/kg/day → [70, 115]". An enteral
  phosphorus of 68–69.9 mg/kg/d therefore shows amber inside the source's range. Found by the guideline watch of
  2026-11-21 on the live code; two readers read the same figures
  (`.claude/skills/neofeed-guideline-watch/audits/2026-11-21.md`, row 92).
- **Q29 · `CR-VITALIPID-CAP`:** answered, Pp 2026-12-18: "คง 4 mL/kg ไว้", so 4 mL/kg/d (at most 10 mL/day)
  stays as coded, without waiting for the Thai label. Before: found 2026-12-18 while answering Q4. The Australian
  Vitalipid N PI (revised 2022-06-01) §4.2 gives Vitalipid N Infant "1 mL per kg bodyweight per day", at most
  10 mL; the HPRA SmPC (2022), which NeoFeed follows, gives 4 mL/kg/d up to 2.5 kg and 10 mL/day above it. The
  Thai-registered label has not been read.

- **Q30 · `CR-TGT-CA`, `CR-TGT-P`, `CR-TGT-MG`, `CR-TGT-CAP`:** answered, Pp 2026-12-25: "ตามที่แนะนำ", to the
  recommendation that a term infant (then the Na/K term row; GA at birth since Q34) has PN Ca 30–60, P 20–40 and Mg 2.4–5 mg/kg/d, and Ca:P 1.0–1.7
  from DOL 1. Before: every infant had the preterm rows, so a term infant at the guideline's maximum read Low from
  DOL 8, and at mid-range (Ca 45 / P 30) High on DOL 1–7. The enteral bands stay the preterm ones for every infant.
- **Q31 · `CR-TGT-CAP`:** answered, Pp 2026-12-25: the preterm Ca:P colour "อาจจะปรับให้เหมาะสมตามguideline"; of the
  options she chose 1.3–1.8 from DOL 8. No source prints a range: 1.7 is the optimum.
- **Q32 · `CR-CAP-NO-P`:** answered, Pp 2026-12-25: no red line on DOL 1–3.
- **Q33 · `CR-TGT-CAP`:** answered, Pp 2026-12-25: "ตามแนะนำทั้งสองข้อ", to widening 1.3–1.8 to 1.25–1.85. With 1.3–1.8,
  Ca 64 / P 50 (1.28) and Ca 140 / P 108 (1.296), the ends of the PN bands paired, read Low, and Enfalac Premature (1.82) High.
- **Q34 · `CR-TGT-CA`, `CR-TGT-P`, `CR-TGT-MG`, `CR-TGT-CAP`:** answered, Pp 2026-12-25, the same reply: term by GA at birth of 37
  weeks or more, not PMA. By PMA, GA 28+0 at 1,600 g went from Ca 64–140 to 30–60 between DOL 63 and 64, with the risk
  of metabolic bone disease still there. Na and K stay on PMA (Q23).
- **Q35 · the same four:** answered, Pp 2026-12-25: "คงแบบเดิม". The 1,500 g line stays, read on the held weight, so a term infant
  born small, GA 38+0 at 1,400 g, has the preterm rows until more than 1,500 g, then the term ones (Ca 64–140 to 30–60).
- **Q36 · `CR-GIR-MAX`:** answered, Pp 2026-12-25: "ทำเรื่อง GIR ตามที่แนะนำ", to the recommendation that the GIR target
  line split preterm from term and day 1 from day 2 on, with the colours (2.5–12) and the ceiling of 12 unchanged.
- **Q37 · `CR-TGT-PROTEIN`:** answered, Pp 2026-12-25: a term infant's amino acid "ให้ใช้ตาม CPG", but if NeoFeed's
  figure counts the feed as well, one band that joins the two, "เช่น 1.5 ถึง 3.5". It does count the feed.
- **Q38 · `CR-TGT-KCAL`:** answered, Pp 2026-12-25: "เอเนอร์จี้ฝั่งสูงไม่น่าจะมีแดงหรือเปล่า", then "ทำเลย" to amber only, with
  no reason asked. What goes with it: an energy above 160 from a typing slip is no longer asked about on this figure.
- **Q39 · `CR-TGT-FLUID`:** answered, Pp 2026-12-25: "ทำเลนส์กว้างๆโดยรวบทั้ง2อย่างเข้าด้วยกัน", then "ทำเลย" to one band joining
  Fanaroff and the CPG, with Step 1's default plan and the No-TPN minimum left on Fanaroff's lower end.
- **Q40 · `CR-TGT-PROTEIN`, `CR-GIR-MAX`, `CR-TGT-KCAL`:** answered, Pp 2026-12-25. On Moltu 2021 Table 2 (p. 283): "ใช้ DOL ไปก่อน", the bands
  follow DOL and not a phase the doctor picks; then the protein, GIR and energy ranges "มาแมปกับ early acute state ใน day แรก
  เพราะ day แรกก็ย่อมป่วยอยู่แล้ว". An infant who falls ill after the first week keeps the later bands. Preterm energy on DOL 3–7 stays the
  team's 70–100.

## Sources

Avery's *Diseases of the Newborn* 11th ed. and Fanaroff and Martin's *Neonatal-Perinatal Medicine* 12th
ed. are cited by chapter and the page marker of the full-chapter text (the `neonatal-textbooks` skill).
ESPGHAN/ESPEN/ESPR/CSPEN 2018 paediatric PN guidelines (Clin Nutr 2018) are cited by first author and
recommendation number: Joosten, energy, PMID 30078715 · van Goudoever, amino acids, 30100107 ·
Lapillonne, lipids, 30143306 · Mesotten, carbohydrates, 30037708 · Jochum, fluid and electrolytes,
30064846 · Mihatsch, Ca, P, Mg, 30097365 · Domellöf, iron and trace minerals, 30078716 · Bronsky,
vitamins, 30100105 · Kolaček, venous access, 30055869 · Hartman, complications, 30033173. Also:
Koletzko 2005 (ESPGHAN/ESPEN lipids), 16254497 · Moltu 2021 (JPGN 2021;73:274–289), 33605663 ·
Embleton 2023, ESPGHAN 2022 enteral preterm (JPGN 2023;76:248–268, journal pages), 36705703 · WHO 2022
preterm feeding recommendations (GDG summary), 37753445 · WHO 2006, *Optimal feeding of low-birth-weight
infants: technical review*. "Thai CPG" is the Thai paediatric PN guideline 2564 (Thai Pediatric Nutrition
Society), a public-hearing draft, cited by PDF page. K⁺ concentration: ANMF neonatal KCl monograph (2020)
and IWK Health NICU guideline (2026). Product labels: Peditrace SmPC (HPRA, 2019), Vitalipid N Infant SmPC
(HPRA, 2022; Singapore SIN05207P), Soluvit N datasheet (Medsafe, 2021). Every citation was read on
2026-10-27; `docs/CLINICAL_CONSTANTS.md` keeps who decided each constant and when.
