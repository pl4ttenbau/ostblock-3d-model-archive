# Starter verification

Checked locally on 2026-11-30.

## Automated checks

Twelve Node.js tests pass. They cover:

- An empty production catalogue with a complete, checksummed viewer bundle.
- Exclusion of drafts and unreferenced model assets from the generated site.
- Publication stopping on incomplete review without destroying the previous good build.
- Model pages with credits, download links and safely escaped content.
- Rejection of escaping file paths, symlinks outside static assets and unsafe URL schemes.
- GLB validation, external-resource rejection and unsupported decoder requirements.
- Links and assets resolving under a GitHub-style repository subpath.
- Isolation of the technical viewer demonstration from production.
- Mistyped entry states, duplicate slugs and missing download URLs.

The production build contains zero model entries and is approximately 1.7 MiB, including the self-hosted viewer, poster font and licence notices. This is not an artistic or rights review of any real model.

## Browser checks

Using the local `/archive/` repository-style path:

- Search and category filtering work; clearing both restores the full catalogue and clears the filter URL.
- The model page initially shows its poster.
- Choosing View in 3D loads and renders the generated GLB.
- Keyboard rotation, reset and closing the viewer were exercised.
- A missing GLB returns to the poster and displays a retry message.
- After restoring the missing file, retry loads the model successfully without reloading the page.
- The narrow home layout has no horizontal overflow.
- The loaded viewer showed no console errors or warnings during the normal rendering check.

Native fullscreen could not be verified in the in-app browser: its fullscreen request was rejected, and the viewer displayed the intended fallback message. Check that control in a normal browser before opening the archive.

## Still to verify

- Final artistic selection and release credits/terms for the seven selected models.
- Native fullscreen and touch interaction on the intended browsers/devices.
- The first GitHub Actions deployment after creating the repository.
- The final name, visual design and actual published credits and content.

Nothing has been uploaded or deployed.

## First eight models — plain glTF preparation

- Seven existing glTF exports and their referenced files were copied without changing geometry or texture data. Hashes are recorded in the separate local intake report.
- TU6 was exported from the main merged mesh with the Blender source unchanged. The source hash, mesh selection and export report are recorded locally.
- All eight glTF files were reimported into Blender and rendered to poster PNGs. The sequential CPU job used nice 19, two-core affinity, two Blender/render threads and exited 0.
- All eight interactive previews loaded successfully in the browser, including their external texture and binary files. The browser check reported no errors or warnings.
- All eight download ZIPs pass integrity checks and preserve their glTF resource paths.
- Eleven automated tests pass, including glTF dependency copying, missing/remote/escaping resource rejection, and preventing review builds from targeting production dist/.
- The Khronos validator wrapper was attempted, but its local `gltf-validator` dependency is unavailable. No new dependency was installed; full Khronos validation is not claimed.
- The populated local review site is approximately 196 MiB with all preview files and download ZIPs. The production build still includes only release-approved records.
- Native fullscreen and touch interaction retain the earlier verification limits.

## Poster design update — 2026-12-02

The red/black/paper redesign and compact masthead were inspected on desktop and narrow screens, including the technical viewer. The additional diagonal strokes and square print marks were checked in the desktop page: the opening section remains about 366 px tall and introduces no horizontal overflow. All nine automated checks pass after the refinement. Primary text and control colour pairs meet 4.5:1 contrast against their base backgrounds.

## UV channel rendering fix

The earlier browser load-status checks did not detect invisible textured surfaces. A visual reproduction confirmed that the bungalow displayed glass and its shadow while its opaque surface was missing. Its atlas used TEXCOORD_4; the Saxon IV K used TEXCOORD_5. The bundled viewer maps TEXCOORD_0 through TEXCOORD_3.

The two site glTF copies now bind the existing active atlas accessor to TEXCOORD_0 and update all material texture references. Unused UV attributes are removed. Buffer, texture, position, normal, index and transform data are preserved, as are the original source exports and Blender masters. Their download packages contain the same corrected glTF files.

The bungalow and Saxon IV K were visually checked in the browser after the fix, with their full surfaces visible. PV40, which uses supported UV3, was also visually checked without modification. Twelve automated checks pass, including rejection of unsupported or missing texture UV channels, with KHR_texture_transform overrides covered. The builder applies that guard to both glTF and GLB previews.

The requested AI statement is now one bullet in AI assistance on the six applicable model pages, without a repeated paragraph. MPSB 12 retains the light-texturing credit; TU6 has no AI section.

## Initial collection selection update

IFA W50 remains selected; ZIL-157 is deferred. The review build now has seven entries (five vehicles and two houses). The ignored ZIL draft retains its credits, while its preview resources and download ZIP are preserved outside the website project in the private intake folder. Earlier eight-model verification entries describe the prior preparation, not the current launch selection.

## Seven-model launch preparation

The creator requested publication to pl4ttenbau/ostblock-3d-model-archive. The seven selected records are ready, with public creator credits and CC0 terms for original meshes and contributions. Saxon IV K retains a scoped CC BY-SA 4.0 exception for photo-derived texture material and associated previews, including photographer credit, source, licence and modification notes on its page and in the ZIP. Packages include COPYING.txt. Deferred records are excluded from Git as well as site output.

Production builds contain seven models and seven ZIP downloads, approximately 173 MiB. The remaining IFA W50, MPSB 12, TU6 and Harz house 1 surfaces were visually inspected in the browser at the intended repository subpath; combined with the bungalow, Saxon and PV40 checks, all seven surfaces have been visually checked. Thirteen automated checks pass, including scoped texture-licence metadata, escaping and source-URL validation. Native fullscreen and touch interaction retain the earlier verification limits.

## Five additional models — local preparation

The twelve-entry review build includes five new prepared drafts. The release build still contains the original seven ready models. Existing library exports were copied with referenced binary and texture files unchanged; native glTF UV checks passed. All five were reimported into Blender and rendered sequentially at nice 19, CPU affinity 0–1, two Blender/render threads; process exited 0. The contact sheet was visually inspected with all opaque and glass surfaces present. Five ZIPs passed integrity and byte-for-byte resource checks, and their asset.json metadata matches the library copies. Browser rendering of the five additions remains pending; native render success is not claimed as browser verification.

## Twelve-model metadata release

The creator requested publication of the five additions after supplying their exports. All twelve model records are ready; local production builds contain twelve pages and download ZIPs (approximately 249.5 MiB). Fifteen checks pass. Each ZIP has current bilingual asset.json metadata, descriptions and preserved licence/source records; integrity and exact glTF/buffer/image bytes were checked, including URI-escaped texture filenames. The edited Vitt, A20-7 and MPSB ABC4 English texts were retained and their German descriptions retranslated.

Local builds sync names, descriptions, tags, AI classification and other agreed metadata from the asset-library files; GitHub builds use the committed public copies. Additional native previews were visually checked. Browser access for this chat was unavailable during preparation, so no additional browser visual verification is claimed for the five new entries.

## Field railway release

Two new entries: field-railway-dram and mkd-35-rail-tractor. Both glTF imports were rendered sequentially at nice 19, affinity 0–1 and two Blender/render threads; process exited 0. Native poster surfaces were visually inspected. Download ZIP integrity and resource bytes match the prepared glTFs. MKD UV mapping was compacted from UV3/UV5 to UV0/UV1 without changing buffer/image data or material assignments. The creator asked to defer LOWA ET50 and the house pair. No browser visual verification is claimed for these additions; browser access was unavailable for this chat.

## Triangle-count metadata

All fourteen assets now carry a measured triangleCount and creator-assigned low-poly tag. Counts are read from delivered glTF default-scene primitives, accounting for indexed and unindexed triangles, strips, fans and mesh instances. Builds refuse stale counts. Model details display triangles; download packages contain matching metadata and triangle notes. Eighteen tests pass, including scene-instance counting and preserving the last good build on a count mismatch.
