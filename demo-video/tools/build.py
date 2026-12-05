import subprocess, json
RAW='rec/m1/raw.mp4'; G='gfx'
XF=0.3   # crossfade between footage blocks
TX=0.5   # crossfade to/from title cards
OPEN,CLOSE=3.2,4.2
blocks=[
 [(0.9,15.4,2.2),(15.4,22.1,1.5),(22.1,29.6,2.6),(29.6,37.4,1.5),(37.4,41.1,1.15)],
 [(47.3,49.05,1.0)],
 [(49.6,66.0,1.8),(66.0,71.0,1.4),(71.0,75.4,2.6),(75.4,80.8,1.4)],
 [(86.8,88.75,1.0)],
 [(89.6,111.9,1.9),(111.9,121.8,1.6),(121.8,128.2,1.25)],
]
# map src time -> body time
starts=[];t=0
for i,b in enumerate(blocks):
    starts.append(t); d=sum((e-s)/k for s,e,k in b); t+=d-(XF if i<len(blocks)-1 else 0)
body=t+XF*0  # body duration
def m(src):
    for bi,b in enumerate(blocks):
        acc=starts[bi]
        for s,e,k in b:
            if s<=src<=e: return acc+(src-s)/k
            acc+=(e-s)/k
    raise ValueError(src)
caps=[(1,m(0.9)+0.6),(2,m(15.4)),(3,starts[1]+0.2),(4,m(66.0)),(4,starts[3]+0.2),(5,m(111.9))]
fc=[];n=0
for bi,b in enumerate(blocks):
    for si,(s,e,k) in enumerate(b):
        fc.append(f"[0:v]trim={s}:{e},setpts=(PTS-STARTPTS)/{k},fps=30[b{bi}s{si}]")
    fc.append("".join(f"[b{bi}s{si}]" for si in range(len(b)))+f"concat=n={len(b)}:v=1:a=0,settb=1/30[blk{bi}]")
prev='blk0'; acc=sum((e-s)/k for s,e,k in blocks[0])
for bi in range(1,len(blocks)):
    fc.append(f"[{prev}][blk{bi}]xfade=transition=fade:duration={XF}:offset={acc-XF:.3f}[x{bi}]")
    prev=f"x{bi}"; acc+= sum((e-s)/k for s,e,k in blocks[bi])-XF
bodyd=acc
# captions
inputs=['-i',RAW]
for i,(c,ts) in enumerate(caps):
    inputs+=['-loop','1','-t','3.4','-i',f'{G}/cap{c}.png']
    fc.append(f"[{i+1}:v]format=rgba,fade=in:st=0:d=0.3:alpha=1,fade=out:st=3.1:d=0.3:alpha=1,setpts=PTS-STARTPTS+{ts:.3f}/TB[c{i}]")
    fc.append(f"[{prev}][c{i}]overlay=0:0:eof_action=pass[o{i}]"); prev=f"o{i}"
k=len(caps)+1
inputs+=['-loop','1','-t',str(OPEN),'-i',f'{G}/open.png','-loop','1','-t',str(CLOSE),'-i',f'{G}/close.png']
fc.append(f"[{k}:v]format=yuv420p,fps=30,settb=1/30[op]"); fc.append(f"[{k+1}:v]format=yuv420p,fps=30,settb=1/30,fade=out:st={CLOSE-0.6}:d=0.6:color=0xf5efe5[cl]")
fc.append(f"[{prev}]format=yuv420p,settb=1/30[bd]")
fc.append(f"[op][bd]xfade=transition=fade:duration={TX}:offset={OPEN-TX}[ob]")
fc.append(f"[ob][cl]xfade=transition=fade:duration={TX}:offset={OPEN-TX+bodyd-TX:.3f},format=yuv420p[v]")
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y',*inputs,'-filter_complex',';'.join(fc),'-map','[v]','-r','30','-c:v','libx264','-preset','slow','-crf','17','-profile:v','high','-pix_fmt','yuv420p','-movflags','+faststart','out/final.mp4']
print('body',round(bodyd,2),'total',round(OPEN+bodyd+CLOSE-2*TX,2)); print('caps',[(c,round(t,2)) for c,t in caps])
subprocess.run(cmd,check=True)
