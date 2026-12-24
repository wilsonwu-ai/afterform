// Detection runs on the client. Only use this module when adding a portrait.
let detector
export async function scanPortrait(image) {
  if (!detector) {
    const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
    const base = import.meta.env.BASE_URL
    const runtime = await FilesetResolver.forVisionTasks(
      import.meta.env.DEV ? '/node_modules/@mediapipe/tasks-vision/wasm' : base + 'vision',
    )
    detector = await FaceLandmarker.createFromOptions(runtime, {
      baseOptions: { modelAssetPath: base + 'face.task' },
      runningMode: 'IMAGE',
      numFaces: 1,
      outputFaceBlendshapes: true,
    })
  }
  const result = detector.detect(image)
  const face = result.faceLandmarks[0]
  if (!face) throw Error('No face found. Try a front-facing headshot in even light.')
  const points = face
    .slice(0, 468)
    .map((p) => [p.x, p.y, p.z].map((x) => Math.round(x * 10000) / 10000))
  if (Math.abs(points[234][0] - points[454][0]) < 0.15) throw Error('Choose a closer portrait.')
  return {
    points,
    expressions: Object.fromEntries(
      result.faceBlendshapes[0].categories.map((c) => [c.categoryName, +c.score.toFixed(4)]),
    ),
  }
}
