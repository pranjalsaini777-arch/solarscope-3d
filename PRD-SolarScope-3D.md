# Product Requirements Document

## SolarScope 3D — Porur rooftop solar screening demo

**Status:** Build-ready MVP specification  
**Product type:** Browser-based, software-only prototype  
**Primary user:** Solar company site-assessment or business-development team  
**Study area:** A preselected, compact neighbourhood in Porur, Chennai, Tamil Nadu  
**Primary decision:** Which buildings should the company inspect first for a rooftop solar proposal?

---

## 1. Product summary

SolarScope 3D is an interactive neighbourhood-scale screening tool. It presents 7–10 selected Porur buildings on a map and in a navigable 3D scene. Users compare estimated rooftop solar opportunity, inspect why a building ranked well or poorly, examine illustrative sun and shadow changes, and shortlist locations for an on-site survey.

The product helps a solar company decide **where to spend its next survey visit**. It does not certify a roof, guarantee production, replace a structural assessment, or produce a final engineering design.

### One-line pitch

> SolarScope 3D helps solar teams find promising rooftops in Porur, see the factors behind each estimate, and choose which sites to survey first.

### Hackathon fit

Primary fit: **Problem Statement 18, “Which Plant Should Go Solar First?”** Adapt the site-ranking workflow to buildings within one neighbourhood. Use roof orientation and shading as supporting analysis inspired by Problem Statement 7.

---

## 2. Problem and opportunity

Solar companies need to identify promising properties before spending time on site visits. A map alone can show where buildings are, but usually does not explain which roof may be useful, what could limit its potential, or why a company should survey one site before another.

SolarScope combines map context, a roof-level 3D illustration, transparent estimates, and a ranked shortlist. Its strongest value is the decision trail: a user can see the estimate, inspect its assumptions, change a visible factor, and understand how that changes the building’s rank.

### Intended product claim

“A first-pass screening tool that helps prioritize rooftop solar surveys.”

### Claims the product must not make

- That estimated production is guaranteed or a quote.
- That a map image establishes roof condition, structural capacity, ownership, electrical connection, or legal suitability.
- That simulated 3D heights or shadows are measured where verified elevation data is unavailable.
- That the prototype is a substitute for an engineer’s site visit.

---

## 3. Users and use cases

### Primary persona — Solar site-assessment coordinator

Needs to screen an area, compare candidate properties, and decide which owners or buildings to approach for a survey.

### Secondary persona — Business-development representative

Needs a visual, understandable way to explain why a building looks promising and what needs verification before proposing a system.

### Demo user story

> As a solar company representative, I want to select a building in Porur, understand its estimated usable roof area and solar potential, compare it with nearby buildings, and add promising sites to a survey shortlist so I can plan field visits efficiently.

---

## 4. Scope

### MVP — must ship

1. One fixed, preloaded Porur study area with 7–10 labeled building candidates.
2. A 2D map showing streets, building footprints, and opportunity scores.
3. An interactive 3D neighbourhood scene with orbit, pan, zoom, building selection, and a clear selected-building state.
4. A selected-building detail panel with estimates, score breakdown, assumptions, limitations, and confidence.
5. A sun-time control that animates illustrative shadows across the 3D buildings.
6. A candidate ranking and a shortlist with a survey-planning summary.
7. A deterministic demo mode that works without a live network connection after the app is loaded.
8. Clear data-source attribution and an “estimate, not site survey” disclosure.

### Stretch — only after MVP is stable

- Live Google Solar API enrichment for a selected building, if coverage, API key, billing, and quota are confirmed.
- Downloadable shortlist as CSV or printable report.
- Compare two buildings side by side.
- A route order for shortlisted survey visits.
- Tamil labels for the user-facing summary.

### Out of scope

- User login, roles, or cloud persistence.
- Real customer, utility, or inverter data.
- Automated roof-structure approval.
- Final bill savings, financing, subsidy eligibility, or vendor quotes.
- Full city coverage or arbitrary city-wide batch processing.
- AI-generated engineering conclusions.

---

## 5. Product experience

### Entry state

Open directly into the preloaded Porur demo. Avoid a blank dashboard, account setup, or location search as the first screen. Show the study area name, a compact instruction, data freshness/source, and an unobtrusive estimate disclaimer.

### Main workspace layout

- **Primary canvas:** Map/3D scene, taking roughly two-thirds of the desktop viewport.
- **Left rail:** View switcher, ranked buildings, filters, and shortlist count.
- **Right detail panel:** Selected building’s score, energy estimate, factor breakdown, assumptions, and action buttons.
- **Bottom scene controls:** Sun-time slider, play/pause, reset camera, and 2D/3D toggle.

On a narrow screen, panels become drawers and the map remains the dominant surface. The demo is optimized for a laptop or projector at 1280 × 720 or larger.

### Core user flow

1. User opens the Porur study area.
2. The map shows 7–10 candidate buildings, colored by opportunity tier.
3. User switches to 3D and orbits the neighbourhood.
4. User clicks a building or a ranked-list entry.
5. The camera eases to the selected building, outlines it, and opens its details.
6. User adjusts the sun-time slider. Shadows visibly change, while the panel explains that this visual is illustrative unless derived from verified 3D surface data.
7. User compares score factors and toggles a scenario such as “more roof area unavailable.”
8. User adds a candidate to the survey shortlist.
9. User reviews the shortlist and its reasons for prioritization.

---

## 6. 3D experience requirements

The 3D scene is a central product feature. It must communicate site context and screening logic while staying responsive and easy to control.

### Scene content

- Ground plane with subtle texture or parcel blocks.
- Streets and selected study-area boundary.
- 7–10 extruded building footprints.
- Distinct selected-building outline and focus treatment.
- Building color driven by opportunity tier, with a persistent legend.
- Soft sunlight direction and shadow visualization.
- Optional rooftop panel rectangles on the selected building, sized from estimated usable roof area.
- Labels that appear on selection or close zoom, not all at once.

### Controls

- Orbit/rotate around the scene.
- Pan.
- Scroll or pinch to zoom.
- Click/tap a building to select it.
- “Reset view” control.
- Toggle between 2D map and 3D scene while preserving selection.
- Sun-time slider labelled with local time, with play/pause and a few fast presets such as **Morning**, **Noon**, and **Afternoon**.
- Optional “Show suggested panels” toggle.

### Interaction details

- On hover, show building ID, opportunity tier, and estimated usable roof area.
- On selection, ease the camera to a three-quarter view and highlight the footprint.
- A clicked building in the ranked list selects the same object in 3D, and vice versa.
- Changes to a scenario update its score and rank immediately, with a small explanation of what changed.
- Provide a visible way to exit the comparison/scenario state and restore baseline estimates.

### 3D visual quality

- Use restrained, legible styling with a dark-neutral scene and bright solar/opportunity accents, or a light map with equally clear contrast. Keep the score legend and selected state accessible in both modes.
- Make camera movement smooth but brief. Avoid long cinematic transitions that slow the demo.
- Keep shadows readable without obscuring building selection.
- Use a useful initial camera angle that shows all candidates and labels the Porur area.
- Prefer low-poly massing and clear geometry over realistic but heavy models.
- Reduce motion when the operating system requests reduced motion.
- Offer a non-3D 2D view with the same information for devices that cannot render WebGL.

### Data truthfulness in 3D

Building footprint geometry may be mapped. Building heights, roof planes, tanks, and shadows may be illustrative if no source verifies them. The UI must indicate this. Do not imply that animated shadows are a measured, parcel-specific shading analysis unless the underlying elevation/surface model supports it.

---

## 7. Map and data plan

### Recommended prototype strategy

Use **local, preloaded GIS data for the fixed Porur block** as the canonical demo dataset. A live basemap may be added as visual context, but the app must not depend on network-loaded building data during the presentation.

### Candidate sources

- **OpenStreetMap:** Street and building footprint extraction for a small selected area. Completeness and tags vary locally. Attribute OpenStreetMap and follow its ODbL attribution requirements. [OpenStreetMap export guide](https://wiki.openstreetmap.org/wiki/Export)
- **TNGIS:** Potential source for administrative or thematic Tamil Nadu layers. Review layer-specific access and publication terms before bundling or displaying any data. [TNGIS portal](https://tngis.tn.gov.in/data.html)
- **PVGIS:** Location-based solar radiation and PV performance estimates. Use as a regional resource estimate, not a rooftop micro-shading result. [PVGIS API](https://photovoltaic-geographic-information-system.ec.europa.eu/api/)
- **Google Solar API:** Optional enrichment for supported buildings. It can return building solar insights and shade/flux data, but coverage is approximate, requests may fail, and some features require a configured API key and billing. Check each demo building before relying on it. [Coverage](https://developers.google.com/maps/documentation/solar/coverage) · [API quick reference](https://developers.google.com/maps/documentation/solar/quick-reference?hl=en)

### Dataset acceptance gate

Before finalizing the Porur block, verify that it contains:

1. At least 7 buildings with useful, non-overlapping footprints.
2. A visually coherent cluster small enough to fit in one 3D view.
3. A mix of building sizes or shapes so the ranking is meaningful.
4. Enough street/area context for orientation.
5. At least 2 candidates with visibly different opportunity drivers, enabling an interesting comparison.

If the selected Porur block does not pass this gate, move the study boundary within Porur. Do not silently switch the city or invent exact parcel measurements.

### What can be actual versus illustrative

| Data item | Preferred source | Fallback for demo | UI treatment |
|---|---|---|---|
| Building footprint | Local OSM or permitted GIS layer | Hand-cleaned sample polygon traced from permitted imagery | Show source and date; mark manual geometry when applicable |
| Street context | OSM/local GIS | Preloaded simplified lines | Source attribution |
| Roof usable area | Roof surface geometry if available | Footprint × configurable usable fraction | Label as estimate; expose assumption |
| Solar resource | PVGIS / Google Solar where supported | Fixed, documented Porur demo value | Show source or “sample assumption” |
| Height and floors | Verified GIS / field data | Approximate demo massing values | Mark 3D heights illustrative |
| Shade | Surface model / Google shade layer if supported | Animated solar direction against illustrative massing | Say “visualized from demo massing” |
| Tariff and system cost | User-configurable local assumptions | Clearly labeled sample defaults | Never call a quote or guaranteed saving |

### Provenance fields

Every candidate record should be able to store `source`, `sourceDate`, `geometryConfidence`, `heightSource`, `solarResourceSource`, `assumptions`, and `isIllustrative`.

---

## 8. Scoring and estimates

The score is a **screening index**, not a technical certification. Keep the calculation understandable and deterministic.

### Opportunity score, 0–100

Suggested initial weighting:

- **Usable roof area:** 35 points.
- **Estimated sunlight / solar resource:** 25 points.
- **Shading exposure:** 20 points.
- **Roof suitability proxy:** 10 points.
- **Access / survey practicality:** 10 points.

Each factor is normalized to 0–1 over the small demo set or set from explicit candidate attributes. Display the factor values and weights. Label any inferred or manually assigned factor. These weights are demo defaults, not industry standards.

### Example normalized calculation

`score = round(100 * (0.35*area + 0.25*sunlight + 0.20*(1-shade) + 0.10*roofProxy + 0.10*access))`

Use a consistent definition of `shade` where 0 means low obstruction and 1 means high obstruction. Do not mix percentages and normalized fractions without conversion.

### Opportunity tiers

- **High:** 70–100
- **Medium:** 45–69
- **Needs review:** 0–44

These are prototype tiers. Display a tooltip or note that the cutoffs are configurable screening thresholds.

### Annual energy estimate

Use one explicitly described, simple model for the MVP:

`annual_kWh = system_kWp × annual_specific_yield_kWh_per_kWp × shading_factor × system_factor`

Where:

- `system_kWp = min(usable_roof_area_m2 × kWp_per_m2, configured_demo_capacity_limit_kWp)`
- `annual_specific_yield` comes from PVGIS when available, or a clearly labelled sample assumption.
- `shading_factor` and `system_factor` are documented multipliers with editable defaults.

Do not present model output to excessive precision. Round annual generation to a sensible nearest 10 or 100 kWh. Show a range if the team can support low/base/high assumptions; otherwise show a single estimate with a visible uncertainty label.

### Savings

Savings are optional for MVP. If shown, calculate an illustrative annual value from estimated self-consumed energy and a configurable tariff. Clearly state the assumed self-consumption share and tariff. Do not assert actual bill savings because the demo lacks a customer bill, tariff plan, export-credit arrangement, and load profile.

### Confidence

Keep confidence separate from opportunity score. Use **High / Medium / Low** based on input provenance and completeness. Example rules:

- High only if footprint, usable roof estimate, solar resource and relevant shade/elevation data are sourced and sufficiently complete.
- Medium if footprint and solar resource are sourced but height/shading or roof usability is inferred.
- Low if major inputs are sample assumptions or incomplete.

For the hackathon, most buildings will likely be **Medium** or **Low**. This is a product strength when presented honestly.

---

## 9. Screens and key content

### Screen A — Neighbourhood overview

- Title: **Porur Rooftop Solar Screen**
- Subheading: **Compare 8 candidate buildings and plan the first site surveys**
- Map/3D canvas with candidate buildings and opportunity legend.
- Summary metrics: candidates assessed, high-opportunity sites, shortlisted sites.
- Ranked list with score, confidence, and a short reason.
- Persistent note: **Preliminary screening estimates. Confirm roof, shade, electrical, ownership and structural details on site.**

### Screen B — Building detail

- Building ID and opportunity tier.
- Score and confidence, visually distinct.
- Estimated usable roof area.
- Estimated system capacity and annual generation.
- Factor breakdown with “Why this score?” descriptions.
- Known constraints and data gaps.
- Actions: **Add to survey shortlist**, **Compare**, **Reset scenario**.
- Source/assumption details in a disclosure area.

### Screen C — Compare buildings

Compare up to two selected buildings on the same scales for area, potential capacity, generation range, score, confidence, and constraints. Never compare values if they use different units or scenario assumptions without flagging that difference.

### Screen D — Survey shortlist

- Selected buildings and reasons for inclusion.
- Priority order based on the current score.
- Confidence and main verification question for each building.
- Print/CSV export is stretch scope.

---

## 10. Sample content and scenario controls

Prepare 8 candidate buildings, named `POR-01` through `POR-08`. Keep all values in a local data file so the team can adjust them without changing UI code.

Each building should have distinct but plausible demo characteristics. Include at least:

- A large, mostly open roof with strong estimated potential.
- A large roof with notable shade or uncertainty.
- A small roof with good sunlight.
- A building with incomplete data and lower confidence.
- A building whose ranking changes when usable area or shade assumptions change.

Scenario controls should include:

- **Usable roof area** slider or percentage adjustment.
- **Shade impact** adjustment.
- Optional **survey confidence** or missing-data toggle.

Changing a scenario should affect only the selected building or an explicitly chosen area-wide assumption. Display “Scenario estimate” while modified, provide reset, and explain which input changed the rank.

---

## 11. Functional requirements

### Map and selection

- FR-01: Load the Porur demo dataset locally on startup.
- FR-02: Show the selected study-area boundary and 7–10 candidate footprints.
- FR-03: Color buildings by opportunity tier and provide a text legend.
- FR-04: Selecting a map/3D footprint or list item synchronizes selection everywhere.
- FR-05: Selecting a building opens its detail view without changing the current area.

### 3D

- FR-06: Render the candidate buildings as selectable 3D geometry.
- FR-07: Support orbit, pan, zoom, reset, and 2D/3D switching.
- FR-08: Animate sun direction and shadows in response to the time control.
- FR-09: Display the provenance/illustrative label for 3D heights and shadows.
- FR-10: Provide a 2D fallback when WebGL is unavailable or rendering fails.

### Analysis

- FR-11: Calculate and display a reproducible score from visible factor weights.
- FR-12: Calculate an annual generation estimate from visible assumptions.
- FR-13: Keep confidence distinct from opportunity score.
- FR-14: Update scores and ranking when scenario inputs change.
- FR-15: Provide a human-readable explanation for each top positive factor and constraint.

### Shortlist

- FR-16: Add/remove a building from the survey shortlist.
- FR-17: Preserve shortlist state for the current browser session.
- FR-18: Show the current shortlist order and each building’s survey rationale.

### Trust and accessibility

- FR-19: Display data attribution and an estimate disclaimer in the primary experience.
- FR-20: Make score/tier understandable without relying on color alone.
- FR-21: Support keyboard focus and activation for list, selection, controls, and shortlist actions.
- FR-22: Respect reduced-motion settings.

---

## 12. Non-functional requirements

- **Performance:** Initial local dataset should render promptly on an ordinary student laptop. Keep geometry and textures lightweight. Target smooth interaction at 30 FPS or better on the demo device.
- **Resilience:** Core demonstration works without Google API, PVGIS, or map network calls after the app has loaded.
- **Browser:** Support current Chrome/Edge on a laptop. Test the projector resolution and browser before the event.
- **Responsive:** Desktop-first, with usable tablet and mobile fallback panels.
- **Privacy:** No personal information or customer addresses are required. Use building IDs rather than resident names.
- **Determinism:** Demo data, scoring and output should be stable between reloads.
- **Accessibility:** Keyboard-operable controls, visible focus, readable text, strong contrast, and text labels alongside color.

---

## 13. Recommended implementation direction

Choose a stack already familiar to the team if one exists. If starting fresh:

- **App:** React + TypeScript + Vite.
- **3D:** Three.js with React Three Fiber and Drei, or plain Three.js if that is more familiar.
- **2D map:** MapLibre GL JS with locally bundled GeoJSON. Use a local/static background or a reliable, attributed tile provider.
- **Geometry:** Convert building footprints to local projected coordinates for scene positioning; keep source GeoJSON in WGS84 and derive display geometry in a deterministic preprocessing step.
- **Analysis:** Pure TypeScript functions for score, generation, confidence and scenarios.
- **Data:** Static local JSON and GeoJSON. No backend required for the MVP.
- **Charts:** Small factor bars or range indicators; avoid charts that duplicate the map without adding insight.

Keep the solar calculation and scoring independent from rendering. A scene change must not alter analysis results. A data refresh should not require manually editing UI components.

---

## 14. Suggested data contracts

```ts
type SolarCandidate = {
  id: string;
  label: string;
  footprint: GeoJSON.Polygon | GeoJSON.MultiPolygon;
  centroid: [longitude: number, latitude: number];
  usableRoofAreaM2: number;
  roofUsableFraction: number;
  floorCount?: number;
  heightM?: number;
  heightIsIllustrative: boolean;
  annualSolarResourceKWhPerKWp: number;
  shadeFactor: number; // 0-1, where 1 means no estimated shade loss
  roofSuitabilityProxy: number; // 0-1 screening proxy only
  surveyAccessScore: number; // 0-1 demo proxy
  confidence: "high" | "medium" | "low";
  confidenceReasons: string[];
  constraints: string[];
  sources: { field: string; source: string; date?: string; illustrative?: boolean }[];
};
```

```ts
type SolarAssumptions = {
  kWpPerM2UsableRoof: number;
  capacityLimitKWp: number;
  systemFactor: number;
  scoreWeights: {
    roofArea: number;
    solarResource: number;
    shade: number;
    roofProxy: number;
    surveyAccess: number;
  };
  scoreTierThresholds: { medium: number; high: number };
  tariffINRPerKWh?: number;
  selfConsumptionShare?: number;
};
```

The team must decide the demo defaults, record their source or mark them as assumptions, and ensure all score weights sum to 1.0.

---

## 15. Acceptance criteria

The MVP is ready to present when all of the following are true:

1. The app opens directly into a named Porur demo area with at least 7 and no more than 10 candidate buildings.
2. The same buildings are visible in 2D and 3D, and selection stays synchronized.
3. A judge can rotate, pan, zoom, reset the view, select a building, and change sun time without guidance.
4. Selecting a building highlights it in the scene and shows its score, confidence, roof estimate, energy estimate, assumptions, and constraints.
5. Changing a scenario changes the displayed estimate and rank consistently, with a clear reset action.
6. The scene has a visible, working sun-time animation. If heights/shadows are illustrative, the UI says so.
7. At least one candidate demonstrates why a high score does not guarantee suitability, such as missing structural or shade information.
8. The ranked list can add and remove buildings from a survey shortlist.
9. The app and demo flow work if optional external solar APIs are unavailable.
10. All source data, sample data, and assumptions are credited or disclosed.
11. The app never labels preliminary estimates as confirmed production, guaranteed savings, or engineering approval.

---

## 16. Hackathon presentation narrative

### 3-minute run of show

**0:00–0:30 — Problem and approach**  
“A solar company can see buildings on a map, but it still needs to decide which rooftops are worth a survey. SolarScope gives the team a first-pass, explainable neighbourhood screen.”

**0:30–1:40 — Walkthrough**  
Show the Porur study area, the candidate ranking, and how the score combines usable roof area, solar resource, shade, and survey practicality. Explain that confidence is separate from opportunity.

**1:40–2:30 — Demo**  
Orbit the 3D scene, select a building, move the sun-time control, show the panel layout and factor breakdown, change a scenario, and add a building to the shortlist.

**2:30–3:00 — Impact and feasibility**  
“The tool helps sales and site-assessment teams decide where to survey first. The displayed numbers are screening estimates. The site visit confirms roof condition, shade, structure, and electrical details.”

### Suggested wow moment

Select a building that looks large from above, rotate to the 3D view, move the sun-time control, and reveal the shade/usable-area constraint. Show a smaller but clearer candidate move above it in the shortlist. The change should be driven by visible data and a transparent scenario, not a surprise animation with unexplained math.

---

## 17. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Building footprints in chosen Porur block are incomplete | Verify candidate data early; move the block boundary within Porur; clean only the 7–10 demo candidates and label manual edits |
| Google Solar API has no usable coverage or API key | Keep the base experience local; treat Google insights as optional enrichment |
| OSM roof heights/floors are missing | Use illustrative massing with visible label; do not present as measured 3D analysis |
| Animated shadows look scientifically exact | Label the method and data confidence; use measured shade only if supported by source data |
| Scores look arbitrary | Show weights, assumptions, factor values, and why each candidate ranked where it did |
| PVGIS is interpreted as roof-specific microclimate | Call it location-level solar resource; separate it from roof-level shade |
| Network fails at presentation | Bundle local data and demo assets; keep the key interaction functional offline |
| Excess features push out 3D polish | Protect core scene, synchronized selection, sun-time slider, detail panel, shortlist; cut stretch features first |

---

## 18. Build sequence

1. **Data gate:** Choose the exact Porur block, collect or prepare 7–10 footprints, check shape validity, document provenance and identify illustrative attributes.
2. **Analysis core:** Implement score, annual generation, confidence and scenario updates as pure functions with visible assumptions.
3. **2D shell:** Build the overview, building ranking, detail panel, and shortlist around the local data.
4. **3D scene:** Render footprints as buildings, implement camera controls, selection, labels, and reset.
5. **Solar visualization:** Add sun-time slider, illustrative shadow motion, optional panel layout, and clear source/method labels.
6. **Rehearsal polish:** Run the acceptance criteria on the presentation laptop, test offline behavior, confirm readable projector text, and rehearse the three-minute flow.

### Stop conditions

- Do not invest in an API integration until a call has succeeded for the exact Porur candidate locations.
- Do not describe data as GIS-verified until its source and date are recorded.
- Do not expand the study to all of Porur or the full city for the hackathon demo.
- Do not add financial savings unless the assumptions are visible and configurable.

---

## 19. Source references

- Hackathon problem statements and expected outcomes: [attached problem statement PDF](<C:/Users/pranjal saini/Downloads/Hackathon_Problem_Statements_20 (1).pdf>).
- OpenStreetMap area export and attribution context: [OpenStreetMap export guide](https://wiki.openstreetmap.org/wiki/Export).
- Tamil Nadu GIS portal and its data-use notices: [TNGIS](https://tngis.tn.gov.in/data.html).
- European Commission PVGIS public API: [PVGIS API](https://photovoltaic-geographic-information-system.ec.europa.eu/api/).
- Google Solar API features and limitations: [quick reference](https://developers.google.com/maps/documentation/solar/quick-reference?hl=en) and [coverage](https://developers.google.com/maps/documentation/solar/coverage).

