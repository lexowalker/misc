"""Turn the plate into a looping GIF.

Each frame is the whole painting re-made by paint.py with MOMENT_T set to a point in one loop (0..1).
The painting's dice are fixed at checkpoints (see reseed in paint.py), so the still paint is the same in
every frame and only the living parts move: the veils inside the moment drift and its stars twinkle, the
pinprick breathes, the tangle of thought writhes, the planet runs its Kepler orbit, the planets turn, rain
falls, the mood spiral turns, ripples spread, the dashed threads flow, and light runs along the great arrow.

    python3 animate.py [frames] [height] [fps]     # defaults: 36 frames, 1080 px tall, 10 fps

Both files are made to post on X: the GIF loops forever and fits inside 1280 x 1080 (X's cap for
animated GIFs), and the MP4 is H.264 with the index at the front, a few loops long.
"""
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = int(sys.argv[1]) if len(sys.argv) > 1 else 36
GIF_H = min(1080, int(sys.argv[2]) if len(sys.argv) > 2 else 1080)
FPS = int(sys.argv[3]) if len(sys.argv) > 3 else 10
WORKERS = max(1, min(4, os.cpu_count() or 1))


def render(args):
    i, tmp = args
    out = os.path.join(tmp, f'f{i:03d}.png')
    env = dict(os.environ, MOMENT_T=f'{i / FRAMES:.6f}', MOMENT_OUT=out)
    subprocess.run([sys.executable, os.path.join(HERE, 'paint.py')], env=env, check=True,
                   stdout=subprocess.DEVNULL)
    print(f'frame {i + 1}/{FRAMES}', flush=True)
    return out


def main():
    tmp = tempfile.mkdtemp(prefix='moment-frames-')
    with ProcessPoolExecutor(WORKERS) as ex:
        list(ex.map(render, [(i, tmp) for i in range(FRAMES)]))
    gif = os.path.join(HERE, 'out', 'this-moment.gif')
    scale = f'scale=-2:{GIF_H}:flags=lanczos'
    # one palette for the whole loop, error-diffusion dithering kept local so the paper doesn't crawl
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(tmp, 'f%03d.png'),
                    '-vf', f'{scale},split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];'
                           f'[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle',
                    '-loop', '0', gif], check=True)
    mp4 = os.path.join(HERE, 'out', 'this-moment.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-stream_loop', '3', '-framerate', str(FPS),
                    '-i', os.path.join(tmp, 'f%03d.png'), '-vf', 'scale=1200:-2:flags=lanczos,fps=30',
                    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18',
                    '-movflags', '+faststart', mp4], check=True)
    print('wrote', gif, f'({os.path.getsize(gif) / 1e6:.1f} MB)')
    print('wrote', mp4, f'({os.path.getsize(mp4) / 1e6:.1f} MB)')
    print('frames kept in', tmp)


if __name__ == '__main__':
    main()
