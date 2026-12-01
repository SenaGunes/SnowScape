# SnowScape v1.11.1 — trailer production report

The footage was captured in the v1.11.0 Windows x64 Portable package using temporary demo profiles. The v1.11.1 update replaces the final three seconds with the matching night scene and the new release number. Electron hosts the overlay and weather IPC, React supplies the controls and panels, and the Canvas 2D / Matter.js engine supplies the scene and physics. The edit adds framing, captions, transitions, and the existing SnowScape logo from `build/icon.png`.

## Footage and data

- Reviewed all ten existing v1.11.0 screenshots as composition references. The trailer picture is moving renderer footage throughout, including both title cards.
- Recorded the 1920 × 1080 renderer through the local Chromium DevTools screencast API. The pastel backdrops were applied to the isolated renderer for capture. The Windows wallpaper and personal saves were untouched. Sample snowmen and tree decorations were prepared in temporary saves. Snowball rolling and stacking, outfit and color selection, tree shaking, and forecast selection were carried out in the running application.
- The snowball grew from a radius of 17 to 36.58 pixels before the second ball was added. The style take saved a coat and mint outfit color. The tree shake reduced the tree's snow from 29.08 to 14.40 simulation units and queued one fall. The plow and sleigh activity came from the running engine.
- Live Weather was enabled for Helsinki. The app reported a current Open-Meteo result at 10:08:39 UTC with 5.1 °C, a feels-like temperature of −1.7 °C, and wind of 36.4 km/h. The dock rounds the temperature to 5 °C. There was no measured snowfall in the API response, so this shot does not show simulated snowfall. [Weather data by Open-Meteo](https://open-meteo.com/)

## Edit and audio

- Node.js controlled the packaged renderer. Pillow prepared transparent typography and logo layers. FFmpeg edited, normalized, and encoded the picture, original score, and GIF. FFprobe verified the exported streams. The workstation reported an Intel Core i7-8750H with 12 logical CPUs. FFmpeg and FFprobe binaries were unpacked into a temporary directory. The project has no new dependencies.
- Capture speed varied from about 22 to 31 source frames per second. Source timestamps were used to sample the timeline at 30 fps. Lower-rate portions repeat sampled frames. The final cut contains 900 frames at a constant 30 fps, with no interpolated motion.
- The original winter score was synthesized locally for this trailer with piano-like and bell tones. It uses no third-party songs, samples, or recordings. The score may be reused with SnowScape promotional materials without separate attribution. There is no voice-over. Phrases begin on chapter cuts, and the English captions carry the story when playback is muted.

## Delivery checks

| Output | Verified properties |
| --- | --- |
| [MP4](snowscape-v1.11.1-trailer.mp4) | 30.000000 s, 1920 × 1080, 16:9, H.264 High, YUV 4:2:0, 30 fps, 900 frames, AAC-LC stereo at 48 kHz, 9,018,132 bytes |
| [GIF preview](snowscape-v1.11.1-trailer-preview.gif) | 640 × 360, 10 fps, 8.9-second looping selection, 1,007,001 bytes |
| [PNG thumbnail](trailer-thumbnail.png) | 1920 × 1080, opening frame with logo and slogan, 699,809 bytes |

- Full-stream decode passed and the new closing card was checked visually. The first 810 frames preserve the original cut and the new card occupies the last 90 frames. Both streams start at zero and run for 30 seconds. The AAC packets are identical to the previous export, which measured −18.2 LUFS integrated and −5.0 dBTP. The GIF and cover omit the end card and retain their original pixels.
- The file meets LinkedIn's published native-video limits for duration, dimensions, aspect ratio, frame rate, and bitrate. Upload and transcoding on LinkedIn and GitHub remain untested. [LinkedIn native video requirements](https://www.linkedin.com/help/linkedin/answer/a7494039)
- The two repository galleries retain the existing v1.11.0 PNGs. The demo links use local repository paths.
- MP4 SHA-256 `6c475f7440c9d5423498e3611e0d23642179607f72636401f1ee50f51d862d40`
