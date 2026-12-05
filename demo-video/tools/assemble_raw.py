# Turns the timestamped screencast frames from mrecord.js into a constant-30fps MP4.
import json, subprocess, sys
d = sys.argv[1] if len(sys.argv) > 1 else 'rec/m1'
fr = json.load(open(f'{d}/frames.json'))['frames']
with open(f'{d}/list.txt', 'w') as f:
    for i, x in enumerate(fr):
        dur = (fr[i+1]['t'] - x['t']) if i + 1 < len(fr) else 0.5
        f.write(f"file 'frames/{x['fn']}'\nduration {max(dur, 0.001):.4f}\n")
    f.write(f"file 'frames/{fr[-1]['fn']}'\n")
subprocess.run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', f'{d}/list.txt', '-vf', 'fps=30,scale=1080:1920:flags=lanczos,format=yuv420p',
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-movflags', '+faststart', f'{d}/raw.mp4'], check=True)
