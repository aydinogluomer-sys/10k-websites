# Synthetic probe provenance

`probe.mp4` is an original local FFmpeg-generated geometric fixture: dark grid, amber square moving horizontally, 4 seconds, 640×360, 24 fps, silent H.264. No third-party footage, brand assets, AI media or paid generation is involved. It is a decoder/synchronization probe, not evidence of cinematic artistic quality.

Recreate with FFmpeg (run from this directory; overwriting an existing file requires your explicit `-y` choice):

```sh
ffmpeg -f lavfi -i "color=c=0x0d1726:s=640x360:r=24:d=4" -f lavfi -i "color=c=0xffbb63:s=80x80:r=24:d=4" -filter_complex "[0:v]drawgrid=w=80:h=80:t=1:c=0x243447[bg];[bg][1:v]overlay=x='40+100*t':y=140:shortest=1" -c:v libx264 -pix_fmt yuv420p -g 12 -movflags +faststart -an probe.mp4
```

Serve the skill folder over localhost with a static HTTP server; open `examples/runtime-demo/index.html`. ES module loading from `file://` is browser-dependent. The missing-media button intentionally creates one 404; restore returns to the same synthetic film. Observe the frame telemetry, reverse/jump the slider, resize, toggle the OS reduced-motion preference, and confirm text/controls remain usable.
