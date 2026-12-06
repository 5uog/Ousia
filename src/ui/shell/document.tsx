/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { prerender } from "react-dom/static";
import { DEFAULT_APPEARANCE } from "../../config/settings/appearance/defaults";
import { DOCUMENTS, ROOT_ID, VIEWPORT } from "../../config/ui/document";

type Surface = (typeof DOCUMENTS)[number];

function Document({ product, surface, script }: {
  product: string;
  surface: Surface;
  script: string
}) {
  return (<html lang={DEFAULT_APPEARANCE.language}>
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content={VIEWPORT} />
      <meta httpEquiv="Content-Security-Policy" content={surface.policy} />
      <title>{product}</title>
      {surface.styles.map((style) => (<link key={style} rel="stylesheet" href={`../${style}`} />))}
    </head>
    <body>
      <div id={ROOT_ID} />
      <script type="module" src={script} />
    </body>
  </html>);
}

export async function renderDocuments(product: string, scripts: Readonly<Record<Surface["entry"], string>>) {
  const entries = await Promise.all(DOCUMENTS.map(async (surface) => {
    const { prelude } = await prerender(<Document product={product} surface={surface} script={scripts[surface.entry]} />);
    return [surface.output, await new Response(prelude).text()] as const;
  }));

  return Object.fromEntries(entries);
}
