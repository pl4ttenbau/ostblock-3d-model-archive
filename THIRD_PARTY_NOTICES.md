# Third-party software

The CC0 dedication for the original archive starter does **not** relicense the following software.

## model-viewer 4.4.0

- Project: https://github.com/google/model-viewer
- Package: `@google/model-viewer@4.4.0`
- Source archive: https://registry.npmjs.org/@google/model-viewer/-/model-viewer-4.4.0.tgz
- Licence: Apache-2.0; complete text in `vendor/model-viewer/LICENSE.txt` in the built site and `static/vendor/model-viewer/LICENSE.txt` in the source.
- Runtime: `static/vendor/model-viewer/model-viewer.min.js`, copied unchanged from `package/dist/model-viewer.min.js`.
- Runtime SHA-256: `18b2e711035aa4705ee281530a55dc2338ff05eed3d70ae16d54105282a75ed5`.
- Package integrity: `sha512-8z1SB5sPlzKoak5mdx/D31brBakPYm3Qi31EfAucHAUrtrHHCbabypkKvSwReYhUpPaxyJ46oT47uWE/hrs1Zw==`.

The original licence headers remain in the runtime bundle. Its source map is not shipped; the runtime is otherwise unchanged.

## Bundled dependencies

model-viewer includes third-party library code, including:

- Lit / lit-html / lit-element / reactive-element — BSD-3-Clause, Google LLC. See `static/vendor/licenses/lit-BSD-3-Clause.txt`.
- Three.js — MIT, Three.js Authors. See `static/vendor/licenses/three-MIT.txt`.
- gainmap-js — MIT, MONOGRID. See `static/vendor/licenses/gainmap-MIT.txt`.
- fflate 0.8.2 — MIT, Arjun Barrett. See `static/vendor/licenses/fflate-MIT.txt`.

In the built site, these texts are under `vendor/licenses/`. No separate remote CDN is needed for the supported, self-contained GLB previews.

Upstream licence sources retrieved with this starter:

- https://raw.githubusercontent.com/lit/lit/main/LICENSE
- https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE
- https://raw.githubusercontent.com/MONOGRID/gainmap-js/main/LICENSE
- https://raw.githubusercontent.com/101arrowz/fflate/v0.8.2/LICENSE

## Updating the viewer

Download an explicitly versioned official package without running installation scripts. Replace the runtime and upstream licence, review bundled dependency notices, update the version and checksums above, then test the viewer, network behaviour and preview errors again. Do not replace it with a moving `latest` URL.

## DejaVu Sans Condensed Bold

The poster headings use an unchanged, self-hosted copy of DejaVu Sans Condensed Bold, from the locally installed DejaVu package. Bitstream copyright and the DejaVu public-domain changes apply under the Bitstream Vera font licence. The full distribution notices accompany the font in `static/vendor/fonts/LICENSE.txt` (or `vendor/fonts/LICENSE.txt` in the built website). This font is excluded from the starter's CC0 dedication.

Project: https://dejavu-fonts.github.io/
