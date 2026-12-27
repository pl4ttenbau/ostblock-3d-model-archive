# Download package template

For the first collection, the chosen download format is **plain glTF**. Each prepared ZIP contains `model.gltf`, its companion binary buffer(s), textures and README/provenance notes. The complete folder must be extracted together. Editable Blender masters are reserved for a later package revision. The site viewer also loads the separate glTF directly.

Suggested layout for a model released after review:

```text
model-name-v1/
  README.txt
  COPYING.txt
  source/model-name.blend
  textures/...
  exports/model-name.glb
  previews/poster.webp
  CHANGELOG.txt
```

The source GLB can be more detailed than the small preview served by the website. Include all textures and other required external files; check a copy of the package independently from the working folder. Never modify or overwrite the original working model while preparing a release.

Before exporting real assets from Blender, follow this workspace's `BlenderCodex/AGENTS.md` instructions.

## README.txt fields

- Model title, archive page URL and release version/date.
- Subject, place, period and a short history.
- Documented details, reconstructed details and known limitations.
- Human contributors and roles.
- AI tools used and their actual contributions.
- Scale, units, orientation, intended use and included file formats.
- The licence of the included assets and any identified exceptions.
- Reference sources and suggested voluntary credit.

For files that can be released under CC0, include the unmodified CC0 text from the project’s `COPYING.txt`. A possible accompanying notice is:

> Released under CC0 1.0 Universal. Use, modify and share these assets, including commercially. Credit and a link to the archive are appreciated but are not conditions of reuse. Improvements are welcome.

Do not describe a package as entirely CC0 if it includes components that cannot be released on those terms. Resolve or clearly identify such components before approving the entry.

## Releases and updates

Use a versioned release asset URL in the model record. Keep the archive page stable while updating its download links and change notes. The site intentionally does not use a remote Release API on each visit: browsing the archive should not depend on an API request or access token.

Keep an independent local copy of each published package and its records.
