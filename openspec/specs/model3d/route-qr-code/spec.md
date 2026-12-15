# model3d/route-qr-code Specification

## Purpose

Lets a visitor carry a route planned on a laptop over to their phone: on larger screens the 3D explorer offers a QR code of the address that starts the active route, or of its start view without one.

## Requirements

### Requirement: A QR code opens the explorer on a phone
Outside the phone layout of `model3d/phone-layout`, the 3D explorer SHALL offer a QR code that a phone can scan to open the explorer. The code SHALL encode an absolute address on the same origin and path the explorer was opened from. Without an active route it SHALL encode the explorer's start address (`/3d/`, no query). With an active route it SHALL encode the address that starts that route, `/3d/?navigate=<stops>` as defined in `model3d/room-navigation` ("Navigation can be started from the address"). The code SHALL change whenever a route starts or ends, without the user doing anything.

#### Scenario: No route
- **WHEN** no route is active and a visitor scans the QR code with a phone
- **THEN** the phone opens the 3D explorer in its start view

#### Scenario: Route with several stops
- **WHEN** a route over `105` and `203` is active and a visitor scans the QR code with a phone
- **THEN** the phone opens the 3D explorer with the route over `105` and `203` started, without anything typed

#### Scenario: Route cleared
- **WHEN** a route was active and the user clears it
- **THEN** the QR code encodes the start address again

### Requirement: The QR code is a popup at the bottom right
The QR code SHALL be collapsed by default to a single button with a left-pointing arrow (◂) and a QR label at the bottom right of the screen, the same way the route list is collapsed on a phone. Activating it SHALL slide in a popup from the right edge showing the QR code, large enough to scan from a phone held at arm's length (at least 160 CSS pixels wide), with a short line saying to scan it with a phone, and a right-pointing arrow (▸) at its bottom that collapses it again. The popup SHALL stay as the user left it while routes start and end. Neither the button nor the popup SHALL overlap the info panel, the route legend, the heatmap legend or the buttons. Both arrows SHALL have an accessible name.

#### Scenario: Opening the QR code
- **WHEN** outside the phone layout the user activates the collapsed QR button at the bottom right
- **THEN** the QR code slides in from the right edge with the hint to scan it, and a right-pointing arrow below it

#### Scenario: Closing the QR code
- **WHEN** the QR popup is open and the user activates the right-pointing arrow
- **THEN** only the collapsed QR button remains

#### Scenario: Popup stays open across routes
- **WHEN** the QR popup is open and the user starts a route
- **THEN** the popup stays open and now shows the code for that route

### Requirement: No QR code on a phone
In the phone layout neither the QR button nor the popup SHALL be shown. When the viewport changes between the phone layout and a larger one, for example by rotating a tablet, the QR button SHALL appear or disappear accordingly.

#### Scenario: Phone
- **WHEN** the explorer is shown in the phone layout
- **THEN** no QR button and no QR code are shown

### Requirement: The QR code is not printed
The QR button and popup SHALL NOT appear on the printed route of `model3d/room-navigation` ("The active route can be printed").

#### Scenario: Printing with the popup open
- **WHEN** the QR popup is open and the user prints the route
- **THEN** the printout shows the route only, without the QR popup
