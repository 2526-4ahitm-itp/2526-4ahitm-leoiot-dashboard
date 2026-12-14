## MODIFIED Requirements

### Requirement: The shown heatmap's colour scale is explained
While a heatmap is shown, the explorer SHALL show its colour scale in a panel on the right-hand side, above the route legend when a route is active: the colours of that heatmap's own scale, exactly as rooms are coloured, over a fixed range (temperature 5–30 °C; CO₂ 400–1600 ppm) and labelled with the range's ends and the scale's stops within it (temperature: 5, 20, 25 and 30 °C; CO₂: 400, 600, 1200 and 1600 ppm), plus the grey of a stale value labelled "Outdated". Without a heatmap the scale SHALL NOT be shown. In the phone layout (`model3d/phone-layout`) the scale SHALL NOT be shown either; the rooms' value labels carry the values there.

#### Scenario: CO₂ heatmap switched on
- **WHEN** the user switches the CO₂ heatmap on outside the phone layout
- **THEN** a strip running from green at 400 ppm over yellow at 600 ppm and red at 1200 ppm to the darker red of 1600 ppm appears on the right, labelled with these values

#### Scenario: Switching to the temperature heatmap
- **WHEN** the CO₂ heatmap is shown and the user selects "Temperature"
- **THEN** the strip changes to the temperature scale from 5 °C to 30 °C: blue up to 20 °C, blending to red at 25 °C, red above

#### Scenario: Heatmap switched off
- **WHEN** no heatmap is shown
- **THEN** no colour scale is shown

#### Scenario: Heatmap on a phone
- **WHEN** the explorer is shown in the phone layout and the user switches a heatmap on
- **THEN** the rooms are coloured and labelled as on a larger screen, and no colour scale is shown
