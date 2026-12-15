// The QR code popup of larger screens (spec model3d/route-qr-code): collapsed to
// "◂ QR" at the bottom right, it slides in from the right edge like the route
// list of the phone layout, with ▸ below the code to collapse it again. It shows
// whatever address it was last given (ui/routeLink.ts): the explorer's start
// address, or the one that starts the active route. Hidden by CSS in the phone
// layout and on paper.

import { renderSVG } from 'uqr';
import { el } from './dom';
import { strings } from './strings';

/** The QR code of `text` as an SVG document: error correction M, a quiet zone of 4 modules, black on white. */
export function qrSvg(text: string): string {
  return renderSVG(text, { ecc: 'M', border: 4, whiteColor: '#fff', blackColor: '#000' });
}

export class QrCode {
  readonly element = el('div', 'qr');
  private readonly expandButton = el('button', 'button qr-expand', strings.qr.expand);
  private readonly body = el('div', 'qr-body');
  private readonly code = el('div', 'qr-code');
  private readonly hint = el('p', 'qr-hint');
  private readonly collapseButton = el('button', 'button qr-collapse', '▸');
  private encoded = '';

  constructor() {
    this.code.setAttribute('role', 'img');
    this.expandButton.setAttribute('aria-label', strings.qr.expandLabel);
    this.collapseButton.setAttribute('aria-label', strings.qr.collapseLabel);
    this.expandButton.addEventListener('click', () => this.setOpen(true));
    this.collapseButton.addEventListener('click', () => this.setOpen(false));
    this.body.append(this.code, this.hint, this.collapseButton);
    this.element.append(this.expandButton, this.body);
    this.setOpen(false, false);
  }

  /** Shows the code of `url`; `route` says whether it starts a route, for the hint below it. */
  update(url: string, route: boolean): void {
    this.hint.textContent = route ? strings.qr.hintRoute : strings.qr.hintStart;
    if (url === this.encoded) return;
    this.encoded = url;
    // Generated from the address alone: rectangles only, no text of the address in it
    this.code.innerHTML = qrSvg(url);
    this.code.setAttribute('aria-label', strings.qr.codeLabel(url));
  }

  /** Opens or collapses the popup; `focus` moves the focus to the arrow that undoes it, when the user did it. */
  private setOpen(open: boolean, focus = true): void {
    this.element.classList.toggle('qr-open', open);
    this.body.hidden = !open;
    this.expandButton.hidden = open;
    this.expandButton.setAttribute('aria-expanded', String(open));
    if (focus) (open ? this.collapseButton : this.expandButton).focus({ preventScroll: true });
  }
}
