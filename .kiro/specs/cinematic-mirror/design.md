# Design: Cinematic Mirror

## Approach
The dark archive palette is defined in `tokens.css`. Component CSS modules style the shared controls while the audited pages retain their own markup inside the sandboxed frames.

## Tokens
`--plum-black #0c070b`, `--charcoal #17121a`, `--plum #221823`, `--ivory #efe6d4`, `--ivory-dim #cbbfa9`, `--brass #b08d4e`, `--brass-pale #ecd69a` (Reveal), `--mercury #cfd6db`, `--hairline` (brass at 45%). Impact colours: critical rose `#f09aa5`, serious pale gold `#e6cf91`, moderate steel `#9cc3d6`, minor lavender `#bdb2d6`.

## Components
- **App idle**: `.empty` is a centered stage with a hairline corner frame. CSS layers a shaded vignette over the locally bundled artwork to keep the lead readable. The illustration is decorative.
- **TopBar**: dark bar, hairline bottom rule, labelled picker and paste field with brass borders, pale-gold Reveal, ghost secondary buttons. The paste editor expands within its own column on wide screens and holds open its layout space on narrow screens until Escape or submission.
- **Mirror**: brass frame with hairline inner border and corner brackets (replaces foxing blobs), a plaque above the frame with source name and barrier count taken from `entries`, a mercury Seam with brass grip.
- **BestiaryDrawer**: each row shows severity and barrier type. Audit results sit beside the mirror at 900px and above, and below it on smaller screens. The desktop audit workspace constrains the mirror and findings panel to the space above the Dock, with independent scroll regions.
- **Dock / BindDialog / BindPanel / VoicePlayer / Caption / Status / Honesty**: same palette, brass hairline groups, ivory serif status.

## Constraints
No new keyframes. Calm rules in `global.css` stay. Frames keep `sandbox="allow-same-origin"`.

## Motion pass
The welcome screen projects a faceted mesh and its orbiting shards with a perspective camera. Lighting follows the faces as they turn, and the camera eases toward pointer movement. Canvas paints on the existing application frame loop and draws a single static frame in Calm mode. The audit reveals with a short sweep, and selecting a Bestiary result brings its marker into view. The Kiro export enters on a short transition. The viewport, mouse and keyboard controls continue to use the live audit and spec bundle.

## Prior backdrop provenance
The first visual pass used a decorative WebP made with the built-in image generation tool. The projected scene replaced it. The original image brief follows.

> Production raster background for an original cinematic Halloween web app about an accessibility audit hidden in a haunted mirror. Wide landscape 16:9, finely detailed dark fine-art editorial photograph, authentic tangible 19th-century blackened walnut and silver mercury mirror. An ornate oversized oval standing mirror is dead center, occupying the middle third, tall enough that its frame nearly meets top and bottom. The mirror glass is foggy near-black with very subtle ghostlike cool silver reflection near edges and dark empty center for a pale UI heading added separately. One cluster of two tiny beeswax candles with amber flames far bottom right, aged near-black walls, wisps of violet-gray smoke and a dusting of film grain, subdued slate violet and antique warm brass color grade. Gallery lighting, elegant and rich, headroom dark, deeply dark edges for reading. No text, lettering, people, skeletons, faces, logos, border, or interface. Minimal grounded horror, richly textured, avoid saturated orange or neon. Compose to retain central mirror when cropped to square.
