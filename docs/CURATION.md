# Preparing the first collection

The initial seven-model selection is approved for release by its creator. Use the same review process for additions and revisions.

## Nominate models

Use the three catalogue categories: **Vehicles**, **Houses**, and **Decoration**. A chat list of project names, folder names or file paths is enough to start locating candidates. Include a preferred revision if known; otherwise identify the intended version during review. The shorthand `a3d` resolves to `/home/cornelinux/Dokumente/Assets/3D`.

For example:

```text
Vehicles: <project or file>, <project or file>
Houses: <project or file>
Decoration: <project or file>
```

For each nomination, locate the source and textures, identify the intended revision, then prepare the web preview, download package, credits and historical notes. Record the checks below before marking it ready.

## Working inventory

Keep private source locations and unfinished work outside the public repository. This table is a blank template, not a selection of existing assets.

| Candidate | Geometry | Materials & textures | Context & references | Reuse rights | Next work |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Entry states

Library-bound records use `assetMetadata` to read `content/assets/<slug>/asset.json`,
synced from the model's library folder before local builds. `selfmadeOnly: false`
excludes that model and its assets even if its site record is ready. This is the
creator's agreed classification of the finished asset; source credits and scoped
licence notices are maintained separately. Never set publication checks
automatically merely because library metadata exists.

- `draft`: omitted from public HTML, catalogue data and copied model assets.
- `ready`: included only if every publication check is explicitly true and the required assets and metadata validate.

The public GitHub repository can still reveal any drafts committed to it. Draft exclusion is a publishing convenience, not a privacy boundary. Keep confidential or unreleased working files elsewhere.

## Publication checks

| Record field | What the reviewer confirms |
| --- | --- |
| `review.geometry` | Shape, proportions, scale, orientation and mesh are appropriate for release. |
| `review.textures` | UVs and textures have been inspected at the intended viewing distance; needed files are included. |
| `review.materials` | Materials render sensibly in the exported web preview and intended download formats. |
| `review.rights` | We may redistribute the included files under the declared terms; third-party references and contributions have been checked. |
| `review.approved` | A person has reviewed the finished package, historical notes, credits and downloads and accepts it for release. |

These are human decisions. A successful build checks that the decisions were recorded; it does not judge artistic quality or establish rights ownership.

## Context and credits

Record the real subject, place and period where known. State which details are documented and which are reconstructed or uncertain. Sources can be public HTTPS links or descriptive notes for photographs, books or personal memories.

Name actual contributors and their roles. List AI tools and their real contributions separately from human contributors. Update the general process note if it stops accurately describing how the published collection is made.

Describe the extent of the contribution: for example, “Light AI use for texturing; mesh handmade” for an older handmade model with AI-assisted texture work. This applies to MPSB 12 (`aiUse: "light"`), whose page uses that specific credit instead of the general AI statement. TU6 is entirely AI-free (`aiUse: "none"`) and has an empty `aiAssistance` array, so it has no AI assistance section. The About statement (`aiStatement`) and model-page bullet (`aiModelStatement`) are editable in `content/site.json`; exact tool names remain separate per-model credits.

Later texture or accuracy improvements are welcome. Add a dated change note to each new download release; a model can be release-ready without being beyond improvement.

## Scoped licence exceptions

`licenseExceptions` records separately licensed material without changing the original mesh’s CC0 dedication. Each item must include `scope`, `license`, `author`, `sourceUrl`, `licenseUrl` and `changes`. Supported exceptions are CC BY 4.0 and CC BY-SA 4.0. Preserve the same scope and attribution in the download package. The Saxon IV K records its photo-derived texture atlas and associated preview images under CC BY-SA 4.0.
