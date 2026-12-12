/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SVG_ASSET } from "../../../shared/repository/config/image-formats.mjs";

const svgCoordinate = String.raw`(?:0|[1-9]\d*)(?:\.\d+)?`;
const svgPoint = `${svgCoordinate} ${svgCoordinate}`;
const svgContour = `M ${svgPoint}(?: L ${svgPoint}){2,} Z`;

export const SVG_ASSET_POLICY = Object.freeze({ ...SVG_ASSET, markup: new RegExp(String.raw`^<svg xmlns="http://www\.w3\.org/2000/svg"\s+width="${SVG_ASSET.targetSize}"\s+height="${SVG_ASSET.targetSize}"\s+viewBox="0 0 ${SVG_ASSET.targetSize} ${SVG_ASSET.targetSize}"\s+fill="none">\s+<path d="${svgContour}(?: ${svgContour})*" fill="#[0-9a-fA-F]{6}" fill-rule="evenodd" clip-rule="evenodd"\s*/>\s+</svg>\s*$`, "u") });
