# Create a story

Add a JSON file to `stories/` and register its filename and title in `stories/index.json`. Every story has an `id`, `title`, `duration` in seconds, and ordered `clips`. The first clip starts at zero. A clip selects an existing scene and supplies initial visual state. Tracks in the clip run in parallel and their keyframe times are relative to the clip. Place tracks at different local times or split the clip to sequence actions.

```json
{
  "id": "pit-cycle",
  "title": "The first stop",
  "duration": 7,
  "clips": [
    {
      "at": 0,
      "scene": "strategy",
      "fade": 0.4,
      "state": {"round": 22, "pit": "63-11"},
      "tracks": [
        {"target": "tyre-stints", "property": "reveal", "keys": [[0, 0], [1.5, 1]]},
        {"target": "camera", "property": "scale", "keys": [[0, 1], [3, 1.06, [0.22, 1, 0.36, 1]]]},
        {"target": "pit-details", "property": "highlight", "keys": [[0, 0], [2, 1], [5, 0]]}
      ]
    }
  ]
}
```

The third key value is the easing **into** that keyframe. Omit it for the default smooth curve, set `linear` or `hold`, or give `[x1, y1, x2, y2]` for a cubic Bézier with x control points between zero and one. Numbers interpolate until the next key unless held. Strings, arrays, booleans and null change at the next key. Each track holds its endpoint after its final key. Start a new clip to reset to its initial state. `fade` is the time spent dissolving to or from the asphalt background on each side of a cut.

| Target | Properties and examples |
| --- | --- |
| `state` | `round`, `driver`, `pit`, `pair`, `filter`, `chartLap`, `replayTime`, `lat`, `lon`, `distance`, `sun`, `countdown`, `circuit`, `clouds`, `status`, `settings`, `widgets` |
| `camera` | `x`, `y` as stage percentages, `scale`, and `focus` as another target's ID. When using focus, use x and y to adjust the framing. |
| UI target | `x`, `y` as component percentages, `scale`, `opacity`, `highlight`, `reveal` from 0 to 1, `scroll` in logical pixels, `text` on leaf nodes and optional `decimals` for numeric text |

Available scenes are `home`, `overview`, `pace`, `strategy`, `replay`, and `wallpaper`. Common targets include `globe`, `countdown`, `countdown-value`, `results`, `news`, `standings`, `race-header`, `race-winner`, `classification`, `pace-chart`, `pace-series-0`, `tyre-stints`, `pit-details`, `replay-transport`, `running-order`, `circuit-map`, `telemetry` and `weather`. For individual elements use IDs such as `classification-12`, `strategy-row-63`, `pit-63-11`, `car-12` or `circuit-marker-silverstone`. Inspect `data-target` in the browser to see the targets provided by any scene. To stagger a group, offset the start and end keys of its individual tracks.

`state.replayTime` is in session seconds, including the upstream start offset. The transport shows elapsed time relative to the race start. `state.status` accepts `loading` or `empty` in Explorer. Geographic keys are degrees and camera distance is in Earth radii. `sun` is the subsolar longitude for a fixed illustrative latitude. For story verification, preview the cut points at each target aspect ratio and run a short frame export around the densest shot.

`stories/<name>.audio.json` is an optional sound cue sheet (`duration` plus `cues` of `bed`, `shimmer`, `whoosh`, `thump`, `blip`, `tick`, `hit` or `clip`, each with `at` in story seconds); `npm run hero:audio` mixes `hero.audio.json` and muxes it onto the render.

## Layers and stage (3D stories)

A story may add `layers` to a clip and a top-level `stage` for the two-pass 3D pipeline (`hero` is the example). `layers` lists up to four named groups of `data-target` IDs, back to front, each at a depth `z` toward the camera in composition heights. Declare them with non-decreasing `z`; validation rejects a clip whose layers are not back to front. Everything else is captured into an implicit `rest` layer at `z: 0`. A layer lands exactly on its flat-frame position under the default camera, so depth shows only through parallax and focus. Keep the globe in `rest`: its translucent glow does not survive a transparent layer.

```json
"stage": {"tracks": [
  {"property": "camera.z", "keys": [[0, -0.05], [7, -0.35]]},
  {"property": "focus", "keys": [[0, "map"], [3.6, "map"], [4.4, "leader"]]},
  {"property": "aperture", "keys": [[0, 4], [6.6, 4], [7, 12]]},
  {"property": "layer.leader.opacity", "keys": [[0, 0], [1, 1]]}
]}
```

**Stage track times are global story seconds**, unlike clip tracks, which are clip-local. Properties are `camera.x|y|z` (composition heights), `camera.yaw|pitch|roll` (degrees), `camera.fov` (default 30), `focus` (a depth, or a layer name resolved to that layer's declared `z`), `aperture` (blur strength; 0 is a pinhole), `title` (opacity of the RaceOrbit title overlay) and `layer.<name>.z|x|y|opacity`. A `layer.<name>.z` track does not move a focus that names that layer, so give focus a number when you override depth. Validation rejects any other layer property, any track not shaped `layer.<name>.<prop>`, and unknown layer names. Put two keys at the same time to jump at a cut, and hide the jump behind a defocus: ramp `aperture` to about 12 over the 0.4 s before the cut and move `focus` off the new clip's layers. Any camera move needs some push-in (`camera.z` below 0); otherwise the edge of the frame shows past the `rest` plane.

Preview one composited frame at `stage/index.html?story=<id>&layers=/<out>/layers&width=1920&height=1080&frame=N` after a capture.
