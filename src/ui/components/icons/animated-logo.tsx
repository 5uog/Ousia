/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { animatedIconStyle } from "../../client/icons/crop";
import type { RegisteredGif } from "../../client/icons/preview";

export function AnimatedLogo({ animation, fallback }: {
  animation: RegisteredGif;
  fallback: string
}) {
  const [failed, setFailed] = useState(false);

  if (failed) return (<img className="nav-logo-image" src={fallback} alt="" aria-hidden="true" />);

  const style = animatedIconStyle(animation.metadata, animation.crop);

  return (<span className="nav-logo-image nav-logo-animation" aria-hidden="true"><img src={animation.url} alt="" style={style} onError={() => setFailed(true)} /></span>);
}
