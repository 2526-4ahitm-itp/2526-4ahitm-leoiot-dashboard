## ADDED Requirements

### Requirement: Changing floors is animated
When the shown view changes between two of the basement, the ground floor, Floor 1, Floor 2 and the whole building (in this order from the bottom up), only the floors of the higher view above the lower view SHALL move, each with its slab, walls, windows and room parts, within about half a second: choosing a lower view, they float upwards and fade out over the lower view; choosing a higher view, they float down from above and fade in onto the view shown before. The floors both views share SHALL stay still. The route of an active navigation on arriving floors SHALL be drawn only once they have landed. Changing to or from the gym SHALL NOT be animated, and when the user's system asks for reduced motion the view SHALL change at once. This applies on every screen size.

#### Scenario: Going down a floor
- **WHEN** Floor 2 is shown and the user chooses Floor 1
- **THEN** Floor 1 and the floors beneath stay still, and Floor 2 floats up and fades out, gone after about half a second

#### Scenario: Going up a floor
- **WHEN** Floor 1 is shown and the user chooses Floor 2
- **THEN** Floor 1 and the floors beneath stay still, Floor 2 floats down from above and fades in until it sits in place, and only then is the route drawn on Floor 2

#### Scenario: Roof of the whole building
- **WHEN** Floor 2 is shown and the user chooses the whole building
- **THEN** only the roof floats down onto Floor 2

#### Scenario: The gym
- **WHEN** the user chooses the gym, or a floor while the gym is shown
- **THEN** the view changes at once, without animation

#### Scenario: Reduced motion
- **WHEN** the system asks for reduced motion and the user chooses another floor
- **THEN** the view changes at once, without animation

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
