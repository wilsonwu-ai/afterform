// Common finished dimensions in cm for the flat and the draped study.
// Split the cap expansion evenly across the front and back. Leave the
// opening at the outside seam and the lower sleeve width unchanged.
export function capDimensions(d) {
  const width = d.chest * 0.16 + 5 + d.spread / 2
  const height = Math.min(d.sleeve * 0.68, 14, Math.max(9.5, d.opening + 2))
  const notch = width * 0.36
  return { width, height, notch, hem: d.cuff / 2, length: d.sleeve, opening: d.opening }
}

export function capPanels(d) {
  const { width: w, height: h, notch, hem, length: l, opening: o } = capDimensions(d)
  const extent = Math.max(w, hem)
  const count = d.placement === 0 ? 2 : 1
  return ['capFront', 'capBack'].map((id, i) => {
    const front = i === 0
    const x = (n) => (front ? extent - n : n)
    const a = front ? 0.56 : 0.7
    const path = `M${x(0)} ${o} H${x(notch)} V0
      C${x(w * a)} ${h * 0.19} ${x(w * 0.97)} ${h * 0.4} ${x(w)} ${h}
      L${x(hem)} ${l} Q${x(hem * 0.5)} ${l + (front ? 0.8 : 1.8)} ${x(0)} ${l} Z`
    const n = front ? '' : ' M' + x(w * 0.82) + ' ' + h * 0.6 + ' H' + x(notch)
    const marks =
      `M${x(notch)} 0 V${l - 1} M${x(w * 0.93)} ${h * 0.76} H${x(notch)}
      M${x(notch)} ${o + 1} h${front ? 1 : -1} v-1 M${x(0)} ${l - 1.6} H${x(hem)}` + n
    return {
      id,
      label: (front ? 'Front' : 'Back') + ' cap × ' + count,
      key: 'sleeve',
      path,
      marks,
      w: extent,
      h: l + 1,
      grips: [
        ['opening', x(0), o, 0],
        ['spread', x(w), h, front ? -2 : 2],
        ['sleeve', x(hem * 0.5), l + (front ? 0.4 : 0.9), 0],
      ],
    }
  })
}
