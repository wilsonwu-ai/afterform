"""Local portrait inference using Google's GNM Prediction and Shape packages."""

from pathlib import Path
import argparse
import os

llvm = Path("/opt/homebrew/opt/llvm/lib/libLLVM.dylib")
if llvm.exists():
    os.environ.setdefault("DRJIT_LIBLLVM_PATH", str(llvm))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "portrait",
    nargs="?",
    type=Path,
    help="Image path. Uses the upstream sample if omitted.",
)
parser.add_argument("--output", type=Path, default=Path("out/heads"))
args = parser.parse_args()
import numpy as np
from PIL import Image, ImageOps
import trimesh
from gnm.prediction.models import catalog
from gnm.prediction.predictors import gmr, landmarks
from gnm.prediction.predictors.core.camera import PinholeIntrinsics
from gnm.prediction.predictors.detectors.iterative_detector import IterativeDetector
from gnm.shape import gnm_numpy
from gnm.shape.conversion.openxr.openxr_conversion import OpenXRConversion

path = args.portrait or Path(
    ".tools/GNM/gnm/prediction/fitter/sample_data/single_image/image_01.jpg"
)
image = np.asarray(ImageOps.exif_transpose(Image.open(path)).convert("RGB"))
v4 = gnm_numpy.GNMMajorVersion.V4
model = dict(version=v4, variant=gnm_numpy.GNMVariant.HEAD)
print("Locating a face", flush=True)
tracker = landmarks.LandmarkModel.from_remote(
    **model, preset=catalog.LandmarkModelPreset.EDGE_XXS
)
boxes = IterativeDetector(model=tracker).predict_from_image(image)
if not len(boxes):
    raise SystemExit("No face detected. Try a closer, well-lit portrait.")
print("Estimating pose, identity and expression", flush=True)
regressor = gmr.GMRModel.from_remote(
    **model,
    preset=catalog.GMRModelPreset.VIT_LARGE,
    signature="inference_with_camera_to_image",
)
roi = regressor.roi_from_box(boxes[0])
intrinsics = PinholeIntrinsics.from_image_sizes([image.shape[1::-1]])
pred = regressor.predict_from_rois(
    [image], [roi], camera_to_image=intrinsics.crop([roi])
)
print("Building the mesh", flush=True)
head = gnm_numpy.GNM.from_remote(**model)
vertices = head(
    identity=pred.identity[0],
    expression=pred.expression[0],
    rotations=pred.rotations[0],
)
mesh = trimesh.Trimesh(vertices=vertices, faces=head.triangles, process=False)
args.output.mkdir(parents=True, exist_ok=True)
mesh.apply_transform(np.diag([1.0, -1.0, -1.0, 1.0]))
mesh.export(args.output / (path.stem + ".glb"))
xr = OpenXRConversion.from_remote(v4).pca_to_openxr(pred.expression[0])
np.savez_compressed(
    args.output / (path.stem + ".npz"),
    openxr=xr,
    identity=pred.identity[0],
    expression=pred.expression[0],
    rotations=pred.rotations[0],
    translation=pred.translation[0],
)
print(f"{len(vertices)} vertices, {np.size(xr)} OpenXR coefficients in {args.output}")
