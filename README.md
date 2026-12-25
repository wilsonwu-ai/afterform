# Afterform

[**Open the 3D stylist**](https://wilsonwu-ai.github.io/afterform/) · [Build an Atlas recipe](https://wilsonwu-ai.github.io/afterform/#atlas) · [Try photo to splats](https://wilsonwu-ai.github.io/afterform/#splats?study=mina)

Afterform is an interactive fitting room for comparing outfits on a dressed 3D figure. Start with an avatar, adjust measurements, pick a garment, and try different fabrics and poses. Use **Compare** to pin one version while editing a second. Open **Toolbox → Explore all 24 X references** to find an in-app entry for every study.

[![A pleated dress shown with its pattern and finished measurements](docs/collection.jpg)](https://wilsonwu-ai.github.io/afterform/#stylist?collection=01&present=1)

## Portrait studio

[Edit a sample portrait](https://wilsonwu-ai.github.io/afterform/#stylist?panel=avatar&study=portrait) or [open the dressed model in presentation mode](https://wilsonwu-ai.github.io/afterform/#stylist?study=portrait&present=1&face=1). For your current outfit, choose **Face** in the fitting room or **Toolbox → Portrait studio**.

1. Choose one of four studio models. Try **Smile**, then **Grin**. Drag **Jaw open** and **Squint** to see how the teeth, cheeks and eyelids change together.
2. Choose **Left**, **Both** or **Right** from the model's perspective. Turn on **Handles** to drag a brow, eyelid, mouth corner or chin vertically. Arrow keys also work. Jaw opening and pucker always affect both sides.
3. Use **Gaze** to direct the eyes and **Head** to turn, nod or tilt. Drag the background to orbit the camera. **Recenter** keeps the pose. **Reset** in the expression controls clears it.
4. Choose **Outfit** for a full-length view, **Present** to compare models or **Share look** for a client copy. Links made in the portrait editor open on the face. The working backdrop, mesh, handles and zoom stay in the editor. **PNG** captures the current render. **Head GLB** exports a static textured pose. **Export look** preserves editable controls.

[Rafael Caricio's portrait demo](https://x.com/rafaelcaricio/status/2136331225178513790) inspired this workflow. Afterform uses six additional AI-generated expression references per fictional studio model. Facial landmarks align these details with the moving 3D head. Teeth and eyelids use projected textures. Extreme angles or mixed expressions can distort them. Fitted headshots use mesh motion without the studio expressions' skin patches or gaze shifts. Sculpt supports smile, jaw opening, brows and eyelids.

## Studio portraits

[Open the portrait showroom](https://wilsonwu-ai.github.io/afterform/#stylist?collection=01&present=1&face=1). Choose a model, then select **Turn** or drag to see the profile. **Front** returns to the full outfit. Choose **Both** to see the pattern alongside the fitting. The shared link remembers the selected camera preset, layout and turn setting. Free orbit and scroll zoom stay local.

In **Edit → Avatar**, choose **Studio portrait** or **Sculpt**. The studio heads use original AI-generated front, side and back images of four fictional adults. The browser fits the silhouettes to a 3D surface, projects the images onto it and renders a layer of oriented Gaussian splats in **Present**. The splat count adapts to screen size and zoom. The editable garment, body, hands and footwear use meshes. GLB exports include the textured geometry. The additional splat layer runs in the showroom.

**Fit headshot** uses landmarks from one authorized adult portrait to blend the visible face onto the selected model. Hair, head shape and unseen angles still come from that model. Use an evenly lit, front-facing photo with a clear forehead. Hair edits switch to **Sculpt**. The [single-image splat demonstration](https://x.com/9Satoooh/status/2136282008137715767) inspired the viewing experience. Afterform does not reconstruct a complete person or recover exact body measurements from one photo.

## From pattern to model

[Open the sample dress in presentation mode](https://wilsonwu-ai.github.io/afterform/#stylist?collection=01&present=1) or [start in Pattern](https://wilsonwu-ai.github.io/afterform/#stylist?panel=pattern&collection=01). The examples run in a browser.

1. Choose **Shirt**, **Dress** or **Skirt**. **Fit to avatar** sets starting circumferences with ease. Changing the avatar after drafting preserves the garment measurements. Other looks use a simplified base block when you begin drafting.
2. Choose **Tech pack** for an XLSX, CSV, TSV or text PDF with labeled English measurement rows. **Sample pack** includes three sizes. Select a page or sheet, size column and unmarked units. Verify every value. Flat or half widths explicitly labeled that way are doubled. Values marked **From block** were missing or unrecognized. Scanned pages, drawings and arbitrary production documents require manual interpretation. Raw files stay on your device.
3. **Photo** estimates an outline on a contrasting flat lay. Align the blue endpoints to the edges and supply a known length. Check the inferred widths and waist color. Perspective, styling and obscured edges change these estimates. Edit sleeves, closures and other construction details by hand.
4. Drag the pattern dots or enter finished measurements in centimeters. Dress length includes a 38 cm bodice. **Right side drop** adds length on the wearer’s right. Short local commands include `hem +10 cm`, `shorten sleeves by 5 cm`, `waist 82 cm` and `puff sleeves`. **Undo**, **Redo** and **Revision history** cover the latest 24 pattern edits in this session.
5. **Map pieces** uses matching colors on the sheet and model. **Compare** pins the current look and overlays its previous shape on the draft. **Stretch map** highlights estimated extension at 1%, 5% and 10% from modeled mesh edge changes or body circumference exceeding the spec. Pull the cloth or change the pose to investigate. The result depends on the generated mesh and pose. It does not measure strain in a real fabric, pressure or comfort.
6. Export a **Spec CSV** and **Pattern SVG** with full-size design outlines. These are concept blocks. They require seam balancing, allowances, pleat intake, grading and physical sampling before cutting. The 3D preview uses the same parameters as the drawing and approximates the silhouette. It does not sew the outlines in a cloth solver.
7. **Present** lets clients switch between the draft, the model and both together. Browse looks or models with thumbnails or arrow keys. Select **01** to go back to the starting design or character. Cycle the background between villa, dusk and black. Choose **Share** inside the presentation to send an interactive copy of the current look. The villa is an original rendered backdrop. The orbit controls turn the model in front of it.

**Avatar** includes hair and jaw adjustments, 12 studio expressions, individual eyelid controls and optional camera tracking. Tracking runs locally and stops on leaving the tab or hiding the page. **Keep expression** copies the tracked expression settings into the look. No video is stored. The face uses a deformed portrait mesh with limited expression range. For a drawing reference use **Pose → Line art** or **Notan**.

## Sleeve study

[Open the split cap on a dress form](https://wilsonwu-ai.github.io/afterform/#stylist?panel=pattern&study=sleeve) or [view the sample on the model](https://wilsonwu-ai.github.io/afterform/#stylist?study=sleeve&present=1&layout=1&shot=4). The [draping study by Yasssun](https://x.com/myth_yasssun_/status/2136332234319974754) inspired this workflow. The dimensions are Afterform examples.

In **Pattern**, choose a shirt or dress and select **Sleeve study**. Choose the wearer's left, right or both sides. Drag the vertical handle on the 3D shoulder to open the seam. The horizontal handle spreads the cap without widening the cuff. Edit the same dimensions on the two flat panels or with the sliders. **Toile** shows a neutral fitting sample with seam lines. **Fabric** restores the dressed model. **Map pieces** identifies each half by color. **All pieces** returns to the complete draft.

**Present → Sleeve** shows the shoulder alongside the two panels. **Front** returns to the full look. The current design and camera preset carry through to shared client links. A spec CSV accepts `Sleeves,Split cap`, `Sleeved side,Left`, `Cap spread,6` and `Shoulder opening,8` in cm. The SVG contains both panel outlines. These are conceptual draping controls. Check armhole fit and seam lengths with a physical sample before cutting.

## Try a fitting

1. **Avatar** offers four starting characters and editable dimensions. Fit an adult headshot you have permission to use. Browser-based MediaPipe detects 468 points to build a textured face, with a preset hairstyle and an adjustable skin tone. Use **Head GLB** to download the result. Face data uses MediaPipe's expression scores.
2. **Style** offers seven garment cuts and six material presets. **Import** accepts a square fabric print or a two-panel trapezoidal skirt DXF in millimeters. A print wraps around the chosen cut. It cannot infer a pattern from an outfit photo. The sample DXF works directly in the browser.
3. **Pose** offers 528 combinations. Drag the background to orbit or pull the fabric. **Atlas → Try on in 3D**, **Poses → Try on avatar**, **Hands → Apply grip to stylist** and **Drape → Try on avatar** transfer selections to the fitting room. Drape transfers preset and slider settings. The finger tool transfers five individual curl values. **In Viewer** opens a static GLB of the dressed avatar.
4. **Save to wardrobe** stores a character, garment or complete look. **Share look** creates a separate interactive snapshot for anyone with its link. The snapshot includes the current outfit and avatar, including any portrait, print and measurements. Recipients can edit a copy without changing your original. Revoke access from Wardrobe. Revocation cannot retrieve previous downloads or copies.

The studio runs without installation or sign-in in a WebGL 2 browser. Handcraft, Mesh2Hair and the six NeDO studies open inside the studio. Mesh2Hair and NeDO require WebGPU. NeDO's pressure study uses its own demonstration dress and body. The integrated stylist uses parameterized surfaces, a spring response to wind, and local fabric pulling. The fit estimate compares target waist circumference to body waist. This is a visual aid. It cannot certify pressure, comfort, size or manufacturing tolerances. Some joint positions can intersect fabric.

The online character, pattern and portrait workflows are browser interpretations of the references. The full Humanoit editor and its private asset pack, native AC9/Blender solver, charbaby and Google GNM model remain optional desktop tools. The public site contains no MetaHuman character files.

## Wardrobe privacy

Previewing files runs on the device. Only explicit saves or shared snapshots upload encrypted records to Firestore. The wardrobe index, labels, AES-GCM keys and revocation controls stay in the current browser's site storage. Client links contain the key in the URL fragment. Treat each link like the file itself. Deleting a save or revoking a link erases the encrypted payload. Clearing browser data loses the local keys and ability to revoke. Export an unencrypted JSON backup for moving between devices and protect it like the original files. This is a prototype for non-sensitive, authorized assets.

The database is configured separately from Pages. Its public web app identifiers are in `src/firebase-web.json`. Rules in `firestore.rules` allow size-limited encrypted record creation, individual reads and a one-time revocation. There is no collection listing or general edit permission. Anonymous record creation can consume the free project quota. Consider App Check and account-based access before a large rollout. Forks should provision their own Firebase project, deploy the rules and replace the web config.

[![Wire, prism, plaster, chrome and ember transitions on articulated 3D hands](docs/materials.jpg)](docs/hands.mp4)

[Watch the hand study in 1080p at 60 fps](docs/hands.mp4) · [Download the sample skirt DXF](examples/skirt.dxf)

## Run the studio locally

Use Node.js 22.13 or newer and a desktop browser with WebGL 2. The base studio works without the optional tools.

```sh
git clone https://github.com/wilsonwu-ai/afterform.git
cd afterform
npm ci
npm start
```

Open [Afterform on this computer](http://127.0.0.1:5183/). On macOS, you can also double-click [launch.command](scripts/launch.command) after cloning. Keep the terminal open during use. Ctrl+C stops the local services.

| Workspace | Try it |
| --- | --- |
| [Stylist](http://127.0.0.1:5183/) | Choose an avatar and a garment, compare changes, then export or share a look. |
| [Hands](http://127.0.0.1:5183/#hands) | Scrub the loop, pause on a material, drag to orbit, or select **Pose hand** to curl and mirror individual fingers. Double-click the stage for a clean view. Save a PNG with the download button. |
| [Drape](http://127.0.0.1:5183/#drape) | Drag a blue joint, pull the cloth, change wind or skirt length, and switch to line art. Expand **Skirt pattern** to export two panel outlines in millimetres. |
| [Poses](http://127.0.0.1:5183/#poses) | Search 528 combinations of 24 gestures and 22 stances. Switch between clay, line art and depth. Select a study to save five views individually or together, send the pose to Drape, or use it in Atlas. |
| [Atlas](http://127.0.0.1:5183/#atlas) | Choose a character, portrait, outfit and pose. Copy a prompt in English or Chinese, download a PNG sheet, or share a link to the combination. |
| [Viewer](http://127.0.0.1:5183/#splats) | Orbit a Gaussian splat, fly around it, or import a self-contained GLB, PLY splat, SPZ, SPLAT or KSPLAT. Choose **Try Mina** or open a cutout PNG or portrait on a plain background to create a downloadable silhouette relief. Compare it to the input and adjust detail, matte tolerance and thickness. |

The hand study uses a rigged mesh with procedural joint motion, six custom shader materials, sparks and a bloom pass. Drape uses joint-driven surfaces, leg collisions and a spring model for gusts. It is a drawing aid. Extreme joint angles can intersect the fabric. Use NeDO or Blender for physics simulations. The pose collection is procedurally composed. Some combinations are better suited to stylized studies.

Atlas includes four original AI-generated turnarounds, four portraits, four outfit layouts and all 528 procedural poses. It recreates the recipe workflow with a starter library. The external catalog, image generation providers and MCP server are separate. Links carry only the six selection numbers. Use the public site to share outside your computer.

Drape includes shirt, coat and puffer studies with sleeve length, fit and stiffness controls. Try **Notan** to reduce the light and shadow to two tones, then change the direction under **Light and background**.

The photo relief uses distance from the silhouette to estimate thickness and mirrors visible colors onto the reverse side. It cannot recover hidden surfaces. The browser approximation and its measured splat count are independent of the unreleased single-photo workflow in the reference. The Mina demo uses an original AI-generated cutout. The [4trix showcase](https://4trix.cn/model-release/) demonstrates a separate full-body reconstruction system. Its model and gallery subjects are excluded here.

## Install the local tools

The full setup targets macOS with Git, Node.js, Bun, uv, curl, unzip and Blender 5.2 on PATH. Use Chrome or Edge with WebGPU for Mesh2Hair and NeDO. Allow several gigabytes for dependencies and more for model downloads.

```sh
npm run setup
npm run character
npm start
```

Setup checks out pinned versions in the ignored `.tools/` folder. To install selected tools, run e.g. `npm run setup -- handcraft nedo`. Run `npm run character` only for Humanoit. It displays the publisher terms and asks for agreement before downloading character files to a directory outside this repository. Restart the studio after installing additional tools.

### Browser tools

| Tool | Local entry | Workflow |
| --- | --- | --- |
| [Humanoit](https://github.com/azakhary/humanoit) | [Editor](http://127.0.0.1:5872/editor) | Start a Petite project, open Eyes → Motion, edit body measurements and try Clothing → Library. Save the editable project or export a rigged GLB. Additional packages and native simulations can require [Companion](https://github.com/azakhary/humanoit/blob/main/docs/companion.md). |
| [Handcraft](https://github.com/kevintngo/handcraft) | [Motion browser](http://127.0.0.1:5191/) | Explore 64 interactions and export a clip for either hand. |
| [Mesh2Hair](https://github.com/vibegameengine/mesh-2-hair) | [Groom studio](http://127.0.0.1:5192/) | Try a sample bust or a GLB with chroma-green skin and clothing. Mark zones and groom the resulting strands. |
| [NeDO Web Sim](https://github.com/scottstts/NeDO-Web-Sim) | [Contour](http://127.0.0.1:5193/examples/contour/index.html) · [Six demos](http://127.0.0.1:5193/) | Pull a fitted dress, compare rigid and deformable body response, or select Indent Map. The added checkpoint button switches between Dec 5 and Dec 8 model weights and resets the scene. |

### AC9 and Blender

```sh
npm run cloth
npm run cloth -- /path/to/skirt.dxf
npm run cloth:check
```

The Blender launcher registers [AC9 Cloth Sim](https://github.com/openfashion-labs/ac9_cloth_sim) for one fresh session. It reads DXF and BOM.xml into AC9. Matching trapezoids like [the sample](examples/skirt.dxf) also produce a Blender Cloth skirt with a pinned waist, two sewn side seams and a collision form. Press Space to simulate. Other patterns need manual placement and sewing. The DXF contains outlines only, without seam allowance or production grading.

AC9's [native solver targets Windows and NVIDIA RTX](https://github.com/openfashion-labs/ac9_cloth_sim/blob/main/README.en.md). The local macOS preview uses Blender's built-in cloth solver. Re-export and rerun the command after changing the pattern.

### Google GNM

```sh
npm run head
npm run head -- /path/to/portrait.jpg
```

With no argument this uses [GNM](https://github.com/google/GNM)'s included sample. First use downloads the model checkpoints. The script estimates the first detected face, runs GMR, evaluates the head mesh and writes a GLB plus an NPZ containing fitted parameters and 68 OpenXR coefficients under `out/heads/`. Load the GLB in Viewer. This path exports untextured geometry. See [GNM Prediction](https://github.com/google/GNM/blob/main/gnm/prediction/README.md) for video fitting and temporal refinement.

### charbaby

Place authorized front, profile, three-quarter and back photos in `references/`. Name the files by view. The macOS wrapper uses CPU fitting and exposes MPFB through an isolated Blender extension directory.

```sh
npm run charbaby -- doctor
npm run charbaby -- init out/person references --name study
npm run charbaby -- build out/person --from ingest --to eval --pipe deterministic
npm run charbaby -- deliver out/person
```

[charbaby](https://github.com/directed-games/charbaby) is experimental. Review its ingest report and comparison sheets. Full builds may require additional model downloads and substantial compute.

### Optional research tool

The separate [Apple SHARP](https://github.com/apple-aiml-research/ml-sharp) adapter is excluded from default setup. Review the [research-only model terms](https://github.com/apple-aiml-research/ml-sharp/blob/main/LICENSE_MODEL) before use. For eligible research, `npm run setup -- ml-sharp` installs the CLI and `npm run sharp -- -i /path/to/photo.jpg -o out/splats` generates PLY splats for nearby camera views. The first prediction downloads a separate checkpoint. Use **Flip Y** for OpenCV coordinates.

## Development

```sh
npm run dev
npm test
npm run test:browser
npm run test:stylist
npm run test:atelier
npm run test:sleeve
npm run test:portrait
npm run preview:render
```

The development server runs on port 5184. Browser checks and video rendering use desktop Chrome. Rendering also needs FFmpeg. The default 9.6-second loop renders at 1920 × 1080 and 60 fps. Use `WIDTH=1280 FPS=25 npm run preview:render` for a smaller file. The MP4 goes to `renders/afterform.mp4`. To rebuild the hand data after installing charbaby and MPFB, run `.tools/charbaby/.venv/bin/python scripts/hand.py`.

### Public deployment

Pushes to main run [the Pages workflow](.github/workflows/pages.yml). The build tests the studio, compiles Handcraft and two embedded WebGPU tools at pinned revisions and publishes only `dist/pages`. The website includes the corresponding Mesh2Hair source archive and third-party notices. For a local production build, run `npm ci` and `npm run pages` with Node.js 22.13+ and Bun. To exercise the published site, run `STUDIO_URL=https://wilsonwu-ai.github.io/afterform/ node tests/browser.mjs` and `STUDIO_URL=https://wilsonwu-ai.github.io/afterform/ node tests/stylist.mjs`. The optional `CLOUD_CHECK=1` test creates and revokes a sample client copy.

## Sources and privacy

The design references are the [character toolkit](https://x.com/stellargent_lab/status/2135507530386395453), [AC9](https://x.com/dextune/status/2135488048976761101), [first HandRef clip](https://x.com/toonup2/status/2135367898424324578), [pose gallery](https://x.com/wfg8888/status/2135381342804451386), [GNM](https://x.com/berryxia/status/2134902024001249701), [splat viewer](https://x.com/lgwny0120/status/2135308266909634886), [second HandRef clip](https://x.com/hiwise_aigc/status/2135370635190878547), [NeDO](https://x.com/scottstts/status/2135534547907314126), [Pose & Character Atlas](https://x.com/kkkm2238/status/2135746057544061218), [anotherhandref](https://x.com/yqqHaley/status/2135846893980917894) and [single-photo splats](https://x.com/justianbuilds/status/2135929586685018545). [HandRef](https://handref.top/) and [WaveSpeed](https://wavespeed.ai/free-tools/ai-pose-gallery) informed the drawing tools. The source clips and third-party gallery assets are excluded.

The next thirteen references are linked directly from [the in-app source list](src/tools.js). They informed the character workflow, synchronized pattern editing, shirt components, architectural backdrop, skin and hair, strain display, hand posing, expressions, sizing, client presentation, multiview portraits, split sleeve draping and portrait direction. The studio implements those ideas using its own garment blocks and mesh renderer. It does not run GarmentCode, SynthFace or a pretrained splat collection for the dressed model.

The hand geometry was derived from [MPFB's CC0 base mesh, targets and rig weights](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md). The viewer uses [Three.js](https://github.com/mrdoob/three.js) and [Spark](https://github.com/sparkjsdev/spark). Each external project and its assets retain their own terms, including [Humanoit model notices](https://github.com/azakhary/humanoit/blob/main/LICENSES.md) and [studio-engine](https://github.com/vibegameengine/studio-engine).

This is a public repository. Keep photos in `references/`, generated work in `out/`, and private asset packs outside the checkout. The local server binds to loopback. The core viewer processes selected files in the browser. Third-party installers and tools may need network access for packages, models and optional features.
