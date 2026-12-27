# Eastern 3D Archive

An open collection of fourteen low-poly models, with interactive previews and plain glTF ZIP downloads. Created and maintained by **pl4ttenbau**.

The collection includes MPSB 12, Saxon IV K, PV40, IFA W50, TU6, Harz house 1, the B22 garden bungalow, ZIS-155, the Vitt fisherman’s house, the regional sawmill, Sakhalin A20-7 and the MPSB ABC4 passenger coach. Original meshes and contributions are shared under CC0; the Saxon IV K photo-derived texture material retains its credited CC BY-SA 4.0 terms. See each model page and the notices in its download. ZIL-157 and Harz house 2 are deferred.

[Website](https://pl4ttenbau.github.io/ostblock-3d-model-archive/) · [Collection and downloads](docs/PREPARED_COLLECTION.md)

## Run locally

Requires Node.js 18 or newer; Node.js 22 is used in the GitHub workflow. There are no npm dependencies to install. The pinned viewer runtime is already included.

```sh
npm test
npm run dev
```

Open <http://127.0.0.1:4173/>. Stop the server with Ctrl+C. After changing content or styles, rerun `npm run build` and refresh the browser. `npm run preview` serves an existing build.

To try the actual 3D viewer:

```sh
npm run demo
```

This builds and serves `.preview/`, with a clearly labelled generated test object. It does not add that object to `dist/` or the model records. The publishing workflow builds only the production site.

## What is included

- Static home, about, reuse and model pages, readable without JavaScript.
- Catalogue search, category and exact-tag filters, with shareable URLs. Tags on cards and model pages link back to the filtered collection.
- A poster-first glTF/GLB viewer with rotation, zoom, reset, fullscreen and error recovery.
- Viewer code and model data loaded only after choosing **View in 3D**.
- Self-hosted `@google/model-viewer` 4.4.0, with upstream licence notices.
- Draft exclusion, explicit release review checks and asset validation.
- A GitHub Pages workflow and a separate pull-request check.
- Relative links so the archive works under a repository subpath or on another static host.
- CC0 text, editable model template, curation notes and packaging guidance.

## Project structure

```text
content/site.json           Working title, description, optional project/contact links
content/models/             One JSON record per candidate model
static/assets/              First-party CSS, JavaScript and SVG illustrations
static/media/               Poster images and plain glTF previews with their resources
static/downloads/           Optional small local downloads; prefer Releases for large files
static/vendor/              Pinned third-party viewer and licences
scripts/                    Build, local server and generated viewer fixture
tests/                      Publication, asset and portability checks
docs/                       Curation, design and packaging notes
dist/                       Generated production website (ignored)
.preview/                   Generated local collection review or viewer demonstration (ignored)
```

Only assets referenced by `ready` entries are copied out of `static/media/` and `static/downloads/`. Unreferenced files and drafts do not appear in the generated website. The source repository itself will be public if using free GitHub Pages: **keep private working models, private notes and unpublished reference photographs outside this project**.

## Edit model names and descriptions

For the fourteen library models, edit `asset.json` in the model's folder under `a3d`.
`nameEn` and `descEn` supply the English page titles, cards and descriptions.
German names/descriptions and every category tag are also included in search and
the catalogue JSON. The first recognised top-level category supplies the existing
Vehicles/Houses/Decoration filter. `aiUse` accepts `none`, `minor`, or `substantial`;
`none` hides the AI section and `minor` displays the model's `aiUseNote`.
Only bound assets with `selfmadeOnly: true` enter the site.

Local builds automatically sync the mapped files from the library. You can also
sync without building:

```sh
npm run sync-assets
npm run build
```

`content/asset-library.json` maps stable model slugs to library-relative paths.
The synced public copies live in `content/assets/<slug>/asset.json`. Commit those
copies with the website changes: GitHub Pages builds from them because the runner
cannot access your laptop. Only the documented catalogue fields are copied;
unrelated private working notes are excluded. When the library lives elsewhere,
set `ASSET_LIBRARY_ROOT` to its root. A partial local library or malformed metadata
stops the build instead of silently publishing stale descriptions.

Site-specific previews, downloads, publication checks, contributor credits,
historical context and existing scoped licence notices remain in
`content/models/<slug>.json`. Its `assetMetadata` field names the matching metadata
slug. Keep visual alt text descriptive of the image rather than replacing it with
historical copy. Publication still requires a ready site record and its reviews.

## Add another model

1. Copy `content/models/_template.json` to a descriptive filename such as `example-station.json`. Files beginning with `_` are ignored.
2. Keep `status` as `draft` while preparing it. Use a unique lowercase slug, for example `example-station`.
3. Put a poster and a plain glTF export (including its `.bin` and textures) in `static/media/models/example-station/`. A self-contained GLB also works. Store paths relative to `static/`, with no leading slash. The builder copies and checks all glTF image and buffer dependencies.
4. Fill in history, references, contributors and the actual AI tools and contributions. An empty `aiAssistance` array is allowed when none was used.
5. Add at least one real download URL. HTTPS release-asset URLs work well for large packages. There are no placeholder release links in the public site.
6. Complete the checks described in [CURATION.md](docs/CURATION.md), then set all five `review` values to `true` and `status` to `ready`.
7. Run `npm test` and `npm run build`. The new page appears at `models/example-station/`.

Categories: `vehicles` (Vehicles), `houses` (Houses), `decoration` (Decoration).

To nominate more models, give project names, folder names or file paths grouped under those headings. A rough chat list is enough; an exact version is helpful when several exist. The workspace shorthand `a3d` means `/home/cornelinux/Dokumente/Assets/3D`. Selected models can then be checked and prepared using the curation notes below.

The preferred format is **plain glTF 2.0**, with local companion buffers and textures inside the model folder. Self-contained GLBs are also accepted. Draco, KTX2/Basis and Meshopt compression are rejected until their decoders are hosted locally. The preview limit is 50 MiB including dependencies. Downloads are ZIPs that preserve the glTF folder layout.

Entries can be marked `prepared: true` while still in `draft` status. `npm run review` shows those entries with a local-review notice and noindex metadata, including pending release terms. Production still requires the recorded review checks. CC0 is the intended default for original material; identified third-party terms are retained per asset if applicable. ZIL-157 is deferred from the initial collection.

## Publish on GitHub Pages

The included workflow builds and publishes this project to GitHub Pages from `main`.

1. Create a public GitHub repository. Upload **the contents of this folder** to the repository root, including `.github/`, `scripts/` and `static/vendor/`. Do not upload `dist/` or `.preview/`.
2. Use `main` as the default branch, or update the branch name in `.github/workflows/pages.yml`.
3. In the repository, open **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. Run the **Publish archive to GitHub Pages** workflow manually, or push a change to `main`.
5. The workflow checks the records, builds `dist/` and publishes it. It uses GitHub's scoped workflow permissions; no personal access token is needed.

For another host, run `npm run build` and upload the **contents of `dist/`** to its web directory. No PHP, database or server-side Node process is required. `dist/` is the complete deployable website.

The optional `PAGES_BASE_PATH` environment variable sets the home link on the standalone 404 page for a subdirectory deployment, for example `/archive`. GitHub Actions obtains it automatically. Normal pages already use relative links.

## Search and sharing

`content/site.json` sets `siteUrl` to the final public HTTPS address, including the repository subdirectory and a trailing slash. Update it when moving hosts. `socialImage` and `socialImageAlt` define the default sharing preview; each model uses its own poster.

Production builds generate canonical links, Open Graph and Twitter sharing metadata, Schema.org `3DModel` data, and `sitemap.xml`. The sitemap contains released model pages, the collection, About and Use & share. Filter queries share the collection's canonical URL. Review/demo builds are marked noindex and omit the sitemap; the error page is also noindex. No project-level `robots.txt` is generated, because GitHub project sites do not control the domain-root robots file.

To submit the archive to Google, verify its URL-prefix property in [Search Console](https://search.google.com/search-console/) and submit `sitemap.xml`. If using HTML-file verification, keep the supplied verification file in the built site before verifying. See [Google's sitemap instructions](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap). Structured data describes the models; it does not promise a particular search appearance or ranking.

To test repository-style URLs locally:

```sh
node scripts/build.mjs --demo --out .preview
node scripts/serve.mjs --dir .preview --base /archive --port 4173
```

Then open <http://127.0.0.1:4173/archive/>.

## Storage and portability

Keep full `.blend` files and larger texture packages in Releases, while posters and small previews live with the website. Avoid committing changing binary source files into Git history: old versions continue taking space. Keep local working copies and independent backups of released packages.

The builder rejects production output larger than 900 MiB, leaving margin below GitHub Pages' published-site allowance. External download links are kept in model records so a future hosting move needs no viewer rewrite.

## Before publishing an update

- Review the selected models and any changes to their presentation.
- Review the wording of About, Use & share, and the AI process note.
- Set actual contact/project links in `content/site.json` if wanted.
- Verify each model's quality and rights, including included textures and references.
- Test changed previews and complete downloads on the chosen host.

## Licence

First-party starter code, original prose and original SVGs are offered under **CC0 1.0 Universal**, as chosen for the project. See [LICENSE.md](LICENSE.md) and [COPYING.txt](COPYING.txt). This does not apply a licence to any pre-existing model elsewhere in the workspace.

The bundled viewer and its dependencies retain their own licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

### Triangle counts

Library asset.json records include `triangleCount`, measured from the default scene of the delivered glTF/GLB, including mesh instances. Model pages display the value. After replacing the website preview/download geometry, run `npm run update-triangles` to refresh library counts and synced metadata, then rebuild and update packages. Builds reject stale counts. The `low-poly` tag is the creator’s classification rather than an automatic threshold.
