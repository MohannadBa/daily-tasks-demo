import subprocess, json
import sys
D=sys.argv[1] if len(sys.argv)>1 else 'rec/m2'
RAW=f'{D}/master.mkv'; G='gfx'
XF=0.3; TX=0.5; OPEN,CLOSE=3.2,4.2
J=json.load(open(f'{D}/frames.json')); t0=J['frames'][0]['t']
M={}
for mk in J['marks']:
    n=mk['n']; k=n; i=2
    while k in M: k=f"{n}{i}"; i+=1
    M[k]=round(mk['t']-t0,3)
print(M)
blocks=[
 [(M['s1_start']+0.1,M['s2_start'],2.0),(M['s2_start'],M['s2_title'],1.5),(M['s2_title'],M['s2_desc_end'],2.6),(M['s2_desc_end'],M['s2_created'],1.5),(M['s2_created'],M['s2_end'],1.15)],
 [(M['login_shown']-0.3,M['login_tap'],1.0)],
 [(M['dash_ready'],M['s3_end'],1.7),(M['s4_start'],M['s4_type'],1.4),(M['s4_type'],M['s4_type_end'],2.6),(M['s4_type_end'],M['s4_end'],1.4)],
 [(M['login_shown2']-0.3,M['login_tap2'],1.0)],
 [(M['dash_ready2'],M['s5_end'],1.8),(M['s5_end'],M['s6_dash'],1.6),(M['s6_dash'],M['end']-0.3,1.45)],
]
# remove app loading states (detected frames with spinner only) — hard cuts inside segments
CUTSRC=[36.198,58.247,62.68,103.595,111.928]
iv=json.load(open(f'{D}/loading.json')); ft=[f['t']-t0 for f in J['frames']]
CUTS=[]
for a,b in iv:
    if any(abs(a-c)<0.01 for c in CUTSRC):
        nxt=min(t for t in ft if t>b+0.001); CUTS.append((a-0.02,nxt+0.02))
def split(seg):
    s,e,k=seg; out=[]; cur=s
    for a,b in CUTS:
        if a<e and b>cur and a>=s:
            if a>cur: out.append((cur,a,k))
            cur=max(cur,b)
    if e>cur: out.append((cur,e,k))
    return out
blocks=[[p for seg in b for p in split(seg)] for b in blocks]
print('CUTS',CUTS)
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
caps=[(1,starts[0]+0.6),(2,m(M['s2_start'])),(3,starts[1]+0.1),(4,m(M['s4_start'])),(4,starts[3]+0.1),(5,m(M['s6_start']))]
import os
W='work'; os.makedirs(W,exist_ok=True)
LL=['-c:v','libx264','-preset','ultrafast','-qp','0','-pix_fmt','yuv420p']
def ff(*a): subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*a],check=True)
blkfiles=[]; blkd=[]
for bi,b in enumerate(blocks):
    parts=[]
    for si,(s,e,k) in enumerate(b):
        out=f'{W}/b{bi}s{si}.mkv'
        ff('-ss',f'{s:.3f}','-to',f'{e:.3f}','-i',RAW,'-vf',f'setpts=(PTS-STARTPTS)/{k},fps=30',*LL,out); parts.append(out)
    open(f'{W}/b{bi}.txt','w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in parts))
    ff('-f','concat','-safe','0','-i',f'{W}/b{bi}.txt','-c','copy',f'{W}/blk{bi}.mkv')
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{W}/blk{bi}.mkv']))
    blkfiles.append(f'{W}/blk{bi}.mkv'); blkd.append(d)
body=blkfiles[0]; acc=blkd[0]
for bi in range(1,len(blocks)):
    out=f'{W}/body{bi}.mkv'
    ff('-i',body,'-i',blkfiles[bi],'-filter_complex',f'[0:v]settb=1/30[a];[1:v]settb=1/30[b];[a][b]xfade=transition=fade:duration={XF}:offset={acc-XF:.3f}',*LL,out)
    body=out; acc+=blkd[bi]-XF
bodyd=acc
# recompute caption times with real block durations
starts=[0]
for bi in range(1,len(blocks)): starts.append(starts[-1]+blkd[bi-1]-XF)
caps=[(1,starts[0]+0.6),(2,m(M['s2_start'])),(3,starts[1]+0.1),(4,m(M['s4_start'])),(4,starts[3]+0.1),(5,m(M['s6_start']))]
inputs=['-i',body]; fc=[]; prev='0:v'
for i,(c,ts) in enumerate(caps):
    inputs+=['-loop','1','-t','3.4','-i',f'{G}/cap{c}.png']
    fc.append(f"[{i+1}:v]format=rgba,fade=in:st=0:d=0.3:alpha=1,fade=out:st=3.1:d=0.3:alpha=1,setpts=PTS-STARTPTS+{ts:.3f}/TB[c{i}]")
    fc.append(f"[{prev}][c{i}]overlay=0:0:eof_action=pass[o{i}]"); prev=f"o{i}"
ff(*inputs,'-filter_complex',';'.join(fc),'-map',f'[{prev}]',*LL,f'{W}/body_caps.mkv')
ff('-loop','1','-t',str(OPEN),'-i',f'{G}/open.png','-i',f'{W}/body_caps.mkv','-loop','1','-t',str(CLOSE),'-i',f'{G}/close.png','-filter_complex',
   f"[0:v]format=yuv420p,fps=30,settb=1/30[op];[1:v]settb=1/30[bd];[2:v]format=yuv420p,fps=30,settb=1/30,fade=out:st={CLOSE-0.6}:d=0.6:color=0xf5efe5[cl];"
   f"[op][bd]xfade=transition=fade:duration={TX}:offset={OPEN-TX}[ob];[ob][cl]xfade=transition=fade:duration={TX}:offset={OPEN-TX+bodyd-TX:.3f},format=yuv420p[v]",
   '-map','[v]','-r','30','-c:v','libx264','-preset','slow','-crf','10','-tune','animation','-profile:v','high','-x264-params','aq-mode=3','-pix_fmt','yuv420p','-movflags','+faststart','out/final.mp4')
print('body',round(bodyd,2),'total',round(OPEN+bodyd+CLOSE-2*TX,2)); print('caps',[(c,round(t,2)) for c,t in caps])
