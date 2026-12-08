/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { ICON_CROP } from "../../../config/settings/image/application-icon";
import { cropGeometry } from "../../../config/settings/image/icon-crop";
import type { RegisteredGif } from "../../client/icons/preview";

export function AnimatedLogo({ animation, fallback }: {
  animation: RegisteredGif;
  fallback: string
}) {
  const [failed, setFailed] = useState(false);

  if (failed) return (<img className="nav-logo-image" src={fallback} alt="" aria-hidden="true" />);

  const { width, height } = cropGeometry(animation.metadata, animation.crop);
  const percent = (value: number) => `${100 * value / ICON_CROP.size}%`;
  const style = { width: percent(width), height: percent(height), left: percent(ICON_CROP.size / 2 + animation.crop.offsetX), top: percent(ICON_CROP.size / 2 + animation.crop.offsetY), transform: `translate(-50%, -50%) rotate(${animation.crop.rotation}deg)` };

  return (<span className="nav-logo-image nav-logo-animation" aria-hidden="true"><img src={animation.url} alt="" style={style} onError={() => setFailed(true)} /></span>);
}
