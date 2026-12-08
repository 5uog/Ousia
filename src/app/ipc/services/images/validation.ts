/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { decodeSplashImage } from "../../../../config/settings/splash/splash-image";
import { decodeBackgroundAsset, themeImageDimensions } from "../../../../config/settings/theme/theme-background";
import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export function validateBackground(nativeImage: typeof import("electron").nativeImage, data: ArrayBuffer, dedicated = false) {
  const source = dedicated ? decodeSplashImage(data) : decodeBackgroundAsset(data);
  if (!source) throw new ApplicationFailure({ id: "error.theme.background.invalid" });
  if (source.mime === GIF_MIME) return source;

  const dimensions = themeImageDimensions(source.data);
  if (!dimensions) throw new ApplicationFailure({ id: "error.theme.background.invalid" });

  const image = nativeImage.createFromBuffer(Buffer.from(source.data));
  const size = image.getSize();
  if (image.isEmpty() || size.width !== dimensions.width || size.height !== dimensions.height) throw new ApplicationFailure({ id: "error.theme.background.invalid" });

  return source;
}
