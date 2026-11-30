## MODIFIED Requirements

### Requirement: Start view shows the whole building
After loading, the explorer SHALL show the whole school building, including the roof slab and without the gym, from a fixed start camera position. In the phone layout (`model3d/phone-layout`) the start camera SHALL look at the same point from the same direction at three quarters of the distance, so the building appears larger; the same applies to Reset View there.

#### Scenario: Start view
- **WHEN** loading has finished
- **THEN** the whole building is shown from the start camera position and no floor button is marked as selected

#### Scenario: Start view on a phone
- **WHEN** loading has finished in the phone layout
- **THEN** the camera looks at the building's centre from the start direction at 75 % of the start distance

#### Scenario: Reset View on a phone
- **WHEN** the user presses Reset View in the phone layout
- **THEN** the camera returns to the phone start position (75 % of the start distance)

## REMOVED Requirements

### Requirement: The layout does not break on small screens
**Reason**: Issue #207 asks for the explorer to be fully usable on phones, not only for its controls to stay reachable at 360 px. Small screens are now specified in full by `model3d/phone-layout`.
**Migration**: See `model3d/phone-layout`; its requirements cover 360 × 740 and add landscape phones, so the old scenario "Phone width" is still met.
