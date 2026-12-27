# Prepared model collection

Fourteen models are included in the release build. Each interactive preview loads a plain glTF file with separate binary buffers and textures. Each ZIP preserves the same resource paths and includes a README and available attribution records. Extract the entire folder before importing model.gltf.

| Model | Download package | ZIP size |
| --- | --- | ---: |
| B22 garden bungalow | [b22-garden-bungalow-gltf.zip](../static/downloads/b22-garden-bungalow-gltf.zip) | 25.29 MiB |
| Harz house 1 | [harz-house-1-gltf.zip](../static/downloads/harz-house-1-gltf.zip) | 26.45 MiB |
| IFA W50 | [ifa-w50-gltf.zip](../static/downloads/ifa-w50-gltf.zip) | 2.28 MiB |
| MPSB 12 | [mpsb-12-gltf.zip](../static/downloads/mpsb-12-gltf.zip) | 4.45 MiB |
| PV40 | [pv40-gltf.zip](../static/downloads/pv40-gltf.zip) | 2.64 MiB |
| Saxon IV K | [saxon-iv-k-gltf.zip](../static/downloads/saxon-iv-k-gltf.zip) | 12.26 MiB |
| TU6 | [tu6-gltf.zip](../static/downloads/tu6-gltf.zip) | 8.12 MiB |

Run `npm run review` from the project directory and open the local address it prints. No dependency installation is needed. The standalone review-site ZIP can also be extracted and served by any static HTTP server. The review build was checked under a GitHub-style `/archive/` subpath.

The ZIP resource bytes match the staged assets, and fifteen automated checks pass. TU6 was exported from the main merged mesh with its Blender source preserved; six selected existing glTF exports were staged. The bungalow and Saxon IV K website copies rebind their existing atlas UV channel to UV0 for browser compatibility; binary buffers, textures and Blender sources remain unchanged.

MPSB 12 currently contains the locomotive only; its separate tender is not included. ZIL-157 and Harz house 2 are deferred. IFA W50 remains the truck in the initial collection.

The twelve entries are marked ready following the creator’s publication request. Public creator credit is pl4ttenbau. Original meshes and contributions use CC0; Saxon IV K’s photo-derived texture atlas and associated preview images retain Bybbisch94 / Christian Gebhardt’s CC BY-SA 4.0 credit and terms. Complete notices and CC0 legal text are included in each download.

## Five recent additions

All twelve records are ready following the creator’s publication request. The following additions include native poster renders, separate glTF resources and verified ZIP packages. Native previews were visually checked; additional browser visual checks depend on browser access.

| Model | Download package |
| --- | --- |
| ZIS-155 city bus | [zis-155-gltf.zip](../static/downloads/zis-155-gltf.zip) |
| Vitt fisherman’s house | [vitt-fisher-house-gltf.zip](../static/downloads/vitt-fisher-house-gltf.zip) |
| Regional sawmill | [sawmill-gltf.zip](../static/downloads/sawmill-gltf.zip) |
| Sakhalin A20-7 railcar | [sakhalin-a20-7-gltf.zip](../static/downloads/sakhalin-a20-7-gltf.zip) |
| MPSB ABC4 passenger coach | [mpsb-passenger-wagon-gltf.zip](../static/downloads/mpsb-passenger-wagon-gltf.zip) |

All five use the exports in their library `gltfexport` folders, with external textures and buffers. MPSB ABC4 is entirely handmade with no AI; the other four record substantial assistance. Each addition’s ZIP includes its bilingual asset.json, glTF and dependencies, CC0 text and available maker/source notes. Reference photos and unrelated files under orig/ are excluded.

## Field railway additions

The field-railway dram and MKD-35 rail tractor are now ready, bringing the release to fourteen models. Their asset.json metadata has matching German translations; minimal AI use was normalized to minor and USSR to soviet-union. MKD’s UV3/UV5 bindings were compacted to supported UV0/UV1 in the website copy, preserving separate atlas mappings, original buffers and textures. LOWA ET50 and the Stralsund house pair are deferred at the creator’s request.
